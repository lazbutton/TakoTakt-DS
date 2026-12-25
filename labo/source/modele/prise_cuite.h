// TakoTakt Lab : la prise gardée, et le sample qu'on en cuit (fiche L20).
//
// Une prise gardée (KEEP) vit ici, telle que le micro l'a donnée : c'est elle
// que le fichier .son garde (« PRIS »), et rien ne l'abîme. Les réglages de REC
// (START, END, ROOT, FINE, REVERSE, LOOP, LOOP AT, XFADE) disent quoi en
// jouer ; ils se cuisent en un sample que lit le cœur : une tête puis une
// boucle, vers l'avant.
//
// La cuisson ne dépend que de la prise et de ces réglages : les mêmes redonnent
// les mêmes échantillons, à l'octet. Un son rouvert joue donc le sien.
//
// Ce que veulent dire les réglages :
//  - les places (START, END, LOOP AT) sont celles de la prise, au centième de
//    seconde, telle qu'elle est dessinée, REVERSE ou non ;
//  - à l'endroit, on lit de START à END, puis de LOOP AT à END ;
//  - à l'envers, de END à START, puis de LOOP AT à START : « la fin » que
//    XFADE fond dans LOOP AT est alors du côté de START ;
//  - LOOP Ping : de LOOP AT au bout, et retour. Il n'y a pas de couture à
//    fondre : XFADE n'y fait rien ;
//  - LOOP AT se cale tout seul à 10 ms près, là où la boucle se referme en
//    phase : un centième de seconde est plus long qu'une période.

#ifndef PRISE_CUITE_H
#define PRISE_CUITE_H

#include "coeur/sample.h"
#include "labo.h"
#include "modele/prise.h"

// La prise gardée est toujours à prise_freq(), sur chaque machine : qui la lit
// n'a pas à se demander d'où elle vient. Un fichier fait à l'autre fréquence
// change de fréquence en entrant (prise_a_lire, prise_lue).
//
// Sa mémoire : sur la DS, deux tampons fixes à la plus longue prise. Sur une
// machine forte, réservée à la taille de chaque prise et rendue quand une autre
// la remplace : 2 octets par trame pour elle, 4 pour la copie que lit le synthé
// (et le retour de LOOP Ping). 60 s : 3,9 Mo et 7,9 Mo.

// La plus longue prise gardée, en trames : prise_secondes_max(), comme END et la
// recette. (Une prise à START Sound peut avoir un quart de seconde de plus : on
// perd son début, qui est du silence. prise_trames_max(), lui, le compte.)
uint32_t prise_gardee_max(void);
// La plus courte : deux centièmes de seconde.
uint32_t prise_gardee_min(void);
// Celles de la DS, et la taille de ses tampons.
#define GARDEE_MAX (PRISE_SECONDES * PRISE_FREQ)
#define GARDEE_MIN (2 * PRISE_FREQ / 100)

// KEEP. Copie la prise ici, et écrit dans s, que l'appelant a préparé
// (son_init, son_nommer…), la source et les réglages de REC proposés : le
// silence coupé, la note, et, si la prise en a une, la boucle. Reste à
// l'appelant à charger s (son_charger) : la prise d'avant s'entend jusque-là.
// Faux, et rien n'a changé : la prise est trop courte, ou la mémoire manque.
//
// Seuls les réglages de REC (R_REC_START à R_REC_XFADE) sont écrits. Le nuage
// (R_CLOUD_…) et les tranches (R_SLICE_…, R_TAKES_…) restent ceux de s, donc à
// l'appelant : KEEP prépare un son neuf (son_init), où ils sont à leur départ.
// Une prise neuve n'a pas de tempo (prise_tempo).
bool prise_garder(const prise_t *p, son_t *s);

// Une prise neuve faite ailleurs qu'au micro, à prise_freq() (un fichier
// importé) : où l'écrire, pour nb trames ; puis prise_posee(nb) et charger un
// son dont la source est la prise et prise_trames vaut nb. NULL, et rien n'a
// changé : plus longue que prise_gardee_max(), ou la mémoire manque. Sur la DS,
// c'est la place de la prise gardée : celle d'avant est perdue dès la première
// trame. Ailleurs, elle reste jusqu'à prise_posee.
int16_t *prise_neuve(uint32_t nb);
void prise_posee(uint32_t nb);
// Les échantillons gardés, à retoucher sur place (puis prise_posee, la même
// longueur) ; sur la DS, GARDEE_MAX trames.
int16_t *prise_place(void);

// Une prise relue de la carte, à sa fréquence à elle (16 364 ou 32 728 Hz) : où
// lire ses trames, puis prise_lue(les mêmes) la met à prise_freq() et la pose.
// prise_lue(0, 0) : la lecture a échoué, il n'y a plus de prise. La prise
// d'avant est perdue (sur la DS, dès la première trame lue) : vérifier le
// fichier d'abord (fson_verifier). À 32 kHz sur la DS, elle perd ce qui est
// au-dessus de 7 kHz.
uint32_t prise_trames_ici(uint32_t trames, uint32_t frequence);    // ce qu'elle fera à prise_freq()
int16_t *prise_a_lire(uint32_t trames, uint32_t frequence);        // NULL : comme prise_neuve
void prise_lue(uint32_t trames, uint32_t frequence);
// La même pour l'écrire : ses échantillons, leur nombre et leur fréquence.
// Une prise venue d'un fichier à 16 kHz, que rien n'a retouchée, en ressort à
// l'octet, à 16 kHz : une DS la rouvre. Vaut jusqu'à la prise suivante.
const int16_t *prise_a_ecrire(uint32_t *trames, uint32_t *frequence);

// Un outil a récrit la prise gardée du son en cours (TOOLS : étirer, transposer,
// caler, nettoyer) : elle devient ces nb trames, à prise_freq(), recopiées. Leur
// nombre peut changer ; START, END et LOOP AT restent où ils sont, ramenés dans
// la nouvelle longueur s'il le faut ; ROOT, FINE, le nuage et le tempo ne bougent
// pas (à l'outil de les reposer). prise_version avance, le son se recuit, il est
// « EDITED ». Faux, et rien n'a changé : le son en cours ne joue pas la prise
// gardée, moins de prise_gardee_min() ou plus de prise_gardee_max() trames, ou
// la mémoire manque.
//
// L'historique n'en sait rien : le geste d'avant y porte l'ancienne longueur. À
// l'outil d'y noter la prise d'avant.
bool prise_remplacer(const int16_t *pcm, uint32_t nb);

// Le tempo de la prise gardée, si c'est une boucle : en millièmes de battement
// par minute, et les temps (les noires) qu'elle dure. Écrit avec elle dans le
// fichier (« TEMP »), relu à l'ouverture ; une prise neuve l'oublie,
// prise_remplacer le garde. 0 : aucun ; hors de ce que le fichier sait dire
// (FSON_TEMPO_MIN à FSON_TEMPO_MAX, 1 à FSON_TEMPS_MAX temps) : aucun non plus.
void prise_tempo_poser(uint32_t milli_bpm, uint16_t temps);
bool prise_tempo(uint32_t *milli_bpm, uint16_t *temps);    // faux, et des zéros : aucun

// Appelée quand les échantillons de la prise gardée viennent de changer (KEEP,
// une prise relue), avant que le son qui la joue soit chargé : l'écran du haut
// les montre d'ailleurs que de la page REC. NULL : personne.
extern void (*prise_changee)(void);

// La prise gardée, telle quelle, à prise_freq() ; NULL et 0 : aucune. Elle
// change de place d'une prise à l'autre : ne pas garder l'adresse.
const int16_t *prise_gardee(uint32_t *nb);
// Elle est bien celle de ce son.
bool prise_de(const son_t *s);
// Change dès que ses échantillons changent : un rendu fait de la prise d'avant ne
// vaut plus (rendu_de), même si l'autre a la même longueur.
uint32_t prise_version(void);
// Son onde : la crête (0 à 255) de chacune de ses PRISE_TRAITS parts, un trait
// tous les deux pixels. Tout à zéro sans prise.
#define PRISE_TRAITS CAPTURE_BARRES
const uint8_t *prise_traits(void);

// Le sample cuit, celui qui joue (et celui qu'enregistre une prise que rien ne
// pousse, avec le patch entier) ; NULL : la source n'est pas une prise. Ses
// échantillons sont ici : ils changent à la prochaine cuisson.
const sample_t *prise_cuite(void);

// Où en est la dernière note jouée, en trames de la prise gardée ; −1 : rien ne
// joue. (Le trait blanc de la planche Synth-Rec, sur l'écran du haut.)
int prise_tete(void);

#endif
