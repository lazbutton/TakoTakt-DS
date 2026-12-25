// TakoTakt Lab : ce que les pages disent à la vue « prise » (fiche L13).
//
// Le micro ouvert, la vue lit la capture elle-même (micro_capture). Le micro
// fermé, c'est à la page qui tient la prise de la lui donner : la page Record
// (L19) quand la prise est traitée, la source du son (L20) quand elle est
// gardée ou relue de la carte.

#ifndef VUES_PRISE_H
#define VUES_PRISE_H

#include "modele/prise.h"

// La prise à montrer ; pcm NULL : aucune. À rappeler quand ses échantillons
// changent. « p » est son traitement (l'écrêtage marqué, ce qui est gardé),
// NULL s'il n'est plus là. Rien n'est recopié : les deux restent en place
// jusqu'à l'appel suivant.
void vue_prise_montrer(const int16_t *pcm, uint32_t nb, const prise_t *p);

// Où en est la lecture, en trames de la prise (pas du sample cuit) ; −1 : rien
// ne joue. À appeler dans la tache de la page.
void vue_prise_tete(int32_t trame);

// La part de la prise que REC montre de près (son zoom), de la trame « de » à
// « a » : un trait sous l'onde. (0, 0) : toute la prise. vue_prise_montrer
// l'oublie.
void vue_prise_fenetre(uint32_t de, uint32_t a);

// Pour les autres vues : les crêtes de la prise montrée (PRISE_TRAITS, 0 à
// 255), lues par tranches ; vue_prise_mesurer en fait une et dit s'il en reste.
#define PRISE_TRAITS CAPTURE_BARRES
bool vue_prise_mesurer(void);
const uint8_t *vue_prise_traits(void);      // NULL : pas de prise

#endif
