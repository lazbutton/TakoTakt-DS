// Ce que la page Projet dit de la carte au dessin des disques (disques.c). v[0] : le rang de celui qu'on montre ; nom : son nom.
#ifndef DISQUES_H
#define DISQUES_H
#include "dessins.h"

typedef struct
{
    int nb;                 // les disques de l'étagère
    int ouvert;             // le rang du morceau ouvert ; -1 : il n'est pas sur la carte
    int tempo;              // son tempo (pour celui-là seulement : la liste ne lit que les noms)
    const char *ton;        // sa tonalité, « B MAJ »
} disques_t;

#endif
