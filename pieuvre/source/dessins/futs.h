// Ce que montrent les dessins de Son › batterie, samples et nuage (goutte, ciseaux), en plus de l'`etat_t`. La page le relève
// (ui/page_futs.h, ui/page_sample.h) et le passe dans `plus`.
#ifndef DESSINS_FUTS_H
#define DESSINS_FUTS_H
#include "dessins.h"

// La goutte : un fût. E->nom : son nom.
typedef struct
{
    uint8_t fut;                // 0 à 2 : ses coups sont dans M->coup
    bool joue;                  // faux : à l'arrêt, l'instant que montre la maquette
    int32_t etouffe;            // depuis quand un fût de son groupe l'a fait taire ; JAMAIS : il ne l'est pas
} fut_t;

// Les ciseaux : un son lu dans son ruban.
typedef struct
{
    const uint8_t *onde;        // ses crêtes, de 0 à `haut`
    uint8_t nb, haut;           // combien il y en a (56 au plus)
    bool entier;                // rien ne tombe : la note commence avant la première coupe (une boucle qu'on atteint par la tête)
    int16_t lecture;            // où en est la lecture dans le son entier, de 0 à LU ; -1 : il se tait
    const char *noms[4];        // les libellés de la rangée ; ses valeurs sont dans E->dits, telles que l'écran du bas les écrit
} ruban_t;
#define LU 1024

#endif
