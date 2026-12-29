// Le trait lissé, en entiers : voir trait.h. Compilé en ARM (« .arm.c »). Ce qu'il coûte : PLAN.md, « Ce que la DS peut encaisser ».
//
// Ce que vaut un pixel : k = demi-épaisseur - distance au trait + un demi, de 0 à 1, comme dans la maquette ; sa clarté est celle du
// gris, multipliée par k. La distance se compte en travers du segment : on suit son grand axe, colonne par colonne, et l'on n'y
// touche que les trois ou quatre pixels du trait. Une division par segment, aucune racine.
//
// Entre deux segments presque alignés, on passe de l'un à l'autre d'une colonne à la suivante : la ligne ne montre pas ses morceaux.
// À un vrai angle, et aux deux bouts, chacun s'arrête d'équerre et un rond fait le coin : c'est le « bout franc » (`net`).
//
// Au départ d'un trait, une table donne l'octet d'un pixel d'après sa distance (`nuancier`) : dans la boucle, il ne reste que des
// additions et des lectures. Un écran n'a que quelques encres, et les mêmes d'une image à l'autre : les tables restent.
//
// Places : 1/16 de pixel. Distances en travers, épaisseurs : 1/256 de pixel. Clartés : 1/8 (0 à 248).
#include <string.h>
#include "fin.h"
#include "tables.h"
#include "trait.h"

#ifdef RAPIDE                   // pour le banc seulement (make -C banc RAPIDE=1) : la mémoire rapide du code est au son
#define CRAYON_RAPIDE __attribute__((section(".itcm.text")))
#else
#define CRAYON_RAPIDE
#endif
#define SEULE __attribute__((noinline))     // une boucle qui a tous les registres pour elle
#define FONDUE static inline __attribute__((always_inline))
#ifdef __clang__
#define RARE
#else
#define RARE __attribute__((optimize("Os")))    // ce que peu de traits demandent : la place compte plus que le temps
#endif

uint8_t ecran_image[2][ECRAN_H][ECRAN_L] __attribute__((aligned(32)));
uint32_t ecran_sale[2] = { 0xffffff, 0xffffff }, ecran_large[2] = { 0xffffff, 0xffffff };
uint8_t ecran_de[2][ECRAN_H / 8], ecran_a[2][ECRAN_H / 8];

void ecran_salir_de(int e, int y0, int y1, int x0, int x1)
{
    if (x1 - x0 > 160) { ecran_salir(e, y0, y1); return; }
    for (x0 >>= 2, x1 = (x1 + 3) >> 2, y0 >>= 3, y1 >>= 3; y0 <= y1; y0++)
    {
        if (!(ecran_sale[e] >> y0 & 1)) { ecran_sale[e] |= 1u << y0; ecran_de[e][y0] = (uint8_t)x0; ecran_a[e][y0] = (uint8_t)x1; continue; }
        if (ecran_de[e][y0] > x0) ecran_de[e][y0] = (uint8_t)x0;
        if (ecran_a[e][y0] < x1) ecran_a[e][y0] = (uint8_t)x1;
    }
}

// --- L'encre ------------------------------------------------------------------------------------------------------------------

// Ce que vaut un trait d'après la distance à son milieu. `t` : tous les 1/32 de pixel, de part et d'autre du milieu, jusqu'à un pixel
// plus loin que son bord. `rond` : d'après le carré de la distance, tous les 1/32 de pixel carré (un bout, un grain).
#define R_MAX 440               // la plus grosse demi-épaisseur (plus un demi-pixel) qu'une table tienne ; au-delà, on calcule
#define T_DEMI ((R_MAX + 256) / 8 + 2)
#define ROND_MAX (R_MAX * R_MAX / 2048 + 2)
typedef struct { uint32_t cle; int16_t r; uint8_t clair; bool ronde; uint8_t t[2 * T_DEMI], rond[ROND_MAX]; } nuance_t;

typedef struct { int r, clair; } encre_t;       // r : la demi-épaisseur, plus un demi-pixel

typedef struct
{
    uint8_t *image;
    int x0, y0, x1, y1;         // la découpe (x1 et y1 : les premiers pixels dehors)
    int teinte, gras, e;
    int plein, periode;         // les tirets, en 1/256 de pixel ; periode 0 : un trait continu
} plume_t;

FONDUE int octet(int clair, int d, int teinte) { return ((((clair * d) >> 8) + 4) & 0xf8) | teinte; }
FONDUE void poser(uint8_t *p, int v) { if (*p < v) *p = (uint8_t)v; }

static encre_t encre(const plume_t *S, int gris)
{
    gris = borne(gris, 0, 240);
    int m = (int)(((uint32_t)S->gras * (18350u + 38u * (unsigned)gris + ((unsigned)gris >> 2))) >> 16);
    return (encre_t){ ((m * S->e) >> 8) + 128, T_CLARTE[gris] };
}

// Une case de chaque table. Un petit trait qui s'en passe les calcule une à une : l'image ne dépend pas de ce qui est en mémoire.
FONDUE int case_t(encre_t E, int i, int teinte)
{   // la case i va de i × 8 à i × 8 + 7, la case -1 - i de même : on prend le milieu
    const int d = E.r - ((i < 0 ? -1 - i : i) * 8 + 4), v = d > 0 ? octet(E.clair, mini(d, 256), teinte) : 0; return v < 8 ? 0 : v;
}
FONDUE int case_rond(encre_t E, int i, int teinte)
{
    const int d = E.r - T_RACINE[mini(i * 2 + 1, 255)] * 2, v = d > 0 ? octet(E.clair, mini(d, 256), teinte) : 0; return v < 8 ? 0 : v;
}

// La table d'une encre. Elle coûte autant que cinq grains calculés un à un. Si elle n'y est pas : FAIRE la calcule, SANS s'en passe (un petit
// trait tout seul), SI_ENCORE ne la calcule qu'à la deuxième demande. 0 : il n'y en a pas.
enum { SANS, FAIRE, SI_ENCORE };
static nuance_t *nuancier(encre_t E, int teinte, int faire)
{
    static nuance_t G[24]; static uint8_t vieille[12]; static uint32_t demandee[12];      // deux par deux : la moins récente des deux laisse sa place
    if (E.r > R_MAX) return 0;
    const uint32_t cle = (uint32_t)E.r << 12 | (uint32_t)E.clair << 3 | (uint32_t)teinte;
    const unsigned k = (unsigned)(E.clair / 8 + teinte * 5 + E.r / 16) % 12; nuance_t *N = &G[2 * k];
    if (N[0].cle == cle) { vieille[k] = 1; return N; }
    if (N[1].cle == cle) { vieille[k] = 0; return N + 1; }
    if (faire == SANS) return 0;
    if (faire == SI_ENCORE && demandee[k] != cle) { demandee[k] = cle; return 0; }
    N += vieille[k]; vieille[k] ^= 1;
    N->cle = cle; N->r = (int16_t)E.r; N->clair = (uint8_t)E.clair; N->ronde = false;
    memset(N->t, 0, sizeof N->t); uint8_t *t = N->t + T_DEMI;
    for (int i = 0, v; (v = case_t(E, i, teinte)) != 0; i++) t[i] = t[-1 - i] = (uint8_t)v;
    return N;
}
static void arrondir(nuance_t *N)
{
    N->ronde = true; const encre_t E = { N->r, N->clair }; const int n = (N->r * N->r >> 11) + 1;      // (au-delà, on n'y lit pas)
    for (int i = 0; i < n; i++) N->rond[i] = (uint8_t)case_rond(E, i, N->cle & 7);
}

// --- Les boucles --------------------------------------------------------------------------------------------------------------

// Les rangées d'un rond, d'après la table : n + 1 pixels chacune, jusqu'à `rangee`, qui montre le dernier.
EN_MEMOIRE_RAPIDE SEULE static void rangees_du_rond(uint8_t *rangee, int n, int lignes, int u0, int v, unsigned loin, const uint8_t *rond)
{
    for (; lignes >= 0; lignes--, v += 16, rangee += ECRAN_L)
    {
        const unsigned vv = (unsigned)(v * v);
        for (int i = n, u = u0 + 16 * n; i <= 0; i++, u += 16) { unsigned dd = (unsigned)(u * u) + vv; if (dd < loin) poser(rangee + i, rond[dd >> 3]); }
    }
}
// Un rond plein. `plafond` : ce qu'il vaut au plus (un bout de tiret n'est qu'à demi allumé).
CRAYON_RAPIDE SEULE static void tache(const plume_t *S, int x, int y, encre_t E, nuance_t *N, int plafond)
{
    int r = (E.r + 15) >> 4, a = maxi((x - r + 7) >> 4, S->x0), b = mini((x + r - 8) >> 4, S->x1 - 1);
    int j = maxi((y - r + 7) >> 4, S->y0), f = mini((y + r - 8) >> 4, S->y1 - 1);
    if (a > b || j > f) return;
    const unsigned loin = (unsigned)(E.r * E.r) >> 8;                   // au-delà, rien : les coins du carré
    uint8_t *rangee = S->image + j * ECRAN_L + b; const int u0 = b * 16 + 8 - x, n = a - b; int v = j * 16 + 8 - y;
    if (N && plafond == 256)
    {
        if (!N->ronde) arrondir(N);
        rangees_du_rond(rangee, n, f - j, u0, v, loin, N->rond); return;
    }
    for (; j <= f; j++, v += 16, rangee += ECRAN_L) for (int i = n, u = u0 + 16 * n; i <= 0; i++, u += 16)
    {
        unsigned dd = (unsigned)(u * u + v * v); if (dd >= loin) continue;
        if (plafond == 256 && E.r <= R_MAX) { poser(rangee + i, case_rond(E, (int)(dd >> 3), S->teinte)); continue; }
        poser(rangee + i, octet(E.clair, mini(E.r - (dd < 1024 ? T_RACINE[dd >> 2] * 2 : dd < 16384 ? T_RACINE[dd >> 6] * 8 : (int)racine(dd << 8)), plafond), S->teinte));
    }
}

// Un segment, son grand axe remis dans l'ordre : « colonne » veut dire rangée quand il est debout.
typedef struct
{
    int x0, y0, dx, dy;         // le long, en travers
    int pente;                  // en travers par colonne, 1/65536
    int c, sec;                 // le cosinus de sa pente et son inverse, 256 pour 1
    int j0, j1;                 // la découpe en travers
    uint8_t *image;
    int pas, avance;            // d'un pixel au suivant en travers, d'une colonne à la suivante
} seg_t;

// Où passe le milieu du trait dans la colonne k, en 1/65536 de pixel ; 0 : le milieu du pixel 0.
FONDUE int milieu(const seg_t *G, int k) { return G->y0 * 4096 + ((G->pente * (k * 16 + 8 - G->x0)) >> 4) - 0x8000; }

// Le plein du trait : LARGE pixels par colonne, toujours, la table dit rien pour ceux de trop. C'est ici que passe le temps.
FONDUE void colonnes(uint8_t *rangee, int Y, int portee, int pente, int c, int n, const uint8_t *t, const int large, const int pas, const int avance)
{
    #define PIXEL(i) do { int v = t[e >> 11]; if (rangee[k * pas + (i) * pas] < v) rangee[k * pas + (i) * pas] = (uint8_t)v; e += c << 8; } while (0)
    Y -= portee;                                            // le premier pixel de la colonne, à une unité près
    do
    {
        int k = (Y + 0xffff) >> 16, e = ((k * 65536 - Y - portee) >> 8) * c;
        if (large == 3) { PIXEL(0); PIXEL(1); PIXEL(2); }
        else if (large == 4) { PIXEL(0); PIXEL(1); PIXEL(2); PIXEL(3); }
        else { PIXEL(0); PIXEL(1); PIXEL(2); PIXEL(3); PIXEL(4); }
        Y += pente; rangee += avance;
    } while (--n > 0);
    #undef PIXEL
}
EN_MEMOIRE_RAPIDE SEULE static void couche_3(uint8_t *p, int Y, int po, int pe, int c, int n, const uint8_t *t) { colonnes(p, Y, po, pe, c, n, t, 3, ECRAN_L, 1); }
EN_MEMOIRE_RAPIDE SEULE static void couche_4(uint8_t *p, int Y, int po, int pe, int c, int n, const uint8_t *t) { colonnes(p, Y, po, pe, c, n, t, 4, ECRAN_L, 1); }
CRAYON_RAPIDE SEULE static void couche_5(uint8_t *p, int Y, int po, int pe, int c, int n, const uint8_t *t) { colonnes(p, Y, po, pe, c, n, t, 5, ECRAN_L, 1); }
EN_MEMOIRE_RAPIDE SEULE static void debout_3(uint8_t *p, int Y, int po, int pe, int c, int n, const uint8_t *t) { colonnes(p, Y, po, pe, c, n, t, 3, 1, ECRAN_L); }
EN_MEMOIRE_RAPIDE SEULE static void debout_4(uint8_t *p, int Y, int po, int pe, int c, int n, const uint8_t *t) { colonnes(p, Y, po, pe, c, n, t, 4, 1, ECRAN_L); }
CRAYON_RAPIDE SEULE static void debout_5(uint8_t *p, int Y, int po, int pe, int c, int n, const uint8_t *t) { colonnes(p, Y, po, pe, c, n, t, 5, 1, ECRAN_L); }

// Le même au bord de la découpe, ou plus large.
RARE static SEULE void corps_coupe(const seg_t *G, int Y, int portee, int k, int n, const uint8_t *t)
{
    uint8_t *rangee = G->image + k * G->avance;
    for (; n > 0; n--, Y += G->pente, rangee += G->avance)
    {
        int j = maxi((Y - portee + 0xffff) >> 16, G->j0), f = mini((Y + portee) >> 16, G->j1), e = ((j * 65536 - Y) >> 8) * G->c;
        for (uint8_t *p = rangee + j * G->pas; j <= f; j++, e += G->c << 8, p += G->pas) poser(p, t[e >> 11]);
    }
}
typedef void colonnes_t(uint8_t *, int, int, int, int, int, const uint8_t *);
static colonnes_t *const SORTES[2][3] = { { debout_3, debout_4, debout_5 }, { couche_3, couche_4, couche_5 } };
RARE static void corps(const seg_t *G, int a, int n, const nuance_t *N)
{
    const int Y = milieu(G, a), portee = N->r * G->sec, large = maxi((portee >> 15) + 1, 3), fin = Y + G->pente * (n - 1); const uint8_t *t = N->t + T_DEMI;
    if (large > 5 || ((mini(Y, fin) - portee) >> 16) < G->j0 || ((maxi(Y, fin) - portee) >> 16) + 1 + large > G->j1) corps_coupe(G, Y, portee, a, n, t);
    else SORTES[G->avance == 1][large - 3](G->image + a * G->avance, Y, portee, G->pente, G->c, n, t);
}

// Une ligne droite, à plat ou debout : ses rangées valent chacune la même chose d'un bout à l'autre. À plat, quatre pixels à la fois tant que
// rien n'est dessous ; debout, rangée après rangée (colonne après colonne, chaque pixel relirait sa ligne de cache).
SEULE static void a_plat(uint8_t *p, int n, int v)
{
    typedef uint32_t __attribute__((may_alias)) quatre_t;
    for (; n > 0 && ((uintptr_t)p & 3); n--, p++) poser(p, v);
    const uint32_t vvvv = (uint32_t)v * 0x01010101u;
    for (; n >= 4; n -= 4, p += 4) { if (!*(quatre_t *)p) *(quatre_t *)p = vvvv; else { poser(p, v); poser(p + 1, v); poser(p + 2, v); poser(p + 3, v); } }
    for (; n > 0; n--, p++) poser(p, v);
}
SEULE static void corps_droit(const seg_t *G, int a, int n, encre_t E, int teinte)
{
    const int Y = G->y0 * 4096 - 0x8000, portee = E.r << 8; int j = maxi((Y - portee + 0xffff) >> 16, G->j0), f = mini((Y + portee) >> 16, G->j1);
    if (j > f || n <= 0) return;
    uint8_t *p = G->image + j * G->pas + a * G->avance; int e = (j * 65536 - Y) >> 8;
    #define VAUT(e) octet(E.clair, mini(E.r - absolu(e), 256), teinte)
    if (G->avance == 1) { for (; j <= f; j++, e += 256, p += ECRAN_L) a_plat(p, n, VAUT(e)); return; }
    for (; j <= f; j += 3, e += 768, p += 3)
    {   // trois colonnes à la fois : presque tous les traits n'en ont pas plus (celle qui dépasse ne pose rien)
        const int v = VAUT(e), w = j + 1 <= f ? VAUT(e + 256) : 0, x = j + 2 <= f ? VAUT(e + 512) : 0; uint8_t *q = p;
        for (int i = n; i > 0; i--, q += ECRAN_L) { poser(q, v); if (w) poser(q + 1, w); if (x) poser(q + 2, x); }
    }
    #undef VAUT
}

// Les colonnes d'un bout franc : chaque pixel doit être après le départ (net0), et avant l'arrivée (net1).
CRAYON_RAPIDE SEULE static void corps_bout(const seg_t *G, int a, int n, const nuance_t *N, bool net0, bool net1)
{
    int Y = milieu(G, a); const int portee = N->r * G->sec, c = G->c << 8, pas = G->pas, dy = 16 * G->dy, de = net0 ? 0 : -0x7fffffff, au = net1 ? G->dx * G->dx + G->dy * G->dy : 0x7fffffff;
    uint8_t *rangee = G->image + a * G->avance; const uint8_t *t = N->t + T_DEMI;
    for (int le = (a * 16 + 8 - G->x0) * G->dx; n > 0; n--, Y += G->pente, rangee += G->avance, le += 16 * G->dx)
    {
        int j = maxi((Y - portee + 0xffff) >> 16, G->j0), f = mini((Y + portee) >> 16, G->j1), e = ((j * 65536 - Y) >> 8) * G->c, ici = le + (j * 16 + 8 - G->y0) * G->dy;
        uint8_t *p = rangee + j * pas;
        for (f -= j; f >= 0; f--, e += c, p += pas, ici += dy) if (ici >= de && ici <= au) poser(p, t[e >> 11]);
    }
}

// Un trait trop court pour une table ou trop épais, sans se presser.
RARE static SEULE void corps_soigne(const plume_t *S, const seg_t *G, int a, int b, encre_t E, bool net0, bool net1)
{
    const int fin = G->dx * G->dx + G->dy * G->dy, portee = E.r * G->sec, teinte = S->teinte;
    for (int k = a; k <= b; k++)
    {
        int Y = milieu(G, k), j = maxi((Y - portee + 0xffff) >> 16, G->j0), f = mini((Y + portee) >> 16, G->j1);
        int ici = (k * 16 + 8 - G->x0) * G->dx + (j * 16 + 8 - G->y0) * G->dy, e = (((j * 65536 - Y) >> 8) * G->c) >> 8;
        uint8_t *p = G->image + k * G->avance + j * G->pas;
        for (; j <= f; j++, e += G->c, p += G->pas, ici += 16 * G->dy)
        {
            if ((net0 && ici < 0) || (net1 && ici > fin)) continue;
            if (E.r <= R_MAX) { poser(p, case_t(E, e >> 3, teinte)); continue; }
            const int d = E.r - absolu(e); if (d <= 0) continue;
            poser(p, octet(E.clair, mini(d, 256), teinte));
        }
    }
}

// Des tirets penchés. `q0`, `sens` : la place dans les tirets. Une colonne entière dans le vide ne se regarde pas.
static SEULE void corps_tirets(const plume_t *S, const seg_t *G, int a, int b, encre_t E, bool net0, bool net1, int q0, int sens)
{
    const int fin = G->dx * G->dx + G->dy * G->dy, sin = (G->pente * G->c) >> 16, portee = E.r * G->sec, periode = S->periode, plein = S->plein, dq = sens * sin, c = G->c, dy = 16 * G->dy;
    int tours = 0, Y = milieu(G, a); bool premiere = true;
    for (int k = a, u = a * 16 + 8 - G->x0; k <= b; k++, u += 16, Y = milieu(G, k))
    {
        const int j = maxi((Y - portee + 0xffff) >> 16, G->j0), n = mini((Y + portee) >> 16, G->j1) - j; if (n < 0) continue;
        const int hors = (j * 65536 - Y) >> 8; int q = q0 + sens * (((u * G->sec) >> 4) + ((hors * sin) >> 8));
        // le reste d'une division, sans elle : d'une colonne à la suivante, on change au plus d'un tour ou deux
        if (premiere) { tours = q / periode * periode; premiere = false; }
        while (q - tours >= periode) tours += periode;
        while (q < tours) tours -= periode;
        q -= tours;
        const int bout = q + dq * n; if (q > plein + 128 && q < periode && bout > plein + 128 && bout < periode) continue;
        int e = (hors * c) >> 8, ici = u * G->dx + (j * 16 + 8 - G->y0) * G->dy;
        uint8_t *p = G->image + k * G->avance + j * G->pas;
        for (int i = n; i >= 0; i--, e += c, p += G->pas, ici += dy)
        {
            if (q >= periode) q -= periode; else if (q < 0) q += periode;
            const int d = mini(E.r - absolu(e), mini(q, plein - q) + 128); q += dq;
            if (d <= 0 || (net0 && ici < 0) || (net1 && ici > fin)) continue;
            poser(p, octet(E.clair, mini(d, 256), S->teinte));
        }
    }
}

// Des tirets à plat ou debout : une colonne vaut la même chose sur toute sa hauteur, ou rien.
RARE static SEULE void corps_pointille(const plume_t *S, const seg_t *G, int a, int n, encre_t E, int q, int sens)
{
    const int Y = G->y0 * 4096 - 0x8000, portee = E.r << 8, j = maxi((Y - portee + 0xffff) >> 16, G->j0), f = mini((Y + portee) >> 16, G->j1), periode = S->periode;
    q = (q + sens * (a * 16 + 8 - G->x0) * 16) % periode; if (q < 0) q += periode;
    int pas = (sens * 256) % periode; if (pas < 0) pas += periode;
    uint8_t *rangee = G->image + a * G->avance + j * G->pas;
    for (; n > 0; n--, rangee += G->avance)
    {
        const int k = mini(q, S->plein - q) + 128; q += pas; if (q >= periode) q -= periode;
        if (k <= 0) continue;
        uint8_t *p = rangee; int e = (j * 65536 - Y) >> 8;
        for (int i = j; i <= f; i++, e += 256, p += G->pas) { int d = E.r - absolu(e); poser(p, octet(E.clair, mini(mini(d, k), 256), S->teinte)); }
    }
}

// --- Un segment ----------------------------------------------------------------------------------------------------------------

// Comment il rejoint ses voisins, au départ (bits 0 et 1) et à l'arrivée (bits 2 et 3) : d'une colonne à la suivante (0) ; à un bout
// franc, qu'un rond arrondira (NET) ; ou un peu plus loin que le point (LOIN), quand la ligne passe du plutôt couché au plutôt debout
// sans vraiment tourner : les deux se recouvrent.
enum { NET = 1, LOIN = 2 };

typedef struct { const plume_t *S; encre_t E; const nuance_t *N; } outil_t;

// Les colonnes a à b, d'une encre. g à h : celles qu'aucun bout franc ne touche.
RARE static void bande(const outil_t *O, const seg_t *G, int a, int b, int g, int h, bool net0, bool net1, int q, int sens)
{
    if (a > b) return;
    if (!G->dy)
    {   // à plat ou debout, l'équerre d'un bout tombe entre deux colonnes : rien à vérifier
        if (O->S->periode) corps_pointille(O->S, G, a, b - a + 1, O->E, q, sens); else corps_droit(G, a, b - a + 1, O->E, O->S->teinte);
        return;
    }
    if (O->S->periode || !O->N)
    {
        if (O->S->periode) corps_tirets(O->S, G, a, b, O->E, net0, net1, q, sens); else corps_soigne(O->S, G, a, b, O->E, net0, net1);
        return;
    }
    if (g > h) { corps_bout(G, a, b - a + 1, O->N, net0, net1); return; }
    int c = maxi(g, a), d = mini(h, b);
    if (a < g) corps_bout(G, a, mini(g - 1, b) - a + 1, O->N, net0, net1);
    if (c <= d) corps(G, c, d - c + 1, O->N);
    if (b > h) { int e = maxi(h + 1, a); corps_bout(G, e, b - e + 1, O->N, net0, net1); }
}

// 65536 × dy / dx, |dy| <= dx : ce que donne la division, sans elle tant que le segment fait moins de trente-deux pixels. L'inverse est arrondi
// au-dessus : le quotient tombe juste, ou un de trop, que le reste dénonce.
FONDUE int pente_de(int dy, int dx)
{
    if ((unsigned)(dx - 2) >= T_INVERSES - 2) return (dy * 65536) / dx;
    const uint32_t n = (uint32_t)absolu(dy) << 16; uint32_t q = (uint32_t)(((uint64_t)n * T_INVERSE[dx]) >> 32); if (q * (uint32_t)dx > n) q--;
    return dy < 0 ? -(int)q : (int)q;
}

// Le cas de presque tous les traits, à part pour ce qu'il coûte : un seul gris, sans tirets, sa table prête, et un segment penché. Même calcul que
// `segment`, `bande` et `corps`, d'une seule traite.
static SEULE bool segment_uni(const plume_t *S, pt_t A, pt_t B, const nuance_t *N, int bouts, int large_)
{   // large_ : la demi-épaisseur qui dit où s'arrêtent les bouts (la sienne ; dans un dégradé, celle du plus clair)
    int x0 = A.x, y0 = A.y, dx = B.x - x0, dy = B.y - y0, j0 = S->y0, j1 = S->y1 - 1, lim0 = S->x0, lim1 = S->x1 - 1, sorte = 1;
    if (!dx || !dy) return false;
    if (absolu(dx) < absolu(dy)) { int t = x0; x0 = y0; y0 = t; t = dx; dx = dy; dy = t; t = j0; j0 = lim0; lim0 = t; t = j1; j1 = lim1; lim1 = t; sorte = 0; }
    if (dx < 0) { x0 += dx; y0 += dy; dx = -dx; dy = -dy; bouts = bouts >> 2 | (bouts & 3) << 2; }
    const int pente = pente_de(dy, dx), i = (absolu(pente) + 512) >> 10, c = T_COSINUS[i], sec = T_SECANTE[i], r = N->r;
    int a = (x0 + 7) >> 4, b = ((x0 + dx + 7) >> 4) - 1, g = a, h = b;
    if (bouts)
    {
        const int m = (int)(((unsigned)large_ * (unsigned)(((absolu(pente) >> 8) * c) >> 8) + 0xffff) >> 16);
        if (bouts & NET) { g = a + m; a -= m; } else if (bouts & LOIN) g = a -= m;
        if (bouts & NET << 2) { h = b - m; b += m; } else if (bouts & LOIN << 2) h = b += m;
    }
    a = maxi(a, lim0); b = mini(b, lim1); if (a > b) return true;
    const int de = maxi(g, a), au = mini(h, b), portee = r * sec, avance = sorte ? 1 : ECRAN_L; const bool bout0 = g > h || a < g, bout1 = g <= h && b > h;
    seg_t G; if (bout0 || bout1 || de <= au) { G.x0 = x0; G.y0 = y0; G.dx = dx; G.dy = dy; G.pente = pente; G.c = c; G.sec = sec; G.j0 = j0; G.j1 = j1; G.image = S->image; G.avance = avance; G.pas = sorte ? ECRAN_L : 1; }
    if (g > h) { corps_bout(&G, a, b - a + 1, N, bouts & NET, bouts & NET << 2); return true; }
    if (bout0) corps_bout(&G, a, mini(g - 1, b) - a + 1, N, bouts & NET, bouts & NET << 2);
    if (de <= au)
    {
        const int Y = milieu(&G, de), n = au - de + 1, large = maxi((portee >> 15) + 1, 3), fin = Y + pente * (n - 1); const uint8_t *t = N->t + T_DEMI;
        if (large > 5 || ((mini(Y, fin) - portee) >> 16) < j0 || ((maxi(Y, fin) - portee) >> 16) + 1 + large > j1) corps_coupe(&G, Y, portee, de, n, t);
        else SORTES[sorte][large - 3](S->image + de * avance, Y, portee, pente, c, n, t);
    }
    if (bout1) { const int e = maxi(h + 1, a); corps_bout(&G, e, b - e + 1, N, bouts & NET, bouts & NET << 2); }
    return true;
}

// D'un gris (1/16) à un autre. `q` : où l'on en est des tirets.
RARE static SEULE void segment(const plume_t *S, pt_t A, pt_t B, int ga, int gb, const outil_t *uni, int bouts, int q)
{
    seg_t G; int lim0, lim1, sens = 1; const bool couche = absolu(B.x - A.x) >= absolu(B.y - A.y);
    if (couche) { G.x0 = A.x; G.y0 = A.y; G.dx = B.x - A.x; G.dy = B.y - A.y; G.j0 = S->y0; G.j1 = S->y1 - 1; G.pas = ECRAN_L; G.avance = 1; lim0 = S->x0; lim1 = S->x1 - 1; }
    else { G.x0 = A.y; G.y0 = A.x; G.dx = B.y - A.y; G.dy = B.x - A.x; G.j0 = S->x0; G.j1 = S->x1 - 1; G.pas = 1; G.avance = ECRAN_L; lim0 = S->y0; lim1 = S->y1 - 1; }
    if (!G.dx) return;
    if (G.dx < 0)
    {
        G.x0 += G.dx; G.y0 += G.dy; G.dx = -G.dx; G.dy = -G.dy; sens = -1; bouts = bouts >> 2 | (bouts & 3) << 2;
        int t = ga; ga = gb; gb = t;
    }
    G.image = S->image; G.pente = 0; G.c = G.sec = 256;
    if (G.dy) { G.pente = pente_de(G.dy, G.dx); int i = (absolu(G.pente) + 512) >> 10; G.c = T_COSINUS[i]; G.sec = T_SECANTE[i]; }
    if (sens < 0 && S->periode) q += (G.dx * G.sec) >> 4;

    int a = (G.x0 + 7) >> 4, b = ((G.x0 + G.dx + 7) >> 4) - 1; const int a0 = a, n = b - a + 1, r = uni ? uni->E.r : encre(S, maxi(ga, gb)).r;
    // de combien de colonnes l'équerre d'un bout penche, de part et d'autre
    int m = !G.dy ? 0 : (int)(((unsigned)r * (unsigned)(((absolu(G.pente) >> 8) * G.c) >> 8) + 0xffff) >> 16), g = a, h = b;
    const bool net0 = bouts & NET, net1 = bouts & NET << 2;
    if (net0) { g = a + m; a -= m; } else if (bouts & LOIN) g = a -= m;
    if (net1) { h = b - m; b += m; } else if (bouts & LOIN << 2) h = b += m;
    a = maxi(a, lim0); b = mini(b, lim1);
    if (uni) { bande(uni, &G, a, b, g, h, net0, net1, q, sens); return; }
    // un dégradé : des morceaux d'un même gris, un par marche ; leurs tables sont les mêmes d'un trait à l'autre, et d'une image à l'autre
    int marches = maxi(1, mini((absolu(gb - ga) + 8) >> 4, n));
    for (int i = 0; i < marches; i++)
    {
        int gris = (ga + ((gb - ga) * (2 * i + 1)) / (2 * marches) + 8) & ~15, de = i ? a0 + n * i / marches : a, au = i + 1 < marches ? a0 + n * (i + 1) / marches - 1 : b;
        if (gris <= 8) continue;
        outil_t O = { S, encre(S, gris), 0 }; O.N = nuancier(O.E, S->teinte, FAIRE);
        bande(&O, &G, maxi(de, a), mini(au, b), g, h, net0, net1, q, sens);
    }
}

// --- Les lignes -------------------------------------------------------------------------------------------------------------

// Une longueur à 4 % près, sans racine.
FONDUE int a_peu_pres(int x, int y) { x = absolu(x); y = absolu(y); return x > y ? (x * 246 + y * 102) >> 8 : (y * 246 + x * 102) >> 8; }

FONDUE bool plutot_couche(int x, int y) { return absolu(x) >= absolu(y); }

FONDUE pt_t place(const vue_t *V, pt_t p) { return pt((V->x + p.x * V->z + 32) >> 6, (V->y + p.y * V->z + 32) >> 6); }

// Une découpe vide (une fenêtre hors de l'écran) : rien à dessiner.
FONDUE bool rien(const vue_t *V) { return V->x0 >= V->x1 || V->y0 >= V->y1; }

static plume_t plume(const vue_t *V, int e) { return (plume_t){ .image = &ecran_image[V->ecran][0][0], .x0 = V->x0, .y0 = V->y0, .x1 = V->x1, .y1 = V->y1, .teinte = V->teinte, .gras = V->gras, .e = e }; }

// Ce qu'on sait d'un trait : son gris est le même partout, va d'un bout à l'autre, ou est donné point par point.
typedef struct { const uint8_t *gris; int de, a, long_, e; } gris_t;

static void coin(const plume_t *S, pt_t P, const outil_t *uni, int gris, int q)
{
    int k = S->periode ? mini(mini(q, S->plein - q) + 128, 256) : 256; if (k <= 0) return;
    encre_t E = uni ? uni->E : encre(S, gris); tache(S, P.x, P.y, E, uni ? (nuance_t *)uni->N : nuancier(E, S->teinte, SANS), k);
}

static void suivre(const vue_t *V, const pt_t *P, int n, const gris_t *N, const tirets_t *T)
{
    if (n <= 0 || rien(V)) return;
    FIN(fin_suivre(V, P, n, N->gris, N->de, N->a, N->e, T));
    const bool uni = !N->gris && N->de == N->a;
    int ga = N->gris ? N->gris[0] : N->de; if (uni && ga <= 8) return;
    if (n == 2)
    {   // une ligne tout entière hors de la découpe (un écran qui n'en refait qu'un coin en demande beaucoup) : rien
        const pt_t A = place(V, P[0]), B = place(V, P[1]); const int m = ((V->gras * N->e) >> 12) + 24;
        if (maxi(A.x, B.x) + m < V->x0 * 16 || mini(A.x, B.x) - m > V->x1 * 16 || maxi(A.y, B.y) + m < V->y0 * 16 || mini(A.y, B.y) - m > V->y1 * 16) return;
    }
    plume_t S = plume(V, N->e); int q = 0;
    if (T)
    {
        S.plein = (T->plein * V->z) >> 2; S.periode = ((T->plein + T->vide) * V->z) >> 2;
        q = S.periode ? -((T->depart * V->z) >> 2) % S.periode : 0;
        if (q < 0) q += S.periode;
    }
    pt_t A = place(V, P[0]), B = A; outil_t O = { 0 }, *U = 0;
    if (uni)
    {   // un petit trait tout seul prend la table si elle est là, et s'en passe sinon
        pt_t F = place(V, P[n - 1]); bool petit = n == 1 || (n == 2 && absolu(F.x - A.x) + absolu(F.y - A.y) < 160);
        O = (outil_t){ &S, encre(&S, ga), 0 }; O.N = T ? 0 : nuancier(O.E, S.teinte, petit ? SANS : FAIRE); U = &O;
    }
    const bool vite = uni && O.N; int haut = A.y, bas = A.y, s = 0, fx = 0, fy = 0, lf = 0, depart = NET;
    if (ga > 8) coin(&S, A, U, ga, q);
    // de A à B : le morceau qu'on allonge tant que la ligne reste droite (à un vingtième de pixel près)
    for (int i = 1; i <= n; i++)
    {
        pt_t Q = B; int gx = 0, gy = 0, lg = 0; const bool dernier = i == n;
        if (!dernier)
        {
            Q = place(V, P[i]); gx = Q.x - B.x; gy = Q.y - B.y;
            if (i < n - 1 && !N->gris && absolu(gx) + absolu(gy) < 8) continue;
            if (!gx && !gy) continue;
            lg = a_peu_pres(gx, gy);
            if (!lf) { fx = gx; fy = gy; lf = lg; goto allonger; }
            int l = a_peu_pres(Q.x - A.x, Q.y - A.y);
            // jamais d'un axe à l'autre : le voisin d'avant s'est arrêté d'après le premier morceau
            if (l < 512 && plutot_couche(fx, fy) == plutot_couche(gx, gy) && lf < 1024 && lg < 1024 && !N->gris && fx * gx + fy * gy > 0 && absolu(fx * gy - fy * gx) * l <= 7 * lf * lg) goto allonger;
        }
        if (!lf) break;                                                     // un seul point : son rond est fait
        {
            const int dx = B.x - A.x, dy = B.y - A.y, ld = a_peu_pres(dx, dy), gb = uni ? ga : N->gris ? N->gris[i - 1] : mel(N->de, N->a, N->long_ ? (s * 256) / N->long_ : 256);
            int arrivee = NET;
            if (!dernier && ld < 8192 && lg < 8192)
            {   // (sur l'écran, tout tient dans un mot)
                if (dx * gx + dy * gy > 0)
                {
                    const int c = absolu(dx * gy - dy * gx), k = ld * lg;
                    if (plutot_couche(dx, dy) == plutot_couche(gx, gy)) { if (2 * c <= k) arrivee = 0; } else if (5 * c <= 2 * k) arrivee = LOIN;
                }
            }
            else if (!dernier && (int64_t)dx * gx + (int64_t)dy * gy > 0)
            {   // de combien la ligne tourne ici : moins d'un douzième de tour, elle passe sans s'arrêter ; un quinzième, au changement d'axe
                int64_t c = (int64_t)dx * gy - (int64_t)dy * gx, k = (int64_t)ld * lg; if (c < 0) c = -c;
                if (plutot_couche(dx, dy) == plutot_couche(gx, gy)) { if (2 * c <= k) arrivee = 0; } else if (5 * c <= 2 * k) arrivee = LOIN;
            }
            if (T && arrivee == LOIN) arrivee = NET;
            if (ga > 8 || gb > 8)
            {
                bool fait = false; const int bouts = depart | arrivee << 2;
                if (vite) fait = segment_uni(&S, A, B, O.N, bouts, O.N->r);
                else if (!uni && !T && absolu(gb - ga) < 24)
                {   // deux gris voisins : une seule marche (le gris du milieu s'arrondit vers celui du début, à gauche ou en haut : comme `segment`)
                    const bool envers = plutot_couche(dx, dy) ? dx < 0 : dy < 0; const int gris = ((envers ? gb + (ga - gb) / 2 : ga + (gb - ga) / 2) + 8) & ~15; const nuance_t *N1 = gris <= 8 ? 0 : nuancier(encre(&S, gris), S.teinte, FAIRE);
                    fait = gris <= 8 || (N1 && segment_uni(&S, A, B, N1, bouts, encre(&S, maxi(ga, gb)).r));
                }
                if (!fait) segment(&S, A, B, ga, gb, U, bouts, q);
            }
            if (S.periode) { int u = absolu(dx), v = absolu(dy); if (u < v) { int w = u; u = v; v = w; } q = (q + ((u * T_SECANTE[((v << 6) + (u >> 1)) / u]) >> 4)) % S.periode; }
            if (arrivee == NET && gb > 8) coin(&S, B, U, gb, q);
            A = B; ga = gb; depart = arrivee; fx = gx; fy = gy; lf = lg;
        }
        if (dernier) break;
allonger:
        s += lg; B = Q; if (Q.y < haut) haut = Q.y; if (Q.y > bas) bas = Q.y;
    }
    int marge = (encre(&S, 240).r >> 3) + 16;                            // l’épaisseur, et ce dont un morceau dépasse le suivant
    haut = maxi((haut - marge) >> 4, V->y0); bas = mini((bas + marge) >> 4, V->y1 - 1);
    if (haut <= bas) ecran_salir_de(V->ecran, haut, bas, V->x0, V->x1);
}

void trait(const vue_t *V, const pt_t *P, int n, int gris) { suivre(V, P, n, &(gris_t){ .de = gris, .a = gris, .e = 256 }, 0); }
void trait_epais(const vue_t *V, const pt_t *P, int n, int gris, int e) { suivre(V, P, n, &(gris_t){ .de = gris, .a = gris, .e = e }, 0); }
void trait_tirets(const vue_t *V, const pt_t *P, int n, int gris, tirets_t t) { suivre(V, P, n, &(gris_t){ .de = gris, .a = gris, .e = 256 }, &t); }
void trait_gris(const vue_t *V, const pt_t *P, int n, const uint8_t *gris) { suivre(V, P, n, &(gris_t){ .gris = gris, .e = 256 }, 0); }
RARE void trait_degrade(const vue_t *V, const pt_t *P, int n, int de, int a)
{
    int l = 0;
    for (int i = 1; i < n; i++) { pt_t p = place(V, P[i - 1]), q = place(V, P[i]); l += a_peu_pres(q.x - p.x, q.y - p.y); }
    suivre(V, P, n, &(gris_t){ .de = de, .a = a, .long_ = l, .e = 256 }, 0);
}

void grain_gros(const vue_t *V, int x, int y, int gris, int r)
{
    if (gris <= 9 || rien(V)) return;
    FIN(fin_grain(V, x, y, gris, r));
    const pt_t A = place(V, pt(x, y)); const int k = ((V->gras * 133 >> 8) * r) >> 8;      // 0,52 point
    const int h = maxi((A.y - (k >> 4) - 8) >> 4, V->y0), b = mini((A.y + (k >> 4) + 8) >> 4, V->y1 - 1); if (h > b) return;
    const encre_t E = { k + 128, T_CLARTE[mini((gris + 8) & ~15, 240)] };                   // au gris entier : une table sert à tous
    nuance_t *N = nuancier(E, V->teinte, SI_ENCORE);
    if (N)
    {   // le cas de presque tous, sans passer par `tache`
        if (!N->ronde) arrondir(N);
        const int l = (E.r + 15) >> 4, g = maxi((A.x - l + 7) >> 4, V->x0), d = mini((A.x + l - 8) >> 4, V->x1 - 1), j = maxi((A.y - l + 7) >> 4, V->y0), f = mini((A.y + l - 8) >> 4, V->y1 - 1);
        if (g > d || j > f) return;
        rangees_du_rond(&ecran_image[V->ecran][j][d], g - d, f - j, d * 16 + 8 - A.x, j * 16 + 8 - A.y, (unsigned)(E.r * E.r) >> 8, N->rond);
    }
    else { const plume_t S = plume(V, 256); tache(&S, A.x, A.y, E, 0, 256); }
    ecran_salir_de(V->ecran, h, b, V->x0, V->x1);
}
void grain(const vue_t *V, int x, int y, int gris) { grain_gros(V, x, y, gris, 256); }

// Un carré plein aux coins adoucis (les yeux de la pieuvre) : r = 0,16 × son petit côté.
RARE void carre(const vue_t *V, int x, int y, int l, int h, int gris)
{
    if (rien(V)) return;
    FIN(fin_carre(V, x, y, l, h, gris));
    plume_t S = plume(V, 256); pt_t A = place(V, pt(x, y)); int L2 = (l * V->z) >> 3, H2 = (h * V->z) >> 3, r = (mini(L2, H2) * 82) >> 8;    // demi-côtés en 1/256 de pixel
    int g = maxi((A.x - (L2 >> 4) - 8) >> 4, V->x0), d = mini((A.x + (L2 >> 4) + 8) >> 4, V->x1 - 1), j = maxi((A.y - (H2 >> 4) - 8) >> 4, V->y0), b = mini((A.y + (H2 >> 4) + 8) >> 4, V->y1 - 1);
    int clair = T_CLARTE[borne(gris, 0, 240)]; if (j <= b) ecran_salir_de(V->ecran, j, b, V->x0, V->x1);
    for (; j <= b; j++) for (int i = g; i <= d; i++)
    {
        int u = maxi(0, absolu(i * 16 + 8 - A.x) * 16 - L2 + r), v = maxi(0, absolu(j * 16 + 8 - A.y) * 16 - H2 + r), k = r + 128 - (int)racine((uint32_t)(u * u + v * v));
        if (k > 0) poser(S.image + j * ECRAN_L + i, octet(clair, mini(k, 256), S.teinte));
    }
}

// --- Du noir ----------------------------------------------------------------------------------------------------------------

#define CROISEMENTS 8           // les bords qu'une rangée peut couper : une forme à quatre branches côte à côte
void cacher(const vue_t *V, const pt_t *P, int n)
{
    static int16_t X[ECRAN_H][CROISEMENTS]; static uint8_t nb[ECRAN_H];
    if (n < 3 || rien(V)) return;
    FIN(fin_cacher(V, P, n));
    int haut = ECRAN_H, bas = -1; pt_t a = place(V, P[n - 1]);
    memset(nb + V->y0, 0, (size_t)maxi(0, V->y1 - V->y0));
    for (int i = 0; i < n; i++)
    {
        pt_t b = place(V, P[i]), h = a.y < b.y ? a : b, c = a.y < b.y ? b : a; a = b;
        int j = maxi((h.y + 7) >> 4, V->y0), f = mini(((c.y + 7) >> 4) - 1, V->y1 - 1);         // les rangées dont le milieu est entre les deux
        if (j > f) continue;
        int pente = ((c.x - h.x) * 65536) / (c.y - h.y), x = h.x * 4096 + ((pente * (j * 16 + 8 - h.y)) >> 4) + 0x8000;
        if (j < haut) haut = j;
        if (f > bas) bas = f;
        for (; j <= f; j++, x += pente)
        {
            int k = nb[j], v = borne(x >> 16, V->x0, V->x1); if (k == CROISEMENTS) continue;
            nb[j]++; int16_t *r = X[j]; for (; k > 0 && r[k - 1] > v; k--) r[k] = r[k - 1];
            r[k] = (int16_t)v;
        }
    }
    for (int j = haut; j <= bas; j++) for (int k = 0; k + 1 < nb[j]; k += 2) if (X[j][k + 1] > X[j][k]) memset(&ecran_image[V->ecran][j][X[j][k]], 0, (size_t)(X[j][k + 1] - X[j][k]));
    if (haut <= bas) ecran_salir_de(V->ecran, haut, bas, V->x0, V->x1);
}

void vider(const vue_t *V, int x, int y, int l, int h)
{
    int g = maxi(x, V->x0), d = mini(x + l, V->x1), j = maxi(y, V->y0), b = mini(y + h, V->y1);
    if (g >= d || j >= b) return;
    FIN(fin_vider(V, g, j, d - g, b - j));
    ecran_salir_de(V->ecran, j, b - 1, g, d);
    if (d - g == ECRAN_L) { memset(&ecran_image[V->ecran][j][0], 0, (size_t)(b - j) * ECRAN_L); return; }
    for (; j < b; j++) memset(&ecran_image[V->ecran][j][g], 0, (size_t)(d - g));
}
void vider_vue(const vue_t *V) { vider(V, V->x0, V->y0, V->x1 - V->x0, V->y1 - V->y0); }

// --- Une lettre toute faite (le format : outils/lettres.mjs) ------------------------------------------------------------------

// Trois pixels par mot : le plus clair l'emporte, un niveau nul ne change rien. C'est ce que les écrans font le plus. `fin` : la première
// rangée dehors (les valeurs d'un dessin y touchent presque toutes, d'une rangée à peine grise).
#define NIVEAU(i, n) do { const int v = T[(n) & 15]; if (p[i] < v) p[i] = (uint8_t)v; } while (0)
EN_MEMOIRE_RAPIDE SEULE static void lettre_entiere(uint8_t *rangee, const uint16_t *d, const uint8_t *T, const uint8_t *fin)
{
    uint8_t *p = rangee;
    for (unsigned w; (w = *d++) != 0; p += 3)
    {
        if (w & 0x8000) { p = rangee += ECRAN_L; if (p >= fin) return; }
        p += w >> 12 & 7;
        NIVEAU(0, w >> 8); NIVEAU(1, w >> 4); NIVEAU(2, w);
    }
}
// La même au bord de la découpe.
static SEULE void lettre_coupee(const vue_t *V, uint8_t *rangee, int x, int y, const uint16_t *d, const uint8_t *T)
{
    int i = 0;
    for (unsigned w; (w = *d++) != 0; i += 3)
    {
        if (w & 0x8000) { i = 0; y++; rangee += ECRAN_L; }
        i += w >> 12 & 7; if (y < V->y0 || y >= V->y1) continue;
        for (int k = 0; k < 3; k++) if (x + i + k >= V->x0 && x + i + k < V->x1) poser(rangee + i + k, T[w >> (8 - 4 * k) & 15]);
    }
}
void poser_lettre(const vue_t *V, const uint16_t *d, int x, int y, const uint8_t *T)
{
    FIN((void)0);                               // (lettres.c a tracé la fine)
    x += (int8_t)(d[0] & 255); y += (int8_t)(d[0] >> 8); const int l = d[1] & 255, h = d[1] >> 8;
    if (x >= V->x1 || x + l <= V->x0 || y >= V->y1 || y + h <= V->y0) return;
    uint8_t *rangee = &ecran_image[V->ecran][0][0] + y * ECRAN_L + x;
    if (x >= V->x0 && x + l <= V->x1 && y >= V->y0) lettre_entiere(rangee, d + 2, T, &ecran_image[V->ecran][0][0] + V->y1 * ECRAN_L);
    else lettre_coupee(V, rangee, x, y, d + 2, T);
    ecran_salir_de(V->ecran, maxi(y, V->y0), mini(y + h, V->y1) - 1, V->x0, V->x1);
}
