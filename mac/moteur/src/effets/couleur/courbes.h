// TakoTakt Atelier : les courbes de la Saturation, de la Distorsion et du Pli. Toutes passent par zéro avec
// une pente de 1 (un son faible sort tel quel, au gain près) et s'arrêtent vers ±1.
//
// Les tables se fabriquent à la première demande, hors du fil du son, puis ne changent plus.
#pragma once

#include "effets/couleur/forme.h"

namespace atelier::effets::couleur::courbes {

inline constexpr int GENRES = 4;
inline constexpr int ETAGES = 6;

// Lampe, Bande, Diode, Dure.
const Forme& saturation(int genre);
// Douce, Dure, Fuzz, Redresse ; « bout » : la Forme à 0 % ou à 100 %.
const Forme& distorsion(int genre, int bout);
// 1 à 6 plis. Quel côté se plie : les deux (0), le haut seul (1), le bas seul (2) ; l'autre s'arrête à ±1.
const Forme& pli(int etages, int cote);

}  // namespace atelier::effets::couleur::courbes
