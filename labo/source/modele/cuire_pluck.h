// TakoTakt Lab : la corde d'un PLUCK (fiche T17) : sa cuisson par étapes, et ce que la
// page, sa vue et son jeu en lisent. La corde elle-même : moteur/corde.h (T02). Sans
// libnds : compilé aussi sur le Mac.
//
// CUIRE. cuire_pluck (modele/type.h) donne au synthé la corde des réglages du son. Une
// corde neuve se calcule par étapes, à chaque image (type_avancer), une fois les réglages
// au repos ; jamais dans un bloc du son, qu'elle ferait décrocher. Tant qu'elle n'est pas
// prête, celle d'avant joue (de la même prise : une prise neuve joue d'abord la
// note du socle). Prête, prise_recuire() la donne. D'un trait sur une machine forte,
// et pendant un rendu en sample.
//
// DEUX PLACES, celle qui joue et celle qu'on cuit. La première se garde tant que les
// deux tiennent dans le poids d'un sample : un réglage remis où il était, ou X tenu et
// lâché, n'attendent pas.
//
// Ce qui la fait : la prise de START à END (retournée sous REVERSE), et HIT, DECAY,
// DAMP, PICK, STIFF, BODY, FEED. Les mêmes redonnent les mêmes échantillons, à l'octet.

#ifndef MODELE_CUIRE_PLUCK_H
#define MODELE_CUIRE_PLUCK_H

#include <stdbool.h>
#include <stdint.h>

#include "labo.h"

#define PLUCK_NOTE 57               // le La à 220 Hz, « A2 » pour le Lab : celui de DECAY et de l'écran
#define PLUCK_ENVELOPPE 64          // les points de l'enveloppe mesurée
#define PLUCK_LARGEUR_MAX 240       // la plus large des courbes (pluck_courbe)

// La cuisson

int pluck_avance(void);             // 0 à 100 ; −1 : rien ne cuit
void pluck_avancer(int tranches);   // une fois par image : tant de fois 192 trames, le son rempli entre deux
// La finir d'un trait et la donner au synthé : avant d'écrire le son.
void pluck_finir(void);
// Rendre la mémoire qui n'est plus lue : le son n'est plus un PLUCK.
void pluck_liberer(void);
uint32_t pluck_octets(void);        // ce qu'elle en a pris

// Ce que montre l'écran

// Ce qui frappe la corde dans le son en cours : la prise de START à END, dans le sens
// où on la joue ; NULL : pas de prise. Vaut jusqu'à la cuisson suivante.
const int16_t *pluck_prise(uint32_t *trames);
// La courbe de la corde sur sa première seconde à PLUCK_NOTE, de 0 à 255, en
// « largeur » + 1 points : mesurée sur la corde qui joue (jamais sur celle d'avant
// d'une autre prise). « reglee » : d'après DECAY seul, qui suit le doigt. Sans corde
// cuite, toujours d'après DECAY ; avec FEED, sans corde, à plat.
void pluck_courbe(const son_t *s, uint8_t *v, int largeur, bool reglee);
// Ce que dure la note PLUCK_NOTE de la corde, jusqu'à −60 dB, en millisecondes.
int pluck_duree_ms(const son_t *s);

#endif
