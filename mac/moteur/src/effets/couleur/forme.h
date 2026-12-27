// TakoTakt Atelier : une forme (la courbe d'une saturation), et son calcul sans repliement.
//
// L'anti-repliement (ADAA, « antiderivative antialiasing », d'ordre 2) : entre deux échantillons, le son
// d'entrée va en ligne droite ; la sortie n'est pas f(x) à un instant, mais la moyenne de f(x(t)) sous un
// triangle de deux échantillons de large. Ce qui se replierait depuis k fois la fréquence f_h, à 20 kHz près,
// perd (20 kHz / f_h)² : −51 dB à 384 kHz, en plus de ce qu'apporte le suréchantillonnage. La moyenne a une
// écriture exacte avec les deux primitives de f ; quand x bouge trop peu pour qu'on divise, un
// développement prend le relais.
//
// Une forme est une table : par morceaux, un polynôme de degré 5 de sa seconde primitive, d'où sortent
// f et sa première primitive. N'importe quelle courbe coûte donc pareil. Les tables ne changent plus une
// fois faites : tous les effets se les partagent.
#pragma once

#include <cstddef>
#include <vector>

#include "noyau/bloc.h"

namespace atelier::effets::couleur {

inline constexpr int FACTEUR_COULEUR = 8;                       // le plus fort suréchantillonnage de ces effets
inline constexpr int HAUT_COULEUR = LOT_MAX * FACTEUR_COULEUR;  // échantillons d'un lot à cette fréquence
inline constexpr int FIN_COULEUR = 2 * HAUT_COULEUR;             // et par demi-pas (formeur.h)

class Forme {
public:
    // « f » doit être lisse à l'échelle de « pas », et constante au-delà de ±bord.
    // (une cassure de la seconde dérivée tombe de préférence sur un nœud).
    Forme(double (*f)(double x, double a, double b), double a, double b, double bord, double pas);

    double valeur(double x) const noexcept [[clang::nonblocking]];

    struct Point {
        double p2, p1, f, d1, d2;       // la seconde primitive, la première, f, ses deux dérivées
    };
    Point en(double x) const noexcept [[clang::nonblocking]];

private:
    // Le polynôme de la seconde primitive, autour de « noeud ».
    struct alignas(64) Cellule {
        double c[6] = {};
        double noeud = 0, reste = 0;
    };
    const Cellule& cellule(double x) const noexcept [[clang::nonblocking]];

    double debut_, inverse_, dernier_;
    std::vector<Cellule> cellules_;     // une de chaque côté pour l'extérieur
};

// La forme passée sur n échantillons (FIN_COULEUR au plus). « x » : les deux échantillons d'avant (x[0], x[1]), puis les n
// nouveaux. y[i] est centré sur x[i + 1] : un échantillon de retard.
void former(const Forme& f, const double* x, int n, double* y) noexcept [[clang::nonblocking]];
// Le même calcul pour le redressement, |x| : sa pointe est à zéro, elle s'écrit sans table.
void redresser(const double* x, int n, double* y) noexcept [[clang::nonblocking]];

// Ce que ce calcul (et la ligne droite entre deux échantillons) retire dans les aigus : (2 + cos ω) / 3.
// Un filtre de cinq coefficients le rend, à deux échantillons de retard : c'est fait à 0,003 dB près à huit
// fois 48 kHz, 0,006 à quatre fois, 0,13 à deux fois, 2,4 à une fois (à 20 kHz).
inline constexpr double RENDU[3] = {1.5, -5.0 / 18, 1.0 / 36};      // le centre, ±1, ±2

}  // namespace atelier::effets::couleur
