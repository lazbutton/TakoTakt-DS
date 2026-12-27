// TakoTakt Atelier : le cœur du compresseur, sans rien de la table des réglages : l'effet Compresseur le
// pose dans un emplacement (compresseur.cpp), le mixage peut poser le même sur le général (la « colle »).
//
//   Compression c;
//   c.preparer(frequence);                       // hors du fil du son
//   ReglagesCompression r;                        // une valeur par trame pour chacun, dans son unité
//   const Constante seuil(-12), taux(2)…;         // ou ce qui ne bouge pas (niveau.h)
//   r.seuil = seuil.v;  r.taux = taux.v; …
//   c.traiter(r, n, gauche, droite);              // sur place, de 1 à LOT_MAX trames, sans retard
//
// Il n'alloue rien, ne retarde rien ; reduction_db() dit de combien il baisse, pour un afficheur.
#pragma once

#include "effets/dynamique/niveau.h"
#include "noyau/bloc.h"

namespace atelier::effets::dynamique {

struct ReglagesCompression {
    const double* seuil = nullptr;      // dB
    const double* taux = nullptr;       // de 1 à 20
    const double* attaque = nullptr;    // ms
    const double* relache = nullptr;    // ms
    const double* genou = nullptr;      // dB, sa largeur, centrée sur le seuil
    const double* gain = nullptr;       // dB
    const double* ecoute = nullptr;     // Hz
};

// La courbe : de combien baisser un son tenu à ce niveau, en dB (0 ou plus).
constexpr double reduction_tenue(double niveau_db, double seuil, double taux, double genou) noexcept {
    const double depasse = niveau_db - seuil, pente = 1 - 1 / taux;
    if (2 * depasse <= -genou) return 0;
    if (2 * depasse >= genou) return pente * depasse;
    const double x = depasse + 0.5 * genou;
    return pente * x * x / (2 * genou);
}

class Compression {
public:
    void preparer(double frequence);
    void vider() noexcept [[clang::nonblocking]];
    void traiter(const ReglagesCompression& r, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    double reduction_db() const noexcept [[clang::nonblocking]] { return baisse_; }

private:
    Niveau niveau_;
    double par_ms_ = 48;
    double baisse_ = 0;             // en dB, 0 ou plus
    double attaque_ = -1, relache_ = -1, part_attaque_ = 0, part_relache_ = 0;
};

}  // namespace atelier::effets::dynamique
