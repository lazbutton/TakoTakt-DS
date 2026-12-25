// La coque : ce que l'app iPhone sait faire autour de la console, et que la DS
// n'a pas (PLAN-SAMPLER.md, « Les noms convenus »).
//
//   pince_lire      deux doigts sur l'écran du bas : la coque appelle
//                   lab_pince(tenu, x, y, echelle), le Lab le lit ici, une fois
//                   par image (le socle des pages, ui/pages.c, qui le donne à
//                   la page : page_t.pincer). Sur la DS : jamais (coque.c).
//                   Dans les essais : labo/essais/faux_pince.c.
//   coque_demander  importer un fichier ou un dossier, partager un fichier
//                   (source/ds/plateforme.h, fiche E00) : sans effet dans la
//                   ROM (coque.c). Dans les essais, c'est la fausse DS de
//                   TakoTakt DS qui le définit (essais/faux_ds.c).
//
// Sur l'iPhone, les deux sont à la coque (ios/, fiche E03).

#ifndef LABO_COQUE_H
#define LABO_COQUE_H

#include <stdbool.h>

// Vrai tant que deux doigts sont posés : leur milieu en pixels de l'écran du
// bas, leur écart sur 256 (256 à la pose, 512 deux fois plus écartés). Faux :
// rien n'est écrit.
bool pince_lire(int *x, int *y, int *echelle);

#endif
