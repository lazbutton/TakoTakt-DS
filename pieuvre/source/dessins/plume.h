// La plume (plume.c) : ses lettres servent aussi aux touches et au nom qu'on tape (ui/page_clavier.h).
#ifndef PLUME_H
#define PLUME_H
#include <stdint.h>
#include "dessins.h"

// Un caractère (son numéro Unicode), son milieu en (x, y le haut des capitales), en points de la vue : les minuscules et les accents
// au trait, le reste en lettres fines.
void signe_clavier(const vue_t *V, int x, int y, uint32_t u, int gris);

#endif
