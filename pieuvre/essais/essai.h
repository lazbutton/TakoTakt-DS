// Ce que partagent les essais des dessins : compter, vider les écrans, comparer une planche de reference/ à l'écran du haut.
#ifndef ESSAI_H
#define ESSAI_H
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../source/trait/trait.h"
#include "comparer.h"

static int echecs, controles;
static inline void verifier(bool ok, const char *quoi) { controles++; if (!ok) { echecs++; printf("ÉCHEC  %s\n", quoi); } }
// EMPREINTES=<fichier> ./planche_… : une ligne par image dessinée, son empreinte. Deux versions du code qui écrivent le même fichier dessinent
// exactement les mêmes images ; `EMPREINTES=… IMAGE=12` écrit la douzième en entier dans <fichier>.brut.
static inline void empreinte(void)
{
    static FILE *f; static int n = -1, voulue = -1;
    if (n < 0) { n = 0; const char *v = getenv("EMPREINTES"), *i = getenv("IMAGE"); if (i) voulue = atoi(i); if (v) f = fopen(v, "w"); }
    if (!f) return;
    uint64_t h = 1469598103934665603u; const uint8_t *p = &ecran_image[0][0][0];
    for (size_t i = 0; i < sizeof ecran_image; i++) h = (h ^ p[i]) * 1099511628211u;
    if (n == voulue) { char nom[256]; snprintf(nom, sizeof nom, "%s.brut", getenv("EMPREINTES")); FILE *b = fopen(nom, "wb"); if (b) { fwrite(p, 1, sizeof ecran_image, b); fclose(b); } }
    fprintf(f, "%d %016llx\n", n++, (unsigned long long)h);
}
static inline void effacer(void) { empreinte(); memset(ecran_image, 0, sizeof ecran_image); ecran_sale[0] = ecran_sale[1] = ecran_large[0] = ecran_large[1] = 0; }
static inline void juger(const char *nom, const char *fichier, int x, int y, int l, int h, double moyen) { controles++; if (!conforme(nom, &ecran_image[HAUT][0][0], 0, fichier, x, y, l, h, moyen)) echecs++; }
static inline void planche(const char *nom, double moyen) { char f[128]; snprintf(f, sizeof f, "reference/%s.png", nom); juger(nom, f, 0, 0, 256, 192, moyen); }
static uint32_t GRAINE = 1;
static inline int au(int a, int b) { GRAINE = GRAINE * 1664525u + 1013904223u; return a + (int)((GRAINE >> 8) % (uint32_t)(b - a + 1)); }
static inline int bilan(void) { printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0; }
#endif
