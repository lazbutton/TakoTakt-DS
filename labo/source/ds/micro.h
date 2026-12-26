// Le micro de la DS.
//
// Ouvert dès qu'on entre dans la page Record (il met une demi-seconde à se
// poser), fermé dès qu'on en sort. TANT QU'IL EST OUVERT, LE LAB SE TAIT :
// la boucle du son demande micro_ouvert() et rend du silence, sinon le
// haut-parleur s'enregistre avec la voix.
//
// Une fois par image, dans la boucle principale : micro_avancer(). Tout ce
// que l'écran montre (le niveau, l'onde, où en est la prise) se lit alors dans
// micro_capture() (capture_t, prise.h). La prise finie (CAPTURE_FINIE), on
// ferme le micro et on la donne à prise_commencer.
//
// labo/essais/faux_micro.c est le même, sans la DS.

#ifndef MICRO_H
#define MICRO_H

#include "../modele/prise.h"

// GAIN : Low, Mid, High, Max (20, 40, 80, 160 fois).
#define MICRO_NB_GAINS    4
#define MICRO_GAIN_DEPART 1

bool micro_ouvrir(void);        // faux : il ne répond pas
void micro_fermer(void);        // une prise en cours est finie (capture_arreter)
bool micro_ouvert(void);

// Le gain se règle-t-il ? Seulement avec l'ARM7 du Lab (labo/arm7) ; avec
// celui de BlocksDS, il reste au plus fort et GAIN quitte la page. À lire une
// fois le micro ouvert.
bool micro_gain_reglable(void);
void micro_regler_gain(int cran);
int micro_gain(void);

// Enregistrer (voir capture_prendre), arrêter (capture_arreter).
void micro_prendre(int16_t *pcm, uint32_t trames, depart_t depart);
void micro_arreter(void);

void micro_avancer(void);
const capture_t *micro_capture(void);

// Écouter sans capturer (GRAIN de PUSH : le micro dans le nuage, fiche E15) :
// les trames que le micro a entendues depuis le dernier appel, mono, 16 bits,
// à prise_freq(), au gain réglé ; au plus « max », le reste attend le prochain
// appel (la file tient une demi-seconde : au-delà, micro_perdues). Rend leur
// nombre ; 0 le micro fermé. Rien ne passe par la capture : ni niveau, ni onde,
// ni prise. Dans une même image, micro_avancer ou micro_ecouter, pas les deux :
// chacun vide la file. Le Lab ne se tait pas tout seul : qui ouvre le micro
// pour l'écouter laisse labo_muet comme il est, et prend garde au haut-parleur.
uint32_t micro_ecouter(int16_t *pcm, uint32_t max);

// Trames perdues depuis l'ouverture, faute de micro_avancer assez tôt (la
// file tient une demi-seconde) : 0, ou la prise a un trou.
uint32_t micro_perdues(void);

#endif
