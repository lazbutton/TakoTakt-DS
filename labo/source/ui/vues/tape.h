// TakoTakt Lab : la vue « tape » de l'écran du haut, ce que lui disent les pages
// TAPE (fiche T21).

#ifndef VUES_TAPE_H
#define VUES_TAPE_H

#include <stdbool.h>

// Son titre ; à droite, la durée de la prise, avec sa cadence si « cadence ».
void vue_tape_dire(const char *titre, bool cadence);

#endif
