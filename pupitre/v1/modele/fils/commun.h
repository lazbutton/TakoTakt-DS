// Les deux grilles de distance (le bac, le couvercle fermé), et le couvercle qui se lève puis se pose debout derrière. Millimètres.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { int n[3]; float o[3]; float *v; } Grille;
static Grille bas = { { 131, 107, 64 }, { -65, -53, -1 }, 0 }, haut = { { 137, 111, 65 }, { -68, -55, -1 }, 0 };
static float *charger(const char *f, int n) { float *v = malloc(n * 4); FILE *h = fopen(f, "rb"); if (!h || (int)fread(v, 4, n, h) != n) { fprintf(stderr, "grille %s\n", f); exit(1); } fclose(h); return v; }
static void grilles(void) { bas.v = charger("bas.f32", 131 * 107 * 64); haut.v = charger("haut.f32", 137 * 111 * 65); }

// La distance à la pièce la plus proche, et sa pente ; au-delà de la grille, on ajoute le chemin jusqu'à elle.
static inline float lire(const Grille *g, const float *p, float *n)
{
    float f[3], hors[3], d2 = 0; int c[3];
    for (int a = 0; a < 3; a++) {
        float x = p[a] - g->o[a], y = x < 0 ? 0 : x > g->n[a] - 1.001f ? g->n[a] - 1.001f : x;
        hors[a] = x - y; d2 += hors[a] * hors[a]; c[a] = (int)y; f[a] = y - c[a];
    }
    const float *v = g->v + (size_t)(c[2] * g->n[1] + c[1]) * g->n[0] + c[0]; int J = g->n[0], K = g->n[0] * g->n[1];
    float a00 = v[0] + (v[1] - v[0]) * f[0], a10 = v[J] + (v[J + 1] - v[J]) * f[0], a01 = v[K] + (v[K + 1] - v[K]) * f[0], a11 = v[K + J] + (v[K + J + 1] - v[K + J]) * f[0];
    float b0 = a00 + (a10 - a00) * f[1], b1 = a01 + (a11 - a01) * f[1], r = b0 + (b1 - b0) * f[2], h = d2 > 0 ? sqrtf(d2) : 0;
    if (n) {
        float x0 = (v[1] - v[0]) + ((v[J + 1] - v[J]) - (v[1] - v[0])) * f[1], x1 = (v[K + 1] - v[K]) + ((v[K + J + 1] - v[K + J]) - (v[K + 1] - v[K])) * f[1];
        n[0] = x0 + (x1 - x0) * f[2]; n[1] = (a10 - a00) + ((a11 - a01) - (a10 - a00)) * f[2]; n[2] = b1 - b0;
        if (h > 0) for (int a = 0; a < 3; a++) n[a] = n[a] * .3f + hors[a] / h;
        float m = sqrtf(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) + 1e-6f;
        for (int a = 0; a < 3; a++) n[a] /= m;
    }
    return r + h;
}

// Le couvercle : levé tout droit, puis tourné vers l'arrière sur l'arête basse de son dos, qui redescend derrière le bac.
#define PIV 53.f
static float co = 1, si = 0, tz = 0;
static float LEVEE = 64;
static float angle_de(float o) { return o <= 40 ? 0 : 90 * (o - 40) / 60; }
static float levee_de(float o) { if (o <= 40) return LEVEE * o / 40; float s = (o - 40) / 60; s = (s - .25f) / .75f; return LEVEE * (1 - (s < 0 ? 0 : s > 1 ? 1 : s)); }
static void poser(float o) { float a = angle_de(o) * (float)M_PI / 180; co = cosf(a); si = sinf(a); tz = levee_de(o); }
static inline void vers_monde(const float *p, float *q) { float y = p[1] - PIV, z = p[2]; q[0] = p[0]; q[1] = PIV + y * co + z * si; q[2] = tz - y * si + z * co; }
static inline void vers_haut(const float *p, float *q) { float y = p[1] - PIV, z = p[2] - tz; q[0] = p[0]; q[1] = PIV + y * co - z * si; q[2] = y * si + z * co; }
static inline void sens_monde(const float *m, float *n) { n[0] = m[0]; n[1] = m[1] * co + m[2] * si; n[2] = -m[1] * si + m[2] * co; }

// La place libre en un point du monde, table comprise.
static float libre(const float *p) { float q[3], a = lire(&bas, p, 0), b; vers_haut(p, q); b = lire(&haut, q, 0); if (b < a) a = b; return a < p[2] ? a : p[2]; }
static void pousser(float *p, float r, float force)
{
    float n[3], q[3], m[3], d = lire(&bas, p, n);
    if (d < r) for (int a = 0; a < 3; a++) p[a] += n[a] * (r - d) * force;
    vers_haut(p, q); d = lire(&haut, q, m);
    if (d < r) { sens_monde(m, n); for (int a = 0; a < 3; a++) p[a] += n[a] * (r - d) * force; }
    if (p[2] < r) p[2] = r;
}
static inline float dist(const float *a, const float *b) { float x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return sqrtf(x * x + y * y + z * z); }
