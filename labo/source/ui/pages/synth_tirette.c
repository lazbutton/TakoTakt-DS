// TakoTakt Lab : les tirettes (voir synth_tirette.h).

#include "ui/pages/synth_tirette.h"

#define HAUT_T 36           // le trait
#define BAS_T 80
#define COURSE (BAS_T - HAUT_T)     // la barre descend de COURSE rangées en tout

static int rangee(int valeur)       // le haut de la barre
{
    return BAS_T - 1 - (COURSE * valeur + 63) / 127;
}

void tirette_dessiner(int x, int valeur, bool tenue)
{
    int y = rangee(valeur);
    d_rect(x, HAUT_T, 1, COURSE, K_FILET);
    d_rect(x - 4, y, 9, 2, K_BLANC);
    if (tenue)
        d_pointilles(x - 9, y - 4, 19, 10, K_BLANC);
}

void tirette_cible(int id, int x, int l)
{
    k_cible(CIBLE_POIGNEE, id, x - l / 2, GRAPHE_Y, l, GRAPHE_H);
}

int tirette_valeur(int y)
{
    return borner(((BAS_T - 1 - y) * 127 + COURSE / 2) / COURSE, 0, 127);
}
