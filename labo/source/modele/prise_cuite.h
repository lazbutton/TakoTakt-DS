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

// La plus longue prise gardée : huit secondes, comme END et la recette. (Une
// prise à START Sound peut en avoir un quart de plus : on perd son début, qui
// est du silence.)
#define GARDEE_MAX (PRISE_SECONDES * PRISE_FREQ)
// La plus courte : deux centièmes de seconde.
#define GARDEE_MIN (2 * PRISE_FREQ / 100)

// KEEP. Copie la prise ici, et écrit dans s, que l'appelant a préparé
// (son_init, son_nommer…), la source et les réglages de REC proposés : le
// silence coupé, la note, et, si la prise en a une, la boucle. Reste à
// l'appelant à charger s (son_charger) : la prise d'avant s'entend jusque-là.
// Faux, et rien n'a changé : la prise est trop courte.
bool prise_garder(const prise_t *p, son_t *s);

// Une prise relue de la carte : la lire à prise_place() (GARDEE_MAX trames),
// puis prise_posee(ses trames) et charger le son. La prise d'avant est perdue
// dès la première trame écrite : vérifier le fichier d'abord (fson_verifier).
int16_t *prise_place(void);
void prise_posee(uint32_t nb);

// Appelée quand les échantillons de la prise gardée viennent de changer (KEEP,
// une prise relue), avant que le son qui la joue soit chargé : l'écran du haut
// les montre d'ailleurs que de la page REC. NULL : personne.
extern void (*prise_changee)(void);

// La prise gardée, telle quelle, à PRISE_FREQ ; NULL et 0 : aucune.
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
