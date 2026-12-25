// TakoTakt Lab : TAPE et le LFO du patch (fiche T21). Sans libnds.
//
// WOW est le pleurage de la bande : le LFO du patch sur la hauteur (un sinus à
// 0,7 Hz), que TakoTakt DS joue aussi et que montre l'onglet LFO. La case
// changée, le patch suit dans le même geste (cuire_tape). Le nuage et le sample,
// eux, ne sont pas ceux de TAPE : la prise se joue telle que le sampler la cuit.

#ifndef MODELE_CUIRE_TAPE_H
#define MODELE_CUIRE_TAPE_H

#include <stdbool.h>

// Écrire dans le patch du son en cours, par son_regler, ce que dit sa case WOW.
void tape_wow_ecrire(void);
// Le LFO du patch ne sert à rien, et WOW n'y a jamais été écrit : la page peut le
// poser à l'arrivée d'une bande. (Faux si la case dit 0, ou si le son a son
// vibrato, ses balayages : on ne les lui prend pas.)
bool tape_wow_a_poser(void);

#endif
