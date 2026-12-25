// TakoTakt DS : le projet rendu sans l'entendre, dans un fichier WAV.
//
// Sur une machine forte seulement (MACHINE_FORTE : l'iPhone) ; ailleurs, tout
// ce qui suit existe et ne fait rien : l'interface n'a pas de #if à écrire.
//
//     rendu_projet_lancer(P, RENDU_TOUT, RENDU_MORCEAU, DOSSIER_RENDUS);
//     à chaque image : rendu_projet_avancer(10);          // ms
//     l'écran :        rendu_projet_etat(), rendu_projet_part()
//     à la fin :       coque_demander(COQUE_PARTAGER, rendu_projet_fichier());
//
// Ce qui se rend : une piste, la batterie ou tout, sur 1, 2 ou 4 mesures (le
// projet tel qu'il jouerait, du premier temps, coupé net à la dernière trame :
// une boucle), ou le morceau entier (le set de Live : ses scènes dans l'ordre,
// chacune un cycle, puis ce qui résonne encore jusqu'au silence). Une piste
// demandée seule joue même coupée, avec sa part d'écho. Le son est celui qu'on
// entendrait, à l'échantillon : le même synthé, au même processeur, avec les
// samples du projet déjà en mémoire. Deux rendus du même projet sont les mêmes :
// les LFO et tous les hasards (les nuages compris) partent du même point.
//
// Comment : le rendu a son séquenceur et son synthé à lui (moteur_echanger, et
// une copie de S), mis en place le temps d'une tranche. Entre deux tranches,
// le direct est tel quel : l'heure des trames, la session du Mac, l'ensemble
// et les touches ne voient rien passer. Le direct se tait (son.c : il continue
// sans calculer son son) et reprend de lui-même. Le projet est copié au
// départ : on peut le changer pendant le rendu, sauf ses samples (RENDU_SAMPLE).
//
// Tout se fait dans la boucle principale. Jamais depuis synthe_attente.

#ifndef RENDU_PROJET_H
#define RENDU_PROJET_H

#include "../coeur/projet.h"

// La cible : une piste (0 à NB_PISTES − 1), PISTE_BATTERIE, ou tout.
#define RENDU_TOUT (-1)
// Les mesures : 1, 2, 4 (jusqu'à CYCLE_MAX), ou le morceau.
#define RENDU_MORCEAU 0

enum
{
    RENDU_AUCUN,        // rien de lancé depuis le démarrage
    RENDU_EN_COURS,
    RENDU_FINI,         // le fichier est là
    RENDU_ANNULE,       // par rendu_projet_annuler
    RENDU_CARTE,        // pas de carte, pleine, ou une écriture refusée (ou plus de mémoire)
    RENDU_SAMPLE,       // un sample a changé en mémoire pendant le rendu : à relancer
};

#if MACHINE_FORTE && !LABO

// Arrête la lecture en cours, et commence. « dossier » : DOSSIER_RENDUS ou
// DOSSIER_IMPORT (plateforme.h) ; le fichier prend le nom du projet (et de la
// piste), le premier qui soit libre : demo.wav, demo_basse.wav, demo_2.wav.
// Faux si un rendu est déjà en cours, chez un miroir (il n'a pas de projet à
// lui), ou si le fichier ne se crée pas (l'état est alors RENDU_CARTE).
bool rendu_projet_lancer(const projet_t *p, int cible, int mesures, const char *dossier);
// Calcule pendant « ms » millisecondes environ (10 à chaque image : l'écran
// suit), en remplissant le son entre deux tranches. Vrai tant qu'il en reste.
bool rendu_projet_avancer(int ms);
// Rien n'est gardé du fichier.
void rendu_projet_annuler(void);

int rendu_projet_etat(void);            // RENDU_…
bool rendu_projet_en_cours(void);
int rendu_projet_part(void);            // de 0 à 1000 (la fin du morceau, ce qui résonne : 1000)
uint32_t rendu_projet_trames(void);     // calculées jusqu'ici, à SAMPLE_FREQ_PLEINE
uint32_t rendu_projet_octets(void);     // ce que pèse le fichier jusqu'ici
// Son chemin depuis takotakt/ (« rendus/demo.wav »), comme le veut
// coque_demander ; "" tant que rien n'a été lancé.
const char *rendu_projet_fichier(void);

#ifdef ESSAI_HOTE
// Le synthé en place remis à son point de départ, comme pour un rendu : de
// quoi comparer le direct à un rendu, à l'échantillon.
void rendu_projet_synthe_neuf(void);
#endif

#else

static inline bool rendu_projet_lancer(const projet_t *p, int cible, int mesures, const char *dossier)
{
    (void)p;
    (void)cible;
    (void)mesures;
    (void)dossier;
    return false;
}
static inline bool rendu_projet_avancer(int ms) { (void)ms; return false; }
static inline void rendu_projet_annuler(void) { }
static inline int rendu_projet_etat(void) { return RENDU_AUCUN; }
static inline bool rendu_projet_en_cours(void) { return false; }
static inline int rendu_projet_part(void) { return 0; }
static inline uint32_t rendu_projet_trames(void) { return 0; }
static inline uint32_t rendu_projet_octets(void) { return 0; }
static inline const char *rendu_projet_fichier(void) { return ""; }

#endif

#endif
