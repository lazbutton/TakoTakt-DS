// Ce que montrent les cinq dessins de la page Pas (tulipes, oiseaux, grenouille, vague, escargot), en plus de l'`etat_t` : le motif
// de la piste et l'endroit où elle en est. La page le relève dans le projet et le séquenceur (ui/page_pas.h) et le passe dans `plus`.
//
// `place` : où en est la piste depuis le début de son motif, en 1/256 de pas ; -1 à l'arrêt, où chaque dessin reprend l'instant que
// montre la maquette. Un pas ne réagit que s'il s'entend : une piste coupée se tait, un pas que sa chance a fait taire aussi.
#ifndef DESSINS_PAS_H
#define DESSINS_PAS_H
#include "dessins.h"

// Un coup : son pas (depuis le début de la page pour les tulipes et les oiseaux, du motif pour l'escargot), sa note, sa force (0 à
// 127), sa durée en pas, sa chance.
typedef struct { uint8_t p, n, f, l, c; } coup_pas_t;

// Le motif d'une piste. `coups` : ceux de la page qu'on voit, dans l'ordre (l'escargot : tous).
typedef struct
{
    int32_t place;
    uint8_t longueur;           // le motif, en pas
    uint8_t mesure, mesures;    // la page qu'on voit (1 à 4), et combien il y en a
    bool muet;                  // la piste ne s'entend pas
    uint16_t gamme;             // les notes de la gamme du morceau : un bit chacune, C d'abord
    uint8_t nb;
    const coup_pas_t *coups;
} motif_pas_t;

// La batterie : les trois fûts sur la page qu'on voit.
typedef struct
{
    int32_t place;
    uint8_t longueur, mesure, mesures;
    uint8_t muets;              // les fûts qu'on n'entend pas, un bit chacun
    const char *nom;            // celui qu'on a choisi
    uint8_t force[3][16];       // 0 : pas de coup
    uint8_t frappes[3][16];
} eau_pas_t;

// L'arpège : la grenouille, ses nénuphars (de la note la plus grave à la plus aiguë) et ses sauts.
typedef struct
{
    uint8_t notes, nb;          // les notes de l'accord ; tous les nénuphars (les mêmes, sur toutes ses octaves)
    int8_t suite[4];            // où elle est, puis ses trois prochains sauts ; -1 : on ne le sait pas
    int32_t depuis, dans;       // depuis quand elle est là ; dans combien de temps elle se pose sur le suivant (JAMAIS : elle reste)
} sauts_pas_t;

// Le nénuphar du k-ième saut, dans l'ordre choisi (ceux du séquenceur : 0 vers le haut, 1 vers le bas, 2 aller et retour, 3 au hasard).
int arpege_rang(int ordre, int nb, int k);

// L'âge d'un pas (compté depuis le début du motif) : depuis quand la lecture y est passée.
static inline int32_t age_pas(int32_t place, int longueur, int p) { int32_t a = (place - PAS(p)) % PAS(longueur); return a < 0 ? a + PAS(longueur) : a; }
// S'est-il fait entendre ? Une chance sous 100 : on ne le sait que par la note que le synthé a jouée à ce moment-là.
static inline bool pas_entendu(const motif_pas_t *Q, const etat_t *E, const musique_t *M, int chance, int32_t age)
{
    return !Q->muet && (chance >= 100 || Q->place < 0 || E->piste < 0 || E->piste > 3 || absolu(M->note[E->piste].age - age) < PAS(0.8));
}

// La mesure et le pas (« 2.8 »), et un point par mesure à côté, blanc pour celle qui joue : les tulipes et les oiseaux.
void mesure_et_pas(const vue_t *V, const etat_t *E, const motif_pas_t *Q, int32_t place, int y);

#endif
