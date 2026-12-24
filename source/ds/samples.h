// TakoTakt DS : les samples du projet en mémoire.
//
// Une piste garde le nom du fichier de son sample (projet_t.samples). Ici, on
// lit ce fichier sur la carte (takotakt/sons/, plateforme.h) et on le donne au
// synthé (synthe_sample). Rien ne le demande : à chaque image, l'interface
// accorde ce qui est chargé à ce que nomme le projet, d'où qu'il vienne (la
// carte, un chef qui l'envoie, le miroir d'un chef).
//
// Tous les samples d'un projet tiennent ensemble dans SAMPLES_OCTETS_MAX
// (sample.h) ; un fichier que nomment deux pistes n'y compte qu'une fois. Un
// sample qui manque, ne tient pas ou ne se lit pas : la piste joue son patch,
// et garde le nom (sur une autre carte, il y sera).

#ifndef SAMPLES_H
#define SAMPLES_H

#include "../coeur/projet.h"

enum
{
    SAMPLE_AUCUN,       // la piste n'en nomme pas
    SAMPLE_PRET,        // en mémoire, le synthé le joue
    SAMPLE_ABSENT,      // pas de ce fichier sur la carte (ou pas de carte)
    SAMPLE_LOURD,       // il ne tient pas à côté de ceux des pistes d'avant
    SAMPLE_ILLISIBLE,   // un fichier abîmé, d'une version à venir, ou sans sample
};

// À appeler à chaque image : ne coûte rien tant que rien ne change. Sinon, lit
// la carte (une seconde environ pour 1 Mo) en remplissant le son
// (synthe_attente) ; les pistes qui attendent se taisent. Ouvrir le fichier peut
// quand même faire décrocher un son qui joue (vu sur la 3DS, dans son
// émulateur) ; le garde-fou n'en tient pas compte. Les places se donnent dans
// l'ordre des pistes : le même projet donne toujours le même résultat. Rend les
// pistes dont le sample vient d'être refusé (un bit chacune).
uint32_t samples_accorder(const projet_t *p);
// Rend toute la mémoire : le prochain samples_accorder relira la carte (un
// projet qu'on ouvre : ses fichiers ont pu changer, ou arriver).
void samples_oublier(void);

int samples_etat(int piste);                // SAMPLE_…
const sample_t *samples_lire(int piste);    // celui que joue la piste ; NULL sinon
uint32_t samples_poids(void);               // les octets de tous ceux qui sont chargés
// Ce que pourrait peser celui de cette piste, à la place du sien : à demander
// avant de nommer un autre fichier (un refus après coup ôterait le sien, ou
// celui d'une piste d'après).
uint32_t samples_reste(int piste);

#ifdef ESSAI_HOTE
extern void *(*samples_reserver)(size_t n);     // malloc ; les essais : une mémoire qui se refuse
#endif

#endif
