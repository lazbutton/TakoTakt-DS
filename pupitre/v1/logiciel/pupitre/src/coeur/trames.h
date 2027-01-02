// Lire et écrire des nombres dans une trame, et leurs sommes de contrôle : ce que partagent pont.c et ligne.c.
#ifndef TRAMES_H
#define TRAMES_H
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

static const uint8_t RESEAU[3] = { 192, 168, 4 };

static inline int lire16(const uint8_t *b) { return b[0] << 8 | b[1]; }
static inline uint32_t lire32(const uint8_t *b) { return (uint32_t)b[0] << 24 | (uint32_t)b[1] << 16 | (uint32_t)b[2] << 8 | b[3]; }
static inline void mettre16(uint8_t *b, int v) { b[0] = (uint8_t)(v >> 8); b[1] = (uint8_t)v; }
static inline void mettre32(uint8_t *b, uint32_t v) { mettre16(b, (int)(v >> 16)); mettre16(b + 2, (int)(v & 0xFFFF)); }
static inline void adresse(uint8_t *b, int ip) { memcpy(b, RESEAU, 3); b[3] = (uint8_t)ip; }
static inline bool chez_nous(const uint8_t *ip) { return memcmp(ip, RESEAU, 3) == 0; }

static inline uint32_t somme(const uint8_t *b, int n, uint32_t s)
{
    for (int i = 0; i + 1 < n; i += 2)
        s += (uint32_t)lire16(b + i);
    if (n & 1)
        s += (uint32_t)b[n - 1] << 8;
    return s;
}
static inline int complement(uint32_t s)
{
    while (s >> 16)
        s = (s & 0xFFFF) + (s >> 16);
    return (int)(~s & 0xFFFF);
}

#endif
