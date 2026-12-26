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
//
// Le sampler (projet de la version 9) : le second sample d'une piste
// (projet_t.samples2) et celui d'un fût (samples_futs) se chargent de même,
// après les premiers, comptés dans le même plafond. Eux ne sont pas donnés au
// synthé ici : qui s'en sert les prend (samples_second, samples_fut) quand
// samples_version change, et pose de quoi les rendre (samples_second_retire,
// samples_fut_retire). Un second sample ne sert qu'à un nuage : là où il n'y en a
// pas (la DS, la 3DS), il ne se charge pas (SAMPLE_AUCUN) et ne prend la place de
// personne ; le projet garde son nom.

#ifndef SAMPLES_H
#define SAMPLES_H

#include "../coeur/fichier_son.h"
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
// (Un second sample ou celui d'un fût refusé : samples_refus.)
uint32_t samples_accorder(const projet_t *p);
// Rend toute la mémoire : le prochain samples_accorder relira la carte (un
// projet qu'on ouvre : ses fichiers ont pu changer, ou arriver).
void samples_oublier(void);

// Qui demande un sample dans un projet : le premier d'une piste (son rang), son
// second, celui d'un fût. Les places se donnent dans cet ordre.
#define SAMPLES_SECOND NB_PISTES            // + la piste
#define SAMPLES_FUT (2 * NB_PISTES)         // + le fût
#define SAMPLES_DEMANDES (2 * NB_PISTES + NB_FUTS)
#ifndef AVEC_SECONDS            // (l'essai samples_projet les veut partout)
#define AVEC_SECONDS MACHINE_FORTE
#endif

// « qui » : une piste (son premier sample, comme avant), ou SAMPLES_SECOND +
// la piste, ou SAMPLES_FUT + le fût.
int samples_etat(int qui);                  // SAMPLE_…
const sample_t *samples_lire(int qui);      // celui qui est en mémoire pour lui ; NULL sinon
uint32_t samples_poids(void);               // les octets de tous ceux qui sont chargés
// Ce que pourrait peser le sien, à la place de celui qu'il a : à demander
// avant de nommer un autre fichier (un refus après coup ôterait le sien, ou
// celui d'un demandeur d'après).
uint32_t samples_reste(int qui);

// Le sampler. Le second sample d'une piste, celui d'un fût (NULL : aucun, ou
// refusé : samples_etat le dit).
const sample_t *samples_second(int piste);
const sample_t *samples_fut(int fut);
// Ce que le fichier d'un sample chargé dit de plus (« qui », comme plus haut) :
// le tempo de sa boucle (« TEMP »), son nuage (« GRAI », GRAIN_OCTETS octets).
// NULL : il n'en a pas, ou n'est pas en mémoire.
const fson_tempo_t *samples_tempo(int qui);
const uint8_t *samples_grain(int qui);
// Change chaque fois que ce qui est en mémoire change (un sample chargé, rendu,
// oublié) : qui a donné un second sample ou celui d'un fût au synthé les
// redonne alors (NULL compris).
uint32_t samples_version(void);
// Appelées, si on les pose, avant que la mémoire d'un second sample ou de
// celui d'un fût soit rendue ou change de fichier : le reprendre au synthé
// (synthe_sample2(piste, NULL), synthe_fut_sample(fut, NULL)), qui ne doit
// plus rien en lire. Une par lot de l'interface : le nuage, la batterie.
extern void (*samples_second_retire)(int piste);
extern void (*samples_fut_retire)(int fut);
// Les seconds samples et ceux des fûts refusés depuis le dernier appel (un bit
// par demandeur, SAMPLES_SECOND + la piste, SAMPLES_FUT + le fût), une fois
// chacun : de quoi le dire à l'écran.
uint32_t samples_refus(void);

#ifdef ESSAI_HOTE
extern void *(*samples_reserver)(size_t n);     // malloc ; les essais : une mémoire qui se refuse
#endif

#endif
