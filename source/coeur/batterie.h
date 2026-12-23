// TakoTakt DS : les sons de la batterie, calculés d'avance.
//
// Un fût ne passe pas par les voix du synthé : son son est calculé une fois
// (à l'ouverture d'un projet, puis à chaque réglage changé) dans un tampon,
// que le rendu rejoue tel quel à chaque frappe (une multiplication et deux
// additions par trame). Le calcul est en entiers, en ARM.
//
// Chaque fût a ses sons au choix (son « modèle » : six pour le kick, cinq
// pour la caisse et le charley, nb_modeles_fut de commun.h), que règlent tous
// Accord, Déclin et Timbre :
//
//   Kick     Rond    une sinusoïde qui tombe (Timbre : de combien) vers l'Accord
//            808     long, la hauteur glisse lentement et peu
//            Sec     court, un clic de bruit à l'attaque (Timbre : le clic)
//            Dur     saturé (Timbre : de combien)
//            Tek     un clac, puis une note saturée (Timbre : de combien) tenue
//                    le premier tiers de sa durée : le kick de la tekno
//            Zap     une longue chute, tenue de même (Timbre : d'une chute
//                    ample et pure à une chute courte et saturée)
//   Caisse   Claire  un corps qui tombe un peu et un bruit entre 1 et 8 kHz
//                    (Timbre : la part du bruit)
//            Clap    trois éclats de bruit, puis une traîne (Timbre : la traîne)
//            Rim     deux sinusoïdes et un clic, très courts (Timbre : la seconde)
//            Grosse  deux corps plus graves et un bruit plus sombre
//            Tek     du bruit dans une bande (Accord : son centre), un corps
//                    bref (Timbre : sa part), coupée net
//   Charley  808     six carrés métalliques et du bruit (Timbre : le bruit)
//            Bruit   du bruit seul (Timbre : sa brillance)
//            Shaker  du bruit en bande, attaque douce (Timbre : l'attaque)
//            Ride    les carrés, long, avec une cloche (Timbre : la cloche)
//            Tek     du bruit dans une bande (Accord : son centre ; Timbre : de
//                    large à étroite), net

#ifndef BATTERIE_H
#define BATTERIE_H

#include "commun.h"

#define BATTERIE_MAX (FREQ_ECH * 8 / 10)    // 0,8 s : le plus long son
#define BATTERIE_CRETE 26000                // un son calculé culmine là

// Le nom de chaque son ; NULL au-delà des sons d'un fût.
extern const char *const NOMS_MODELES[NB_FUTS][NB_MODELES_FUT];

// Calcule le son d'un fût dans « dest » (BATTERIE_MAX trames) ; rend sa
// longueur. « attente », si elle est donnée, est appelée toutes les 1024
// trames (la DS y remplit le flux du son pendant le calcul).
int batterie_calculer(int fut, int modele, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void));

// La durée du son (jusqu'à −60 dB), en millisecondes, d'après son déclin.
int batterie_duree_ms(int fut, int modele, int declin);
// Le texte d'un réglage : « 52 Hz », « 280 ms », « 50 % »… (12 octets).
void batterie_texte(int fut, int modele, int reglage, int valeur, char *buf);

#endif
