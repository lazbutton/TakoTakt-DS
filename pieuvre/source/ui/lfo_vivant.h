// Où en est vraiment un LFO : ce que le synthé en sait, lu sans rien y toucher. À part de l'interface : synthe_interne.h a des noms
// qu'elle a aussi.
#ifndef LFO_VIVANT_H
#define LFO_VIVANT_H
#include "../dessins/env.h"

void lfo_vivant(int piste, int n, onde_lfo_t *O);       // n : 0 ou 1. Écrit sa phase, son entrée en fondu et ses tirages (O->forme lue)

#endif
