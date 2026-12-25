// TakoTakt Lab : ce que la vue « table » et la page WAVE partagent (fiche T16).

#ifndef VUES_TABLE_H
#define VUES_TABLE_H

#include "modele/cuire_wave.h"

// La place à montrer : celle qui joue, sinon celle d'où part SCAN (0 à 65 535).
int table_place(void);
// La hauteur de la prise, telle que ROOT la dit : « A2 · 220 HZ ».
void table_note(char texte[24]);

#endif
