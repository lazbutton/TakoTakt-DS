// Les moments cuits par outils/cuire.mjs (le format y est dit) : seul moments.c les lit.
#ifndef FILMS_H
#define FILMS_H
#include <stdint.h>
enum { TRAIT, GROS, GRAIN, CARRE, CACHE, FENETRE };
typedef struct { uint16_t forme; int16_t x, y; uint8_t gris, sorte; } geste_t;     // x, y : le premier point de la forme, en 1/16 de point
typedef struct
{
    const uint8_t *formes;
    const geste_t *gestes;
    const uint16_t *suites;     // le premier geste (dix bits), combien de plus à sa suite (six bits)
    const uint16_t *images;     // où commence chaque image dans les suites ; une case de plus
    const int16_t *plus;        // des nombres de chaque image, pour ce qui s'écrit par-dessus ; 0 : aucun
    uint8_t nb, dure, boucle;   // les images, une par pas ; ce que dure le moment, en pas ; au bout de combien il se répète (0 : il reste sur la dernière)
    uint8_t nb_plus;
    int16_t de;                 // le temps de la première image, en 1/256 de pas
} film_t;
extern const film_t FILMS[];
#endif
