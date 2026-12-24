// TakoTakt Lab : l'historique, le son de départ, la comparaison (fiche L15).
//
// Chaque geste qui change le son fait une ligne ; toucher une ligne remet le
// son tel qu'il était avant ce geste, à l'octet. Les 64 derniers gestes sont là,
// et le départ, toujours. Un geste fait après un retour coupe la suite.
//
// L'historique est celui d'un son : il repart quand un autre est chargé, tiré ou
// gardé (planche Sound-Unsaved : « HISTORY starts again with the new sound »).
// Une prise n'est donc jamais changée au milieu d'un historique : tous ses
// moments jouent celle du départ, et aucun n'a à en garder une copie.
//
// Ce qui n'y est pas : les réglages du micro (ils sont à la machine : ni ligne,
// ni retour) et le nom (revenir en arrière garde celui d'aujourd'hui).

#ifndef MODELE_HISTORIQUE_H
#define MODELE_HISTORIQUE_H

#include "modele/son.h"

// Appelés par le modèle (son.c). Un son vient d'être chargé, tiré ou gardé :
// l'histoire repart de lui, « quoi » est sa première ligne (« Pad chaud
// loaded »). Un geste vient de finir en changeant quelque chose. Le son en cours
// vient d'être enregistré : c'est à lui que se comparent les changements.
void historique_depart(const son_t *s, const char *quoi);
void historique_geste(const geste_t *g);
void historique_enregistre(void);

// Les gestes entre le départ et le moment où l'on est : 0 au départ.
int historique_changements(void);
// Le son tel qu'il a été chargé.
const son_t *historique_son_depart(void);

// X tenu, X lâché (le socle les appelle, et montre le bandeau) : le moteur
// joue le son de départ, puis de nouveau le son en cours. Ce qui se règle
// pendant ce temps change le son en cours, et s'entend au lâcher.
void historique_ecouter_depart(bool tenu);
bool historique_ecoute_depart(void);
// Le son qu'on entend : le départ tant que X est tenu, sinon le son en cours.
const son_t *historique_entendu(void);

// Les lignes, de la plus récente à la plus ancienne : la première est « Now » (le
// son après le dernier geste), la dernière est le départ, un geste par ligne
// entre les deux.
#define HISTORIQUE_MAX 64
#define HISTORIQUE_TEXTE 48
int historique_nb_lignes(void);         // 2 au moins
// Le texte d'une ligne (« CUTOFF 552 > 780 Hz », « SPACE On »), et d'où il vient
// (« FILTER », « PUSH », « START » ; "" pour Now).
void historique_ligne(int ligne, char quoi[HISTORIQUE_TEXTE], const char **ou);
// Où mène une ligne : « Before cutoff », « The start », « Now ».
void historique_vers(int ligne, char texte[HISTORIQUE_TEXTE]);
int historique_ici(void);               // la ligne du moment où l'on est
// Revenir à une ligne : juste avant son geste. Faux : pas de telle ligne.
bool historique_revenir(int ligne);
// Change dès que les lignes ou la place changent : pour ne refaire les textes
// qu'alors.
uint32_t historique_version(void);

// Ce qu'on perdrait en chargeant un autre son : les réglages qui diffèrent du
// son tel qu'il a été chargé, ou enregistré depuis. (PLAY n'en est pas : ce qui
// joue pendant qu'on règle n'est pas le son.) « noms » reçoit ce qui a changé,
// « Cutoff, Stack, Space. », coupé à « large » caractères (« Cutoff, +4. »).
int historique_a_perdre(char *noms, int taille, int large);

#endif
