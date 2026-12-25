// TakoTakt Lab : l'historique, le son de départ, la comparaison (fiche L15).
//
// Chaque geste qui change le son fait une ligne ; toucher une ligne remet le
// son tel qu'il était avant ce geste, à l'octet. Les 64 derniers gestes sont là,
// et le départ, toujours. Un geste fait après un retour coupe la suite.
//
// L'historique est celui d'un son : il repart quand un autre est chargé, tiré ou
// gardé (planche Sound-Unsaved : « HISTORY starts again with the new sound »).
// Seuls les outils de la prise (historique_outil_…, plus bas) la changent au
// milieu d'un historique : ils en gardent une copie de côté.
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
// X tenu sur un son dont un outil a récrit la prise : la prise gardée est celle du
// départ, pas celle du son en cours. Rien ne se découpe, ne se range ni ne se choisit
// d'après elle ; et sous X, quelle que soit la prise, rien ne se rend ni ne
// s'enregistre (ce qui est cuit est le départ).
bool historique_prise_ailleurs(void);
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
// Le son qui arrive au moteur est un retour, pas un son chargé (pour cuire_<type>).
bool historique_revient(void);
// Change dès que les lignes ou la place changent : pour ne refaire les textes
// qu'alors.
uint32_t historique_version(void);

// Les outils de la prise (ui/pages/synth_rec_outils.c) la récrivent : chacun
// fait sa ligne, sous TOOLS, et chaque moment sait quelle prise il joue. Y
// revenir (et X tenu, pour celle du départ) la remet avec son tempo, par
// prise_remplacer. Les HISTORIQUE_PRISES derniers outils se défont, et le
// départ reste toujours ; au-delà, les lignes les plus vieilles s'en vont. Une
// prise pèse jusqu'à 3,9 Mo (60 s à 32 kHz) : 39 Mo de copies au pire, pour une
// boucle de quelques secondes deux ou trois.
#define HISTORIQUE_PRISES 8
// Avant de récrire la prise : elle est mise de côté. Faux : plus de mémoire, ou
// X tenu ; l'outil ne récrit rien.
bool historique_outil_debut(void);
// La prise récrite, ses réglages et son tempo posés (son_remettre : sans ligne) :
// la ligne de l'outil, « STRETCH 150 % ».
void historique_outil_fin(const char *quoi);

// Ce qu'on perdrait en chargeant un autre son : les réglages qui diffèrent du
// son tel qu'il a été chargé, ou enregistré depuis (et la prise, récrite). (PLAY n'en est pas : ce qui
// joue pendant qu'on règle n'est pas le son.) « noms » reçoit ce qui a changé,
// « Cutoff, Stack, Space. », coupé à « large » caractères (« Cutoff, +4. »).
int historique_a_perdre(char *noms, int taille, int large);

#endif
