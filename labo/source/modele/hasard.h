// TakoTakt Lab : le tirage d'un son (RANDOM, fiche L15).
//
// Un tirage reste dans la famille du son de départ (les sept de TakoTakt DS :
// nappe, basse, clavier, solo, cloche, percussion, bruitage) : celle du son
// d'usine qui lui ressemble le plus. Il en croise les sons d'usine, un pour
// chaque chose qu'on entend, puis écarte un peu chaque réglage.
//
//  - tirés : le timbre (les ondes, leur accord, leur mode, le sub, le bruit), le
//    filtre et son enveloppe, l'enveloppe de l'ampli, le LFO, l'unisson, l'écho ;
//  - ce qui va ensemble vient du même son : une FM et l'enveloppe qui la mène,
//    un passe-bande et ce qu'il laisse passer ;
//  - gardés : le jeu, la glisse et le pano (comment on joue ce son), PLAY,
//    EXPORT, le micro ;
//  - PUSH s'éteint, et la source redevient les oscillateurs : un tirage est un
//    patch, que TakoTakt DS joue tel quel ;
//  - des planchers : jamais un son muet, ni qui se fait attendre.

#ifndef MODELE_HASARD_H
#define MODELE_HASARD_H

#include "modele/son.h"

// Tire un son jouable à partir de « s » (sa famille guide le tirage), avec
// cette graine (hasard_suivant, commun.h) : la même donne le même son. Il
// s'appelle « Random ». Faux : rien n'a été tiré, « s » n'a pas changé.
// Reste à l'appelant à le charger : son_charger(&s, "Random rolled").
bool hasard_tirer(son_t *s, uint32_t *graine);

// La famille d'un patch, 0 à HASARD_FAMILLES − 1, dans l'ordre de LIBRARY.
#define HASARD_FAMILLES 7
int hasard_famille(const patch_t *p);

#endif
