// TakoTakt Atelier : le niveau d'un son, tel que le lisent le compresseur, la porte et la pompe.
//
// Le défaut d'un détecteur ordinaire (la valeur absolue de chaque échantillon) : un sinus y passe par
// zéro deux fois par période. Le volume le suit, et un compresseur rapide déforme les graves. Ici le
// niveau est celui de l'enveloppe : le son et sa copie décalée d'un quart de période, en somme de carrés.
// Pour un sinus, elle est droite (à 0,01 dB près, de 15 Hz jusqu'à presque la moitié de la fréquence) et
// elle ne retarde rien : une attaque de 0,1 ms reste une attaque de 0,1 ms, sans ronfler sur une basse.
//
// La copie décalée : deux chaînes de filtres passe-tout, déphasées de 90° entre elles (un filtre
// demi-bande elliptique, tourné d'un quart ; la forme close de Valenzuela et Constantinides).
#pragma once

#include <algorithm>
#include <cmath>
#include <numbers>

#include "noyau/bloc.h"

namespace atelier::effets::dynamique {

// Une valeur qui ne bouge pas, pour qui se sert d'un cœur (Compression, Limitation) sans la table des
// réglages : reglages.seuil = seuil.v.
struct Constante {
    explicit constexpr Constante(double valeur) noexcept {
        for (double& x : v) x = valeur;
    }
    double v[LOT_MAX] = {};
};

inline constexpr double DB_EN_LN = 0.11512925464970229;      // ln(10) / 20
inline double de_db(double db) noexcept [[clang::nonblocking]] { return std::exp(DB_EN_LN * db); }
inline double vers_db(double amplitude) noexcept [[clang::nonblocking]] { return std::log(amplitude) / DB_EN_LN; }

// La part du chemin qui reste à faire, et qu'on fait à chaque trame, pour en avoir fait 63 % en « ms ».
inline double part_par_trame(double ms, double trames_par_ms) noexcept [[clang::nonblocking]] {
    return -std::expm1(-1 / std::max(1e-3, ms * trames_par_ms));
}

class Niveau {
public:
    void preparer(double frequence);
    void vider() noexcept [[clang::nonblocking]];

    // Le coupe-bas de l'écoute : ce que le détecteur n'entend pas (12 dB par octave). Le son, lui, garde
    // ses graves. Ne recalcule que si la fréquence a bougé.
    void ecoute(double hz) noexcept [[clang::nonblocking]] {
        if (hz != hz_) regler_ecoute(hz);
    }

    // Le niveau à cette trame : le plus fort des deux côtés, en amplitude (la crête d'un sinus).
    double lire(double gauche, double droite) noexcept [[clang::nonblocking]] {
        const Paire entree = {gauche, droite};
        // Le coupe-bas : un filtre d'état du second ordre, sans retard dans sa boucle.
        const Paire h = (entree - (g_ + K) * b1_ - b2_) * norme_;
        const Paire v1 = g_ * h;
        const Paire bande = v1 + b1_;
        b1_ = bande + v1;
        const Paire v2 = g_ * bande;
        b2_ = v2 + bande * g_ + b2_;
        // Les deux chaînes passe-tout, sur le même son : la seconde part une trame plus tard.
        Paire a = h, b = avant_;
        avant_ = h;
        for (int k = 0; k < etages_; k += 2) a = passe_tout(k, a);
        for (int k = 1; k < etages_; k += 2) b = passe_tout(k, b);
        double niveau = 0;
        for (int c = 0; c < 2; c++) {
            const double x = std::fabs(h[c]);
            // Sur un front raide, l'enveloppe monte bien au-dessus du son : elle s'arrête à 3 dB de sa crête
            // récente (l'écart qu'il peut y avoir entre la crête d'un sinus et celle de ses échantillons). Et
            // elle n'est jamais sous le son lui-même : aucune attaque ne lui échappe.
            crete_[c] = std::max(x, crete_[c] * chute_);
            niveau = std::max(niveau, std::max(x, std::min(ENTRE * crete_[c], std::sqrt(a[c] * a[c] + b[c] * b[c]))));
        }
        return niveau;
    }

private:
    // Gauche et droite ensemble : le compilateur en fait une seule instruction.
    typedef double Paire __attribute__((vector_size(16)));

    static constexpr int ETAGES_MAX = 24;
    static constexpr double ENTRE = std::numbers::sqrt2;
    static constexpr double K = std::numbers::sqrt2;     // l'amortissement de Butterworth
    static constexpr double GRAVE_HZ = 15;               // au-dessous, l'enveloppe commence à onduler

    void regler_ecoute(double hz) noexcept [[clang::nonblocking]];
    Paire passe_tout(int k, Paire x) noexcept [[clang::nonblocking]] {
        Etage& e = e_[k];
        const Paire y = e.a * (x + e.y2) - e.x2;
        e.x2 = e.x1;
        e.x1 = x;
        e.y2 = e.y1;
        e.y1 = y;
        return y;
    }

    struct Etage {
        Paire x1, x2, y1, y2;
        double a;
    };
    double frequence_ = 48000;
    double hz_ = -1, g_ = 0, norme_ = 1;
    Paire b1_ = {}, b2_ = {}, avant_ = {};
    Etage e_[ETAGES_MAX] = {};
    int etages_ = 0;
    double crete_[2] = {}, chute_ = 1;
};

}  // namespace atelier::effets::dynamique
