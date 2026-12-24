// TakoTakt Lab : une transformée de Fourier courte, en entiers, pour la vue
// « spectre » (fiche L13). 1 024 points réels, en trois temps qui peuvent
// tomber dans trois images : charger, transformer, lire les niveaux.

#ifndef VUES_FOURIER_H
#define VUES_FOURIER_H

#include <stdint.h>

#define FOURIER_POINTS 1024

// La fenêtre, une fois (18 000 cycles), quand la vue arrive.
void fourier_preparer(void);
// 1 024 échantillons d'un anneau (masque), à partir de « debut », sous une
// fenêtre de Blackman-Harris : un sinus n'y fait qu'une raie, tout le reste
// 92 dB plus bas.
void fourier_charger(int32_t t[FOURIER_POINTS], const int16_t *x, uint32_t debut, uint32_t masque);
void fourier(int32_t t[FOURIER_POINTS]);
// La puissance des raies de..a (0 à 512), en 256es de log2 : 3 dB pour 256.
void fourier_niveaux(const int32_t t[FOURIER_POINTS], uint16_t *niveaux, int de, int a);

#endif
