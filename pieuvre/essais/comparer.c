// Comparer un écran à son image de la maquette : voir comparer.h. Seul, un outil : ./comparer <a.png> <b.png> <planche.png> [x y l h]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <zlib.h>
#include "../source/trait/couleurs.h"
#include "comparer.h"

image_t image_neuve(int l, int h) { return (image_t){ l, h, calloc((size_t)(l * h), 3) }; }
static uint32_t gros(const uint8_t *p) { return (uint32_t)p[0] << 24 | (uint32_t)p[1] << 16 | (uint32_t)p[2] << 8 | p[3]; }

bool image_lire(image_t *I, const char *png)
{
    FILE *f = fopen(png, "rb"); if (!f) return false;
    fseek(f, 0, SEEK_END); long n = ftell(f); rewind(f); uint8_t *b = malloc((size_t)n), *z = malloc((size_t)n); size_t nz = 0;
    bool ok = fread(b, 1, (size_t)n, f) == (size_t)n; fclose(f); int l = 0, h = 0;
    for (long p = 8; ok && p + 12 <= n; )
    {
        uint32_t t = gros(b + p); if (p + 12 + (long)t > n) { ok = false; break; }
        if (!memcmp(b + p + 4, "IHDR", 4)) { l = (int)gros(b + p + 8); h = (int)gros(b + p + 12); ok = b[p + 16] == 8 && b[p + 17] == 2 && l > 0 && h > 0 && l < 8192 && h < 8192; }
        if (!memcmp(b + p + 4, "IDAT", 4)) { memcpy(z + nz, b + p + 8, t); nz += t; }
        p += 12 + (long)t;
    }
    if (ok)
    {
        uLongf nb = (uLongf)((l * 3 + 1) * h); uint8_t *q = malloc(nb); *I = image_neuve(l, h); ok = uncompress(q, &nb, z, nz) == Z_OK;
        for (int y = 0; ok && y < h; y++) { if (q[y * (l * 3 + 1)]) ok = false; memcpy(I->o + y * l * 3, q + y * (l * 3 + 1) + 1, (size_t)l * 3); }
        free(q);
    }
    free(b); free(z); return ok;
}
static void bloc(FILE *f, const char *s, const uint8_t *d, uint32_t n)
{
    uint8_t t[8] = { (uint8_t)(n >> 24), (uint8_t)(n >> 16), (uint8_t)(n >> 8), (uint8_t)n }; memcpy(t + 4, s, 4); uLong c = crc32(crc32(0, t + 4, 4), d, n);
    fwrite(t, 1, 8, f); fwrite(d, 1, n, f); uint8_t q[4] = { (uint8_t)(c >> 24), (uint8_t)(c >> 16), (uint8_t)(c >> 8), (uint8_t)c }; fwrite(q, 1, 4, f);
}
bool image_ecrire(const image_t *I, const char *png)
{
    FILE *f = fopen(png, "wb"); if (!f) return false;
    uLong nq = (uLong)((I->l * 3 + 1) * I->h); uint8_t *q = calloc(nq, 1); uLongf nz = compressBound(nq); uint8_t *z = malloc(nz);
    for (int y = 0; y < I->h; y++) memcpy(q + y * (I->l * 3 + 1) + 1, I->o + y * I->l * 3, (size_t)I->l * 3);
    compress(z, &nz, q, nq); fwrite("\x89PNG\r\n\x1a\n", 1, 8, f);
    uint8_t t[13] = { (uint8_t)(I->l >> 24), (uint8_t)(I->l >> 16), (uint8_t)(I->l >> 8), (uint8_t)I->l, (uint8_t)(I->h >> 24), (uint8_t)(I->h >> 16), (uint8_t)(I->h >> 8), (uint8_t)I->h, 8, 2 };
    bloc(f, "IHDR", t, 13); bloc(f, "IDAT", z, (uint32_t)nz); bloc(f, "IEND", t, 0); free(q); free(z); return !fclose(f);
}
image_t image_ecran(const uint8_t *octets, int accent)
{
    image_t I = image_neuve(256, 192);
    for (int i = 0; i < 256 * 192; i++) { unsigned c = couleur(octets[i], accent); for (int k = 0; k < 3; k++) I.o[i * 3 + k] = (uint8_t)(((c >> (5 * k) & 31) * 255 * 2 + 31) / 62); }
    return I;
}

static int canal(const image_t *I, int x, int y, int k) { return (I->o[(y * I->l + x) * 3 + k] * 31 + 127) / 255; }
// Combien ce pixel de `a` dépasse tout ce que `b` montre à cet endroit et juste autour.
static int inexplique(const image_t *a, const image_t *b, int x, int y)
{
    int pire = 0;
    for (int k = 0; k < 3; k++)
    {
        int v = canal(a, x, y, k), bas = 31, haut = 0;
        for (int j = y - 1; j <= y + 1; j++) for (int i = x - 1; i <= x + 1; i++) if (i >= 0 && j >= 0 && i < b->l && j < b->h) { int u = canal(b, i, j, k); if (u < bas) bas = u; if (u > haut) haut = u; }
        int d = v > haut ? v - haut : v < bas ? bas - v : 0; if (d > pire) pire = d;
    }
    return pire;
}
ecart_t comparer(const image_t *a, const image_t *b, int x0, int y0, int l, int h)
{
    ecart_t E = { 0 }; long somme = 0;
    for (int y = y0; y < y0 + h; y++) for (int x = x0; x < x0 + l; x++)
    {
        int d = 0, m = 0; for (int k = 0; k < 3; k++) { int u = canal(a, x, y, k), v = canal(b, x, y, k); if (abs(u - v) > d) d = abs(u - v); if (u > m) m = u; if (v > m) m = v; }
        if (!m) continue;
        E.allumes++; somme += d; if (d > ECART) E.differents++;
        if (d > ECART && (inexplique(a, b, x, y) > ECART || inexplique(b, a, x, y) > ECART)) E.faux++;
    }
    E.moyen = E.allumes ? (double)somme / E.allumes : 0; return E;
}

// Les deux images, puis leur différence : gris, ce qui est pareil ; rouge, ce qui manque ; vert, ce qui est en trop.
static bool planche(const image_t *a, const image_t *b, const char *png, int x0, int y0, int l, int h)
{
    enum { K = 3, M = 8 }; image_t P = image_neuve(3 * (l * K + M) + M, h * K + 2 * M); memset(P.o, 44, (size_t)(P.l * P.h * 3));
    for (int v = 0; v < 3; v++) for (int y = 0; y < h; y++) for (int x = 0; x < l; x++)
    {
        uint8_t c[3]; int i = ((y0 + y) * a->l + x0 + x) * 3; memcpy(c, (v ? a : b)->o + i, 3);
        if (v == 2) { int u = 0, w = 0; for (int k = 0; k < 3; k++) { if (a->o[i + k] > u) u = a->o[i + k]; if (b->o[i + k] > w) w = b->o[i + k]; } int p = (u < w ? u : w) / 3; c[0] = (uint8_t)(p + (w > u ? (w - u) * 2 / 3 : 0)); c[1] = (uint8_t)(p + (u > w ? (u - w) * 2 / 3 : 0)); c[2] = (uint8_t)p; }
        for (int j = 0; j < K; j++) for (int q = 0; q < K; q++) memcpy(P.o + ((M + y * K + j) * P.l + M + v * (l * K + M) + x * K + q) * 3, c, 3);
    }
    bool ok = image_ecrire(&P, png); free(P.o); return ok;
}
static bool juger(const char *nom, const image_t *a, const image_t *b, const char *png, int x, int y, int l, int h, double moyen)
{
    ecart_t E = comparer(a, b, x, y, l, h); double faux = E.allumes ? 100.0 * E.faux / E.allumes : 0; bool ok = faux <= SEUIL_FAUX && E.moyen <= moyen;
    printf("%s %-22s %6d allumés, écart moyen %.2f, %4.1f %% s'écartent, %d faux (%.2f %%)\n", ok ? "  ok  " : "ÉCHEC ", nom, E.allumes, E.moyen, E.allumes ? 100.0 * E.differents / E.allumes : 0, E.faux, faux);
    planche(a, b, png, x, y, l, h); return ok;
}
bool conforme(const char *nom, const uint8_t *octets, int accent, const char *maquette, int x, int y, int l, int h, double moyen)
{
    image_t a = image_ecran(octets, accent), b; char png[256]; snprintf(png, sizeof png, "captures/%s.png", nom);
    if (!image_lire(&b, maquette)) { printf("ÉCHEC  %s : %s ne se lit pas\n", nom, maquette); return false; }
    bool ok = juger(nom, &a, &b, png, x, y, l, h, moyen); free(a.o); free(b.o); return ok;
}

#ifdef COMPARER_SEUL
int main(int n, char **v)
{
    image_t a, b; if (n != 4 && n != 8) { fprintf(stderr, "usage : ./comparer <rom.png> <maquette.png> <planche.png> [x y l h]\n"); return 2; }
    if (!image_lire(&a, v[1]) || !image_lire(&b, v[2]) || a.l != b.l || a.h != b.h) { fprintf(stderr, "deux PNG de la même taille, écrits par la maquette ou par l'essai\n"); return 2; }
    int r[4] = { 0, 0, a.l, a.h }; for (int i = 0; n == 8 && i < 4; i++) r[i] = atoi(v[4 + i]);
    if (r[0] < 0 || r[1] < 0 || r[2] < 1 || r[3] < 1 || r[0] + r[2] > a.l || r[1] + r[3] > a.h) { fprintf(stderr, "ce rectangle sort de l'image\n"); return 2; }
    return juger(v[1], &a, &b, v[3], r[0], r[1], r[2], r[3], MOYEN_DESSIN) ? 0 : 1;
}
#endif
