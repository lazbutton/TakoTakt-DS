// Ce que montre le kaléidoscope (kaleidoscope.c), en plus de l'`etat_t` : l'onde de la table à la place où l'on est, trente-trois valeurs d'un
// bout à l'autre de son cycle (la page la lit dans le sample : ui/lot_nuage.h).
#ifndef DESSINS_KALEIDOSCOPE_H
#define DESSINS_KALEIDOSCOPE_H
#include "dessins.h"
#define ONDE_POINTS 33
typedef struct { int16_t onde[ONDE_POINTS]; } onde_table_t;
#endif
