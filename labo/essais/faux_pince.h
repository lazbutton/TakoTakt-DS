// Le faux pincement des essais : labo/source/ds/coque.h sans la coque.

#ifndef FAUX_PINCE_H
#define FAUX_PINCE_H

#include <stdbool.h>

// Deux doigts posés (tenu), leur milieu, leur écart sur 256 ; ou levés. Ce que
// pince_lire rendra aux images suivantes, jusqu'au prochain appel.
void faux_pince(bool tenu, int x, int y, int echelle);

// Un casque branché, ou non (au départ : non). Ce que casque_lire rendra.
void faux_casque(bool branche);

#endif
