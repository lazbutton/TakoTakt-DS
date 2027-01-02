// Les neuf réglages du son que la DS comprend déjà (controle, source/coeur/sequenceur.c), tenus par les molettes : la DS attend des valeurs
// de 0 à 127, les molettes n'envoient que des crans. Elle les applique au bras montré à son écran.
//
// Elle ne dit pas encore ses valeurs à elle. Ce qu'on en suppose est donc « pas su », écrit en gris, jusqu'au premier cran entendu :
//   - une valeur part de celle qu'on avait laissée la fois d'avant ; la toute première fois, du milieu des instruments de la DS ;
//   - une molette tenue enfoncée tourne sans rien envoyer : on y met le nombre que montre la DS, puis on la lâche.
//
// Rien ne se perd : une valeur est redite deux fois dans le dixième de seconde, puis jusqu'à ce que la DS en accuse réception.
#ifndef SON_H
#define SON_H
#include <stdbool.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

enum { S_COUPURE, S_RESO, S_VIBRATO, S_VOLUME, S_PAN, S_ATTAQUE, S_DECLIN, S_RELACHE, S_ECHO, NB_SONS };
typedef struct { uint8_t cc, depart; const char *nom; } son_info_t;
extern const son_info_t SONS[NB_SONS];

#define SON_ECART 5                 // ms entre deux valeurs neuves, quand on tourne vite ; le premier cran, lui, n'attend rien
typedef struct
{
    uint8_t v[NB_SONS];
    // Un bit par réglage. su : envoyé à la DS depuis qu'elle est là ; a_dire : pas encore sûr d'être arrivé ; frais : changé depuis le
    // dernier paquet ; redit : un paquet d'après le porte aussi, et c'est celui-là que la DS doit avoir reçu (un vieux paquet attardé a
    // pu passer derrière le premier).
    uint16_t su, a_dire, frais, redit;
    uint16_t depuis[NB_SONS];       // ce paquet
    uint32_t dit_ms, neuf_ms, cran_ms[NB_SONS];     // le dernier paquet ; le dernier qui portait du neuf
    int8_t sens[NB_SONS];
    uint8_t redites;
    bool a_garder;
} son_t;

void son_init(son_t *s);
void son_arrive(son_t *s);          // la DS vient d'arriver : on ne sait plus rien, et on ne lui dit rien
/** Un cran ; `tenue` : la molette est enfoncée, rien ne part. */
void son_tourner(son_t *s, int lequel, int crans, bool tenue, uint32_t ms);
/** Les messages à envoyer maintenant, trois octets chacun, dans le paquet numéro `seq` ; rend combien. */
int son_a_dire(son_t *s, uint16_t seq, uint32_t ms, uint8_t m[3 * NB_SONS]);
void son_recu(son_t *s, uint16_t seq);  // la DS a reçu ce paquet
/** La valeur, telle que la DS l'écrit ; *unite : K (des milliers) ou S (des secondes), à écrire en petit ; 0 : aucune. */
void son_texte(int lequel, int v, char t[8], char *unite);
/** La durée d'une enveloppe, en ms. */
double son_duree(int v);

#ifdef __cplusplus
}
#endif
#endif
