// Les tables du crayon, fabriquées par outils/tables.mjs (tables.c) : personne d'autre que calcul.c et trait.arm.c n'en a besoin.
#ifndef TABLES_H
#define TABLES_H
#include <stdint.h>
extern const int16_t TABLE_SINUS[258];
extern const uint8_t T_CLARTE[241], T_RACINE[256];
#define T_INVERSES 512
extern const uint32_t T_INVERSE[T_INVERSES];
extern const uint16_t T_COSINUS[65], T_SECANTE[65], T_DECROIT[34];
#endif
