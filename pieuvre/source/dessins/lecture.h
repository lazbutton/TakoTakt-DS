// Ce que les pages Lecture et Pistes disent à leurs dessins (metronome, coucou, ricochets, chef), en plus de l'`etat_t`, dans `plus`.
// À l'arrêt, chacun reprend l'instant de repos que montre la maquette : `joue` le dit.
#ifndef DESSINS_LECTURE_H
#define DESSINS_LECTURE_H
#include "dessins.h"

typedef struct
{
    bool joue;
    bool recue;                 // coucou : une horloge arrive vraiment
    uint16_t tempo;             // ricochets
    uint8_t muets;              // chef : les pistes qu'on n'entend pas, un bit chacune
} lecture_t;

// Une courbe qui passe par les n points de A, `morceaux` par courbe : le même nombre de points à chaque fois (elle tient dans la
// feuille de brouillon, quand `souple` en prend à sa guise). Elle rend morceaux × (n - 1) + 1 points.
int lisser(pt_t *P, const pt_t *A, int n, int morceaux);       // (dans noeud.c : une seule fois pour la cheffe et le nœud)

#endif
