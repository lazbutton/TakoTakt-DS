// TakoTakt Atelier : une bande d'égaliseur, dont la réponse est celle du filtre analogique.
//
// La transformation habituelle (bilinéaire) écrase les aigus : une cloche à 14 kHz y est plus étroite que
// demandée. Ici les pôles sont ceux de l'analogique, tels quels ; le numérateur est ajusté pour que le gain
// soit le bon au continu, à la fréquence de la bande et vers 20 kHz. À quatre fois la fréquence de la carte,
// l'écart à la théorie reste sous 0,03 dB par bande jusqu'à 20 kHz.
//
// Le filtre tourne sous la forme à états trapézoïdale : n'importe quel filtre d'ordre 2 s'y écrit, et ses
// coefficients peuvent glisser pendant qu'il joue.
#pragma once

#include "effets/couleur/filtres.h"

namespace atelier::effets::couleur {

enum class SorteBande { plateau_bas, cloche, plateau_haut, coupe_bas, coupe_haut };

// La théorie, avec s = i f / hz, A = 10^(gain / 40) :
//   cloche         (s² + s A/Q + 1) / (s² + s/(A Q) + 1), 1/Q = 2 sh(ln 2 / 2 × largeur)
//   plateau bas    A (s² + √A s/Q + A) / (A s² + √A s/Q + 1), Q = 1 / √(2 × largeur)
//   plateau haut   A (A s² + √A s/Q + 1) / (s² + √A s/Q + A)
//   coupe-bas      s² / (s² + s/Q + 1) ;   coupe-haut   1 / (s² + s/Q + 1)
double gain_theorique(SorteBande sorte, double hz, double gain_db, double largeur, double f) noexcept [[clang::nonblocking]];

// Un filtre d'ordre 2 en forme à états : son coefficient, son amortissement, et ce qu'il prend de ses sorties.
struct FiltreBande {
    double g = 0.1, k = 1;
    double bas = 1, bande = 1, haut = 1;        // (1, k, 1) : le son d'entrée, tel quel
};
FiltreBande concevoir(SorteBande sorte, double hz, double gain_db, double largeur, double frequence) noexcept [[clang::nonblocking]];

}  // namespace atelier::effets::couleur
