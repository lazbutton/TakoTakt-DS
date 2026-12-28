// Un trait fin et lissé, en entiers : points en 1/16 de pixel, une image de 256 × 192 à un octet par pixel (3 bits de teinte,
// 5 bits de clarté ; la palette fait le reste). Le plus clair l'emporte. Une seule division par segment.
#include <stdint.h>
#include <stdlib.h>
#include "trait.h"
uint8_t image[H][L] __attribute__((aligned(32)));
static uint8_t COS[65];     // 1 / √(1 + p²), en 1/128, pour une pente p de 0 à 1
static int racine(int n) { int r = 0; while ((r + 1) * (r + 1) <= n) r++; return r; }
void trait_init(void) { for (int i = 0; i <= 64; i++) COS[i] = (uint8_t)((128 * 64) / racine(4096 + i * i)); }

static inline void point(uint8_t *p, int v, int teinte) { if ((*p & 31) < v) *p = (uint8_t)(teinte | v); }

static void segment(int x0, int y0, int x1, int y1, int hw, int clair, int teinte)
{
    int dx = x1 - x0, dy = y1 - y0, couche = abs(dx) >= abs(dy);
    if (!couche) { int t = x0; x0 = y0; y0 = t; t = x1; x1 = y1; y1 = t; t = dx; dx = dy; dy = t; }
    if (dx < 0) { int t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; dx = -dx; dy = -dy; }
    int pente = dx ? (dy << 16) / dx : 0;                       // la seule division
    int c = COS[(abs(pente) + 512) >> 10], tot = couche ? L : H, larg = couche ? H : L;
    int a = (x0 - (hw >> 1) + 7) >> 4, b = (x1 + (hw >> 1) - 8) >> 4;
    if (a < 0) a = 0; if (b >= tot) b = tot - 1; if (b < a && ((x0 + x1) >> 5) < tot && x0 + x1 >= 0) a = b = (x0 + x1) >> 5;
    int y = (y0 << 12) + (int)(((int64_t)pente * (a * 16 + 8 - x0)) >> 4);     // en 1/65536 de pixel
    int portee = ((hw + 8) * 128 / c + 15) >> 4;                 // combien de pixels de part et d'autre
    int bord = hw + 8, pas = couche ? L : 1, avance = couche ? 1 : L;
    uint8_t *ligne = (uint8_t *)image + a * avance;
    for (int k = a; k <= b; k++, y += pente, ligne += avance)
    {
        int m = y >> 16, j0 = m - portee, j1 = m + portee; if (j0 < 0) j0 = 0; if (j1 >= larg) j1 = larg - 1;
        int e = (j0 * 16 + 8 - (y >> 12)) * c; uint8_t *p = ligne + j0 * pas;
        for (int j = j0; j <= j1; j++, e += 16 * c, p += pas)
        { int d = bord - ((e < 0 ? -e : e) >> 7); if (d > 0) point(p, d >= 16 ? clair : (clair * d) >> 4, teinte); }
    }
}
void rond(int x, int y, int hw, int clair, int teinte)
{
    int r = (hw + 8) >> 4; r += 1; int cx = x >> 4, cy = y >> 4;
    for (int j = cy - r; j <= cy + r; j++) for (int i = cx - r; i <= cx + r; i++)
    { if (i < 0 || j < 0 || i >= L || j >= H) continue; int u = abs(i * 16 + 8 - x), v = abs(j * 16 + 8 - y), g = u > v ? u : v, q = u > v ? v : u, d = hw + 8 - (g + (q * 3 >> 3)); if (d > 0) point(&image[j][i], d >= 16 ? clair : (clair * d) >> 4, teinte); }
}
void tracer(const int16_t *d, int teinte)
{
    for (int n; (n = *d++) != 0;)
    {
        int clair = *d++, hw = *d++; const int16_t *p = d; d += 2 * n;
        for (int i = 1; i < n; i++, p += 2) segment(p[0], p[1], p[2], p[3], hw, clair, teinte);
        rond(d[-2], d[-1], hw, clair, teinte); rond(d[-2 * n], d[-2 * n + 1], hw, clair, teinte);
    }
}
void poser(const uint8_t *g, int x, int y, int l, int h, int teinte)     // une lettre toute faite
{ for (int j = 0; j < h; j++) { uint8_t *p = &image[y + j][x]; for (int i = 0; i < l; i++) { int v = *g++; if (v) point(p + i, v, teinte); } } }
