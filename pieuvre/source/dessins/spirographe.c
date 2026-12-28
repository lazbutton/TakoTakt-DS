// SON, LES VOIX : un spirographe (`maquette/dessins/spirographe.js`). L'onde fait le tour d'un cercle, et le crayon la trace en tournant, un
// tour par mesure : ronde, à pans, en dents ou brisée. L'unisson pose les copies l'une dans l'autre ; l'écart fait tourner chacune un peu
// plus que la précédente. Le sub ajoute un grand tour, une octave plus lent. v : OSC 1, UNISON, SPREAD (0 à 50), SUB ; plus : un son_t.
//
// Porté sans la cachette, que la page ne montre pas, et sans la table d'ondes, que la DS n'a pas.
#include "son.h"

#define CX PT(96)
#define CY PT(22)
#define R PT(19)
#define R_SUB PT(22)
enum { SCIE, CARRE, TRI, SINUS, BRUIT };

// Chaque figure : ses points, un angle (1/65536 de tour) et une part du rayon (1/256) ; `cotes` : elle est à pans, et ne se coupe jamais en
// tournant ; `demi` : cos(π / cotes) ; `vrille` : sinon, le plus grand écart entre deux copies.
typedef struct { uint16_t a, h; } coin_t;
static const coin_t DENTS[12] = { { 0, 256 }, { 7, 154 }, { 10923, 256 }, { 10929, 154 }, { 21845, 256 }, { 21852, 154 }, { 32768, 256 }, { 32775, 154 }, { 43691, 256 }, { 43697, 154 }, { 54613, 256 }, { 54620, 154 } },
    PANS4[4] = { { 8192, 256 }, { 24576, 256 }, { 40960, 256 }, { 57344, 256 } }, PANS3[3] = { { 0, 256 }, { 21845, 256 }, { 43691, 256 } };
#define OVALE 36
#define ECLATS 18

// Les points de la figure, au rayon r, tournée de `tour` ; rend combien, le premier repris à la fin.
static int courbe(pt_t *P, int sorte, int r, int tour)
{
    int n = 0;
    if (sorte == SINUS)
    {   // une ellipse : 0,68 de large sur 1 (`ovale`) ; elle se lit à l'angle de son centre, mais les mêmes points à l'angle de son cercle suffisent
        n = arc(P, CX, CY, r * 174 / 256, r, 0, TOUR(1), tour); return n;
    }
    static coin_t eclats[ECLATS];
    if (sorte == BRUIT && !eclats[0].h)
        for (int k = 0; k < ECLATS; k++)
        {
            const int h = hasard(k, k & 1 ? 8 : 9);
            eclats[k].a = (uint16_t)((k * 65536 + hasard(k, 4) / 5 * 3) / ECLATS); eclats[k].h = (uint16_t)(k & 1 ? mel(PART(0.8), 256, h >> 8) : mel(PART(0.5), PART(0.72), h >> 8));
        }
    const coin_t *F = sorte == CARRE ? PANS4 : sorte == TRI ? PANS3 : sorte == BRUIT ? eclats : DENTS; const int nb = sorte == CARRE ? 4 : sorte == TRI ? 3 : sorte == BRUIT ? ECLATS : 12;
    for (int i = 0; i <= nb; i++) { const coin_t *q = &F[i % nb]; P[n++] = sur(CX, CY, r * q->h >> 8, q->a + tour); }
    return n;
}

// Le crayon passe à `m` (une part de la longueur) : blanc là où il est, de plus en plus pâle derrière lui.
static void tracer_au_crayon(const vue_t *V, pt_t *P, int n, int m, int k)
{
    uint8_t G[72]; uint16_t L[72] = { 0 }; int total = 0;
    for (int i = 1; i < n; i++) { total += longueur(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); L[i] = (uint16_t)total; }
    const int ici = total * m >> 8; int j = 1; while (j < n - 1 && L[j] <= ici) j++;
    // deux points au même endroit, là où il est : le blanc d'un côté, le pâle de l'autre
    const int e = maxi(1, L[j] - L[j - 1]), f = ici - L[j - 1]; const pt_t q = pt(P[j - 1].x + (P[j].x - P[j - 1].x) * f / e, P[j - 1].y + (P[j].y - P[j - 1].y) * f / e);
    for (int i = n - 1; i >= j; i--) { P[i + 2] = P[i]; L[i + 2] = L[i]; }
    P[j] = P[j + 1] = q; L[j] = L[j + 1] = (uint16_t)ici; n += 2;
    for (int i = 0; i < n; i++)
    {
        int u = (ici - L[i]) * 256 / maxi(1, total); if (i > j) u += 256;       // depuis combien de temps il y est passé
        G[i] = (uint8_t)(mel(GRIS(15), GRIS(8), borne(u, 0, 256)) * k >> 8);
    }
    trait_gris(V, P, j + 1, G); trait_gris(V, P + j + 1, n - j - 1, G + j + 1);
}

void dessin_spirographe(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    static const char *const NOMS[4] = { "WAVE", "UNISON", "SPREAD", "SUB" };
    const son_t *S = E->plus; const int a = E->actif, sorte = borne(E->v[0], 0, 4), nb = borne(E->v[1], 1, 4), ecart = E->v[2], sub = E->v[3]; const bool libre = a < 0;
    const int32_t p = S->place < 0 ? PAS(6) : S->place; pt_t *P = brouillon;
    #define PART_DE(i) (libre || a == (i) ? 256 : 128)
    // la première : le crayon passe, le trait pâlit derrière lui
    const int cotes = sorte == CARRE ? 4 : sorte == TRI ? 3 : 0, grand = sorte == CARRE ? PT(19.799) : sorte == TRI ? PT(20) : R;
    tracer_au_crayon(V, P, courbe(P, sorte, grand, 0), (int)(p >> 4 & 255), PART_DE(0));
    // l'unisson : la même, plus petite, et tournée un peu plus à chaque fois. Celles qui ont des dents
    // cachent celle d'avant (les autres ne la touchent jamais) ; au cœur, celles qui se mélangeraient ne sont pas tracées. `vrille` : pour un pan, ce qu'il peut tourner sans couper celui d'avant (n : 2, 3, 4)
    static const uint16_t RETRAIT[3] = { PART(0.62), PART(0.65), PART(0.68) };
    static const uint16_t VRILLE[2][3] = { { TOUR(0.06597), TOUR(0.05635), TOUR(0.04814) }, { TOUR(0.125), TOUR(0.125), TOUR(0.125) } };
    if (nb > 1)
    {
        const int q = RETRAIT[nb - 2], f = cotes == 4 ? PART(0.7071) : cotes ? PART(0.5) : PART(0.65);
        const int tour = ecart * (cotes ? VRILLE[cotes == 4][nb - 2] : sorte == SINUS ? TOUR(0.045) : TOUR(0.03)) / 50;
        for (int i = 1, avant = grand; i < nb; i++)
        {
            const int r = avant * q >> 8; if ((avant - r) * f >> 8 < PT(1.7)) break;
            avant = r; const int n = courbe(P, sorte, r, i * tour); if (sorte == SCIE || sorte == BRUIT) cacher(V, P, n);
            trait(V, P, n, libre ? mel(GRIS(12), GRIS(5), 256 * i / nb) : a == 1 || a == 2 ? GRIS(15) - i * GRIS(1.2) : GRIS(5));
        }
        souffler();
    }
    // le sub : un grand tour, deux fois plus lent
    if (sub > 1)
    {
        const int s = (int)(p << 3 & 0xffff), g = PART_DE(3); const pt_t q = sur(CX, CY, R_SUB, s);
        trait_degrade(V, P, arc(P, CX, CY, R_SUB, R_SUB, s - mini(sub, 100) * 65536 / 100, s, 0), (sub > 98 ? GRIS(6) : GRIS(3)) * g >> 8, GRIS(11) * g >> 8); grain(V, q.x, q.y, GRIS(15) * g >> 8);
    }
    // l'onde est un mot : il est en grand, relié à sa molette ; les trois nombres sont sous la figure
    char t[8]; texte_au_centre(V, 0, PT(16), PT(8), NOMS[0], gris_mot(a, 0)); texte_ecart(V, 4, PT(1), PT(16), dit(E, 0, t), gris_nombre(a, 0), 2);
    trait_tirets(V, (pt_t[2]){ pt(PT(16), PT(37)), pt(PT(16), PT(63)) }, 2, libre ? GRIS(5) : GRIS(3), (tirets_t){ PT(1), PT(1), 0 });
    for (int i = 1; i < 4; i++) { texte_au_centre(V, 0, PT(16) + i * PT(32), PT(48), NOMS[i], gris_mot(a, i)); texte_au_centre(V, 2, PT(16) + i * PT(32), PT(55), dit(E, i, t), gris_nombre(a, i)); }
}
