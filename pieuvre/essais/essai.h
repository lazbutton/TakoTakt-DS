// Ce que partagent les essais des dessins : compter, vider les écrans, comparer une planche de reference/ à l'écran du haut.
#ifndef ESSAI_H
#define ESSAI_H
#include <stdio.h>
#include <string.h>
#include "../source/trait/trait.h"
#include "comparer.h"

static int echecs, controles;
static inline void verifier(bool ok, const char *quoi) { controles++; if (!ok) { echecs++; printf("ÉCHEC  %s\n", quoi); } }
static inline void effacer(void) { memset(ecran_image, 0, sizeof ecran_image); ecran_sale[0] = ecran_sale[1] = 0; }
static inline void juger(const char *nom, const char *fichier, int x, int y, int l, int h, double moyen) { controles++; if (!conforme(nom, &ecran_image[HAUT][0][0], 0, fichier, x, y, l, h, moyen)) echecs++; }
static inline void planche(const char *nom, double moyen) { char f[128]; snprintf(f, sizeof f, "reference/%s.png", nom); juger(nom, f, 0, 0, 256, 192, moyen); }
static uint32_t GRAINE = 1;
static inline int au(int a, int b) { GRAINE = GRAINE * 1664525u + 1013904223u; return a + (int)((GRAINE >> 8) % (uint32_t)(b - a + 1)); }
static inline int bilan(void) { printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0; }
#endif
