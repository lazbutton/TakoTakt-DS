// De quoi calculer un dessin sans virgule flottante : voir calcul.h.
#include "calcul.h"
#include "tables.h"

static inline __attribute__((always_inline)) int sinus_ici(int angle)
{
    unsigned t = (unsigned)angle & 0xffff, q = t & 0x3fff;
    if (t & 0x4000) q = 0x4000 - q;
    int i = (int)(q >> 6), a = TABLE_SINUS[i], v = a + (((TABLE_SINUS[i + 1] - a) * (int)(q & 63) + 32) >> 6);
    return t & 0x8000 ? -v : v;
}
int sinus(int angle) { return sinus_ici(angle); }

// D × i / n pour i = 0, 1, 2… : la division une fois, puis des additions. Le même nombre, arrondi vers zéro comme elle.
typedef struct { int q, r, n, reste, v, sens; } parts_t;
static inline parts_t parts(int D, int n) { const int d = absolu(D); return (parts_t){ d / n, d % n, n, 0, 0, D < 0 ? -1 : 1 }; }
static inline int part_suivante(parts_t *P) { const int v = P->v * P->sens; P->v += P->q; P->reste += P->r; if (P->reste >= P->n) { P->reste -= P->n; P->v++; } return v; }

uint32_t racine(uint32_t n)
{
    uint32_t r = 0;
    for (uint32_t b = 1u << 30; b; b >>= 2)
        if (n >= r + b) { n -= r + b; r = (r >> 1) + b; }
        else r >>= 1;
    return r;
}

int longueur(int x, int y) { return (int)racine((uint32_t)(x * x) + (uint32_t)(y * y)); }

int decroit(int x)
{
    if (x <= 0) return 256;
    unsigned v = ((unsigned)x * 47274u) >> 15, e = v >> 8, i = (v & 255) >> 3, k = v & 7;      // x / ln 2, en 1/256
    if (e >= 9) return 0;
    unsigned a = T_DECROIT[i], b = T_DECROIT[i + 1];
    return (int)((((a * (8 - k) + b * k) >> (3 + e)) + 128) >> 8);
}

pt_t sur(int cx, int cy, int r, int angle) { return pt(cx + ((r * sinus(angle) + 8192) >> 14), cy - ((r * cosinus(angle) + 8192) >> 14)); }

int arc(pt_t *P, int cx, int cy, int rx, int ry, int de, int a, int rot)
{
    int r = maxi(absolu(rx), absolu(ry)), tours = absolu(a - de);
    // le pas : la flèche d'un morceau reste sous un dixième de pixel ; n = tours × 2π × racine(r en pixels / 0,8), et 1,94 pixel par point
    int n = (int)((racine((uint32_t)r << 8) * (uint32_t)tours * 5u) >> 22);
    n = borne(n + 1, tours > 16384 ? 6 : 3, ARC_POINTS - 1);
    int c = rot ? cosinus(rot) : 16384, s = rot ? sinus(rot) : 0;
    parts_t T = parts(a - de, n);
    for (int i = 0; i <= n; i++)
    {
        int t = de + part_suivante(&T), u = (rx * sinus_ici(t)) >> 6, v = -(ry * sinus_ici(t + 16384)) >> 6;          // en 1/256 du 1/64
        if (rot) { int w = (int)(((int64_t)u * c - (int64_t)v * s) >> 14); v = (int)(((int64_t)u * s + (int64_t)v * c) >> 14); u = w; }
        P[i] = pt(cx + ((u + 128) >> 8), cy + ((v + 128) >> 8));
    }
    return n + 1;
}

int bezier(pt_t *P, pt_t a, pt_t b, pt_t c, pt_t d, int n)
{
    if (n <= 0)
    {   // juste assez : l'écart d'une corde à la courbe tient à ses deux coudes, et l'on en veut moins d'un huitième de pixel
        int u = maxi(absolu(a.x - 2 * b.x + c.x), absolu(b.x - 2 * c.x + d.x)), v = maxi(absolu(a.y - 2 * b.y + c.y), absolu(b.y - 2 * c.y + d.y));
        n = borne(((int)racine((uint32_t)(maxi(u, v) + mini(u, v) / 2) * 48) >> 4) + 1, 1, BEZIER_POINTS);
    }
    parts_t T = parts(4096, n);
    for (int i = 0; i <= n; i++)
    {
        int t = part_suivante(&T), u = 4096 - t, uu = (u * u) >> 12, tt = (t * t) >> 12;
        int p = (uu * u) >> 12, q = (3 * uu * t) >> 12, s = (tt * t) >> 12, r = 4096 - p - q - s;
        P[i] = pt((p * a.x + q * b.x + r * c.x + s * d.x + 2048) >> 12, (p * a.y + q * b.y + r * c.y + s * d.y + 2048) >> 12);
    }
    return n + 1;
}
