// TakoTakt Lab : la carte, sur la DS (fiche L18). Il n'y a ici que la monter :
// le reste (les sons, les projets) est dans modele/carte_sons.c, que le Mac des
// essais compile aussi (ds/carte.h).

#include <fat.h>

#include "ds/carte.h"

const char *carte_monter(void)
{
    return fatInitDefault() ? fatGetDefaultDrive() : NULL;
}
