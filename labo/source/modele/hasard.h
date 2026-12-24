// TakoTakt Lab : le tirage d'un son (RANDOM, fiche L15).
//
// Le socle pose ce fichier avec ce que les pages appellent ; L15 le remplit.

#ifndef MODELE_HASARD_H
#define MODELE_HASARD_H

#include "modele/son.h"

// Tire un son jouable à partir de « s » (sa famille guide le tirage), avec
// cette graine (hasard_suivant, commun.h). Faux : rien n'a été tiré, « s »
// n'a pas changé.
bool hasard_tirer(son_t *s, uint32_t *graine);

#endif
