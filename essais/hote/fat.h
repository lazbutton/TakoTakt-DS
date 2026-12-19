// TakoTakt DS, banc d'essai : la carte de libnds, sur un dossier du Mac
// (essais/carte.c).

#ifndef FAUX_FAT_H
#define FAUX_FAT_H

#include <stdbool.h>

bool fatInitDefault(void);
const char *fatGetDefaultDrive(void);

#endif
