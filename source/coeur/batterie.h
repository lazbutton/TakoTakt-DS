// TakoTakt DS : les sons de la batterie, calculés d'avance.
//
// Un fût ne passe pas par les voix du synthé : son son est calculé une fois
// (à l'ouverture d'un projet, puis à chaque réglage changé) dans un tampon,
// que le rendu rejoue tel quel à chaque frappe (une multiplication et deux
// additions par trame). Le calcul est en entiers, en ARM.
//
// Chaque fût a cinquante à soixante sons au choix (son « modèle »,
// nb_modeles_fut de commun.h), rangés par familles, que règlent tous Accord,
// Déclin et Timbre.
// Les premiers, chacun son calcul (batterie.arm.c) :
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
//
// Les autres sont des recettes : fabrique_recettes.h dit de chacune ce qu'elle
// est et ce que mène son Timbre ; fabrique.h, comment elles se calculent.

#ifndef BATTERIE_H
#define BATTERIE_H

#include "commun.h"
#include "sample.h"

#define BATTERIE_MAX (FREQ_ECH * 8 / 10)    // 0,8 s : le plus long son
#define BATTERIE_CRETE 26000                // un son calculé culmine là

// Le nom de chaque son ; NULL au-delà des sons d'un fût.
extern const char *const NOMS_MODELES[NB_FUTS][NB_MODELES_FUT];
// Sa famille (« Boîte », « Techno »…), et le premier son de la famille d'avant
// ou d'après la sienne (sens −1 ou 1), en faisant le tour.
const char *batterie_famille(int fut, int modele);
int batterie_famille_voisine(int fut, int modele, int sens);
// Ce son est-il au choix ? Un son retiré de la liste garde son rang, et se joue dans les projets qui l'ont.
bool batterie_propose(int fut, int modele);
// Parmi ceux qui sont au choix : celui d'avant ou d'après (sens −1 ou 1), en faisant le tour ; le rang d'un son, et le son d'un rang
// (−1 : aucun).
int batterie_voisin(int fut, int modele, int sens);
int batterie_rang(int fut, int modele);
int batterie_au_rang(int fut, int rang);

// Calcule le son d'un fût dans « dest » (BATTERIE_MAX trames) ; rend sa
// longueur. « attente », si elle est donnée, est appelée toutes les 1024
// trames (la DS y remplit le flux du son pendant le calcul).
int batterie_calculer(int fut, int modele, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void));

// La durée du son (jusqu'à −60 dB), en millisecondes, d'après son déclin.
int batterie_duree_ms(int fut, int modele, int declin);
// Le texte d'un réglage : « 52 Hz », « 280 ms », « 50 % »… (12 octets).
void batterie_texte(int fut, int modele, int reglage, int valeur, char *buf);

// Un fût peut jouer un sample à la place de son modèle (synthe_fut_sample) :
// sa première zone, tête et boucle à la suite, une fois, à la fréquence du
// sample ; Accord, Déclin et Timbre ne lui disent rien, son volume, son envoi
// vers l'écho et ses frappes, si. Et une frappe peut en couper d'autres
// (synthe_etouffe). Ce que le synthé en garde, à côté de S (synthe_interne.h),
// où bat_long est désormais la fin de la frappe en cours : la longueur du
// modèle ou du sample, ou plus tôt si une autre frappe l'étouffe.
//
// Une frappe ordinaire (un modèle, ou un sample mono à pleine fréquence et sans
// boucle, que rien n'étouffe) relit ses trames en mémoire rapide, comme avant ;
// les autres se rendent « à part » (fut_a_part, dans la mémoire principale).
#define FUT_FONDU 128       // trames (4 ms) : une frappe étouffée, ou un sample coupé dans sa boucle

typedef struct
{
    int32_t modele_long[NB_FUTS];   // le modèle calculé, en trames ; 0 pendant un calcul
    uint8_t groupe[NB_FUTS];        // d'étouffement ; 0 : aucun
    const int16_t *lu[NB_FUTS];     // les trames de la frappe en cours (son modèle, ou un sample mono à pleine fréquence)
    const int16_t *direct[NB_FUTS]; // les mêmes, si elles se rendent telles quelles ; NULL : à part
    bool fondu[NB_FUTS];            // ses FUT_FONDU dernières trames s'éteignent
#if SAMPLES
    bool boucle[NB_FUTS];           // le sample a une boucle : jouée une fois, elle finit en plein son
    sample_t sample[NB_FUTS];       // sa première zone seule, sans boucle ; nb_zones 0 : le modèle
#endif
} futs_t;
extern futs_t FUTS;

#endif
