// TakoTakt DS sur la 3DS : entre console.c, son.c et le réseau (celui de
// l'iPhone, ios/TakoTaktDS/reseau_iphone.c, qui attend un console.h).

#ifndef CONSOLE_H
#define CONSOLE_H

#include <stdbool.h>
#include <stdint.h>

#include "materiel.h"

// L'heure des trames quand la console suit un chef (son.c).
uint64_t audio_tops_trame_suivi(uint32_t trame);
bool audio_trame_tops_suivi(uint64_t tops, uint32_t *trame);

bool son_present(void);         // faux : le DSP n'a pas démarré
void son_reprise(void);         // l'app revient du menu HOME : l'heure du son est à refaire

#endif
