// TakoTakt Atelier : les tables d'ondes. Une banque, fabriquée une fois au lancement à partir des
// recettes de mac/sons/tables/usine.h, que toutes les voix lisent sans jamais l'écrire.
//
// Une table : CADRES ondes d'un cycle (la position va de la première à la dernière). Un cadre : une
// onde par octave (un « étage »), chacune avec deux fois moins d'harmoniques que la précédente. Pour une
// note, on lit l'étage dont la plus haute harmonique tombe entre 21,5 et 43 kHz : tout ce qu'on entend y
// est, sans une harmonique de trop.
//
// Un étage de N harmoniques a 8·N échantillons, lus par une spline d'ordre 5 (B-spline, six points). Une
// spline lisse : elle atténue le haut de l'étage (sinc⁶), ce qui est compensé d'avance, harmonique par
// harmonique, en fabriquant la table : la lecture est plate. Elle laisse des images autour des multiples
// de la fréquence de la table, 100 dB au moins sous l'harmonique qui les cause ; avec ce plafond de
// 43 kHz, celles qui retombent dans ce qu'on entend sont à −126 dB au pire pour une lecture simple.
// (Un polynôme de Lagrange au même prix laisse des images 60 dB plus fortes : mesuré, écarté.)
//
// Les échantillons sont gardés en 32 bits (une table lue en boucle n'a pas de bruit : l'arrondi devient
// une distorsion harmonique à −150 dB) ; tout le calcul est en 64 bits.
#pragma once

#include <complex>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <span>
#include <vector>

namespace atelier::voix::osc {

class Banque {
public:
    inline static constexpr int ETAGES = 11;                // de 1024 harmoniques à une seule
    inline static constexpr double PLAFOND_HZ = 43000;      // la plus haute harmonique d'un étage qu'on lit
    inline static constexpr double MARGE = 1.07;            // de quoi une note peut déborder avant de changer d'étage
    inline static constexpr int AVANT = 2, APRES = 4;       // les échantillons recopiés aux deux bouts

    // La banque d'usine : fabriquée au premier appel (hors du fil du son : dans preparer()), puis la même.
    static const Banque& usine();
    // Une table à soi, tirée d'un son (S751) : ses « nombre » premiers cycles de « longueur » trames, au niveau du fichier, sans
    // leur part continue ; le premier canal seul. Au-delà de CADRES_MAX, il en garde autant, étalés d'un bout à l'autre. Nul : il
    // n'y a pas là un cycle entier. Hors du fil du son.
    inline static constexpr int CADRES_MAX = 64;
    static std::shared_ptr<const Banque> d_un_son(std::span<const std::int16_t> trames, int canaux, int longueur, int nombre);

    int tables() const noexcept [[clang::nonblocking]] { return tables_; }
    int cadres() const noexcept [[clang::nonblocking]] { return cadres_; }
    static constexpr int harmoniques(int etage) noexcept { return 1024 >> etage; }
    // Les échantillons d'un cycle à cet étage.
    static constexpr int longueur(int etage) noexcept { return harmoniques(etage) * 8 < 64 ? 64 : harmoniques(etage) * 8; }
    // L'étage à lire pour une onde dont la fondamentale effective est f (Hz) : le premier dont la plus
    // haute harmonique ne dépasse pas le plafond.
    static int etage_pour(double hz) noexcept [[clang::nonblocking]] {
        int e = 0;
        while (e < ETAGES - 1 && harmoniques(e) * hz > PLAFOND_HZ) e++;
        return e;
    }
    // Le même, en gardant l'étage d'avant tant que la note n'en est pas sortie de 7 % (un bon demi-ton) :
    // un vibrato à cheval sur une frontière ne fait pas changer d'étage à chaque aller-retour. La plus
    // haute harmonique reste au-dessus de 20 kHz. « avant » < 0 : aucun.
    static int etage_pour(double hz, int avant) noexcept [[clang::nonblocking]] {
        if (avant >= 0 && avant < ETAGES) {
            const double haut = harmoniques(avant) * hz;
            if (haut <= MARGE * PLAFOND_HZ && (avant == 0 || haut > 0.5 * PLAFOND_HZ / MARGE)) return avant;
        }
        return etage_pour(hz);
    }

    // Le premier échantillon du cycle d'un cadre à un étage ; AVANT échantillons le précèdent et APRES
    // le suivent, recopiés de l'autre bout. Le cadre suivant de la même table est « pas_cadre() » plus loin.
    const float* cycle(int table, int cadre, int etage) const noexcept [[clang::nonblocking]] {
        return donnees_.data() + (static_cast<std::size_t>(table) * cadres_ + cadre) * par_cadre_ + debut_[etage];
    }
    std::size_t pas_cadre() const noexcept [[clang::nonblocking]] { return par_cadre_; }
    // L'intégrale de la première moitié du cycle d'un cadre (celle de la seconde est son opposée) : pour
    // retirer la composante continue que la torsion « Largeur » fait naître.
    double demi_aire(int table, int cadre) const noexcept [[clang::nonblocking]] {
        return demi_aires_[static_cast<std::size_t>(table) * cadres_ + cadre];
    }
    // Ce que pèse la banque, en octets, et le temps de processeur qu'a pris sa fabrication.
    std::size_t octets() const noexcept { return donnees_.size() * sizeof(float); }
    double secondes() const noexcept { return secondes_; }

private:
    // Les harmoniques d'un cadre, de 1 à 1024 : X[h], où l'onde est la somme des Re(X[h]·e^(2πi·h·x)).
    using Dit = std::function<void(int table, int cadre, std::vector<std::complex<double>>& x)>;
    Banque(int tables, int cadres, const Dit& dit, bool a_la_crete);
    int tables_ = 0, cadres_ = 0;
    std::size_t par_cadre_ = 0;
    std::size_t debut_[ETAGES] = {};
    std::vector<float> donnees_;
    std::vector<double> demi_aires_;
    double secondes_ = 0;
};

// Les six poids de la spline d'ordre 5 pour lire entre l'échantillon 0 et le 1, à la part « d » du
// chemin : ceux des échantillons −2, −1, 0, 1, 2 et 3. Leur somme vaut 1.
inline void poids_spline(double d, double p[6]) noexcept [[clang::nonblocking]] {
    const double d2 = d * d, d3 = d2 * d, d4 = d2 * d2, d5 = d4 * d, e = 1 - d, e2 = e * e;
    p[0] = e2 * e2 * e * (1.0 / 120);
    p[1] = (26 - 50 * d + 20 * d2 + 20 * d3 - 20 * d4 + 5 * d5) * (1.0 / 120);
    p[2] = (66 - 60 * d2 + 30 * d4 - 10 * d5) * (1.0 / 120);
    p[3] = (26 + 50 * d + 20 * d2 - 20 * d3 - 20 * d4 + 10 * d5) * (1.0 / 120);
    p[4] = (1 + 5 * d + 10 * d2 + 10 * d3 + 5 * d4 - 5 * d5) * (1.0 / 120);
    p[5] = d5 * (1.0 / 120);
}

// Deux cadres voisins d'un étage, et le fondu de l'un à l'autre : de quoi lire une table à une position.
struct Lecture {
    const float* un = nullptr;
    const float* deux = nullptr;
    double fondu = 0;       // 0 : le premier cadre, 1 : le second
    double longueur = 0;
};

// La valeur de la table à la phase x (en tours, quelconque).
inline double lire(const Lecture& l, double x) noexcept [[clang::nonblocking]] {
    x -= static_cast<double>(static_cast<long long>(x));
    if (x < 0) x += 1;
    const double place = x * l.longueur;
    const int i = static_cast<int>(place);
    double p[6];
    poids_spline(place - i, p);
    const float* a = l.un + i - 2;
    const float* b = l.deux + i - 2;
    const double va = p[0] * a[0] + p[1] * a[1] + p[2] * a[2] + p[3] * a[3] + p[4] * a[4] + p[5] * a[5];
    const double vb = p[0] * b[0] + p[1] * b[1] + p[2] * b[2] + p[3] * b[3] + p[4] * b[4] + p[5] * b[5];
    return va + l.fondu * (vb - va);
}

}  // namespace atelier::voix::osc
