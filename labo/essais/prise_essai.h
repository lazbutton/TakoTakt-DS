// TakoTakt Lab, essais : une prise de bout en bout par le faux micro, d'ici que
// la page Record (L19) le fasse : ouvrir, prendre, traiter, garder, charger.

#ifndef PRISE_ESSAI_H
#define PRISE_ESSAI_H

#include "faux_micro.h"
#include "modele/prise_cuite.h"

// La prise que donne le faux micro, traitée (pas encore gardée) ; elle le reste
// jusqu'à la suivante.
const prise_t *essai_prendre(faux_son_t son, depart_t depart);
// KEEP : « Take 1 », sur un patch INIT. Faux : trop courte.
bool essai_garder(const prise_t *p);

#endif
