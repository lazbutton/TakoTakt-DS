// TakoTakt DS : les sons de la batterie, calculés d'avance.
//
// Un fût ne passe pas par les voix du synthé : son son est calculé une fois
// (à l'ouverture d'un projet, puis à chaque réglage changé) dans un tampon,
// que le rendu rejoue tel quel à chaque frappe (une multiplication et deux
// additions par trame). Le calcul est en entiers, quelques millisecondes.
//
//   Kick     une sinusoïde dont la hauteur tombe (Timbre : de combien) vers
//            l'Accord, et s'éteint en « Déclin »
//   Caisse   un corps (sinusoïde qui tombe un peu) et un bruit filtré entre
//            1 et 8 kHz ; Timbre : la part du bruit
//   Charley  six carrés à des rapports métalliques et du bruit (Timbre : sa
//            part), deux passe-haut ; Accord : la hauteur et la brillance

#ifndef BATTERIE_H
#define BATTERIE_H

#include "commun.h"

#define BATTERIE_MAX (FREQ_ECH * 8 / 10)    // 0,8 s : le plus long déclin
#define BATTERIE_CRETE 26000                // un son calculé culmine là

// Calcule le son d'un fût dans « dest » (BATTERIE_MAX trames) ; rend sa
// longueur. « attente », si elle est donnée, est appelée toutes les 1024
// trames (la DS y remplit le flux du son pendant le calcul).
int batterie_calculer(int fut, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void));

// La durée du son (jusqu'à −60 dB), en millisecondes, d'après son déclin.
int batterie_duree_ms(int fut, int declin);
// Le texte d'un réglage : « 52 Hz », « 280 ms », « 50 % »… (12 octets).
void batterie_texte(int fut, int reglage, int valeur, char *buf);

#endif
