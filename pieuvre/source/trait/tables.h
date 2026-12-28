// Les tables du crayon, fabriquées par outils/tables.mjs (tables.c) : personne d'autre que calcul.c et trait.arm.c n'en a besoin.
#ifndef TABLES_H
#define TABLES_H
#include <stdint.h>
extern const int16_t TABLE_SINUS[258];
extern const uint8_t T_CLARTE[241], T_RACINE[256];
#define T_INVERSES 512
extern const uint32_t T_INVERSE[T_INVERSES];
extern const uint16_t T_COSINUS[65], T_SECANTE[65], T_DECROIT[34];

// Ce qui est dans la mémoire rapide du code, sur la DS : les petites boucles que tout écran traverse (les lettres, les colonnes d'un trait, un
// rond, un tampon). Elles y ont ce que le son n'y prend pas (rendu.itcm.arm.c, 31 392 octets sur 32 768), et il
// en reste 120. Si le son grandit, la ROM ne se lie plus (« region itcm overflowed ») : ôter ce mot à l'une d'elles, l'image ne change pas.
#ifdef ARM9
#define EN_MEMOIRE_RAPIDE __attribute__((section(".itcm.text")))
#else
#define EN_MEMOIRE_RAPIDE
#endif
#endif
