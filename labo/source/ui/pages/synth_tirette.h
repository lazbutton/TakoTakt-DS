// TakoTakt Lab : les tirettes des pages synth_mix et synth_lfo (fiches L10, L12).
//
// Les planches : un trait debout (de 36 à 80) et une barre de 9 × 2 qu'on
// pousse (à 0, en bas). La colonne entière se touche : la valeur va où est le
// stylet.

#ifndef PAGES_SYNTH_TIRETTE_H
#define PAGES_SYNTH_TIRETTE_H

#include "ui/pages.h"

// La colonne : de ce haut à ce bas, large de « l » autour de x. Sa zone est
// celle de la page : « tenue » (le stylet la tient) va dans sa signature.
void tirette_dessiner(int x, int valeur, bool tenue);   // 0 à 127
void tirette_cible(int id, int x, int l);
int tirette_valeur(int y);                              // ce que dit le stylet à cette hauteur

#endif
