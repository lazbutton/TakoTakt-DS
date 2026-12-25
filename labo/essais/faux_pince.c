// Le faux pincement (voir faux_pince.h) : ce que l'essai pose, le socle le lit.

#include "ds/coque.h"
#include "faux_pince.h"

static bool tenu;
static int px, py, pe = 256;

void faux_pince(bool t, int x, int y, int echelle)
{
    tenu = t;
    px = x;
    py = y;
    pe = echelle;
}

bool pince_lire(int *x, int *y, int *echelle)
{
    if (!tenu)
        return false;
    *x = px;
    *y = py;
    *echelle = pe;
    return true;
}
