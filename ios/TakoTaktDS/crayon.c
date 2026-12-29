// TakoTakt DS sur l'iPhone : la nouvelle interface (pieuvre/) à la définition de l'iPhone.
//
// L'interface dessine ses deux écrans au crayon, en 256 × 192 (pieuvre/source/trait/). Compilée ici avec CRAYON_FIN, elle trace chaque
// chose deux fois : aux pixels de la DS, et sur une image qui a exactement les pixels que ses écrans prennent sur l'iPhone (trait/fin.h). Rien
// n'est agrandi : une ligne, un rond, une lettre se calculent à cette définition, d'après les mêmes places. Les lois du trait sont
// celles de la maquette en haute définition (pieuvre/maquette/dessins/toile-hd.js) : un trait plus fin quand il y a plus de pixels, ce qui
// est clair un peu plus épais, les courbes arrondies entre leurs points et les vrais angles gardés, le plus clair qui l'emporte.
//
// Ce fichier prend aussi la place de pieuvre/source/trait/ecrans.c : l'image de la DS va dans la mémoire vidéo de console.c (les
// essais et tako_ecrans la lisent), la fine à la coque, bande par bande (tako_bandes ; EcranFin.swift les pose à l'écran).
//
// Tout se trace dans le fil de la console ; la coque ne lit que des bandes finies, sous un verrou.

#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "../../pieuvre/source/trait/ecrans.h"
#include "../../pieuvre/source/trait/fin.h"
#include "../../pieuvre/source/ui/dessin.h"
#include "Pont.h"

// --- L'image fine -----------------------------------------------------------------------------------------------------------------

// Un pixel : sa lumière (0 à 255) puis sa teinte, comme un octet de la DS en plus fin. Le plus grand nombre est le plus clair.
#define ENCRE_DE(lumiere, teinte) ((lumiere) > 0 ? (uint16_t)((lumiere) << 3 | (teinte)) : 0)

int crayon_ou = EN_PIXELS;                              // la fine s'ajoute dès que la coque a dit sa définition
static int large, haute;                                // ses pixels
static float K;                                         // pixels fins par pixel de la DS
static float gras_fin;                                  // l'épaisseur d'un trait, d'après celle de la DS
static uint16_t *fine[2];
static uint32_t fine_sale[2];                           // une bande de huit rangées de la DS par bit
static uint8_t lumiere[241];

static int bord(int v, int max) { return borne((int)lroundf((float)v * K), 0, max); }
int tako_bande_haut(int b, int h) { return b >= TAKO_BANDES ? h : b <= 0 ? 0 : (h * b + TAKO_BANDES / 2) / TAKO_BANDES; }

static void salir(int e, int y0, int y1)                // les rangées fines y0 à y1 - 1
{
    if (y0 >= y1) return;
    int b = borne(y0 * TAKO_BANDES / haute - 1, 0, TAKO_BANDES - 1);
    while (tako_bande_haut(b + 1, haute) <= y0) b++;
    for (; b < TAKO_BANDES && tako_bande_haut(b, haute) < y1; b++) fine_sale[e] |= 1u << b;
}

// La découpe d'une vue, et de quoi passer d'une place (1/64 de point) à un pixel fin.
typedef struct { uint16_t *image; int x0, y0, x1, y1, teinte; float ox, oy, z, gras; } plume_t;
static bool plume(const vue_t *V, plume_t *S)
{
    const float u = K / 1024.f;
    *S = (plume_t){ .image = fine[V->ecran], .x0 = bord(V->x0, large), .y0 = bord(V->y0, haute), .x1 = bord(V->x1, large), .y1 = V->y1 >= ECRAN_H ? haute : bord(V->y1, haute),
                    .teinte = V->teinte, .ox = (float)V->x * u, .oy = (float)V->y * u, .z = (float)V->z * u, .gras = (float)V->gras / 256.f * gras_fin };
    return S->image && S->x0 < S->x1 && S->y0 < S->y1;
}

// La demi-épaisseur d'un trait de ce gris (0,56 à 0,84 de celle du crayon), en pixels fins.
static float demi(const plume_t *S, float gris) { return S->gras * (0.28f + 0.14f * gris / 240.f); }

typedef struct { float plein, periode, depart; } fins_tirets_t;

// De A à B : tout ce qui est à moins d'une demi-épaisseur du segment. Deux segments qui se suivent se recouvrent d'un rond : le coin est fait.
// `s` : la place de A le long du trait (les tirets).
static void segment(const plume_t *S, float ax, float ay, float ga, float bx, float by, float gb, float epais, float s, const fins_tirets_t *T)
{
    const float clair = fmaxf(ga, gb); if (clair <= 8.f) return;
    const float R = demi(S, clair) * epais + 0.5f, R2 = R * R, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, inv = l2 > 0.f ? 1.f / l2 : 0.f, l = sqrtf(l2);
    const float gauche = fminf(ax, bx) - R, droite = fmaxf(ax, bx) + R, w = fabsf(dy) > 0.01f ? R * l / fabsf(dy) : 1e9f;
    const int j0 = maxi((int)floorf(fminf(ay, by) - R), S->y0), j1 = mini((int)ceilf(fmaxf(ay, by) + R), S->y1);
    const bool uni = ga == gb; const int c = lumiere[borne((int)(ga + 0.5f), 0, 240)], teinte = S->teinte;
    for (int j = j0; j < j1; j++)
    {
        const float py = (float)j + 0.5f - ay; float g = gauche, d = droite;
        if (w < 1e8f) { const float xc = ax + dx * fminf(fmaxf(py / dy, 0.f), 1.f); g = fmaxf(g, xc - w); d = fminf(d, xc + w); }
        const int i0 = maxi((int)floorf(g), S->x0), i1 = mini((int)ceilf(d), S->x1); uint16_t *p = S->image + (size_t)j * (size_t)large;
        for (int i = i0; i < i1; i++)
        {
            const float px = (float)i + 0.5f - ax, t = fminf(fmaxf((px * dx + py * dy) * inv, 0.f), 1.f), ex = px - t * dx, ey = py - t * dy, dd = ex * ex + ey * ey;
            if (dd >= R2) continue;
            float k = sqrtf(dd); int v = c;
            if (uni) k = R - k;
            else { const float gris = ga + (gb - ga) * t; if (gris <= 8.f) continue; k = demi(S, gris) * epais + 0.5f - k; v = lumiere[borne((int)(gris + 0.5f), 0, 240)]; }
            if (T) { float q = fmodf(s + t * l - T->depart, T->periode); if (q < 0.f) q += T->periode; k = fminf(k, fminf(q, T->plein - q) + 0.5f); }
            if (k <= 0.f) continue;
            if (k < 1.f) v = (int)((float)v * k + 0.5f);
            const uint16_t encre = ENCRE_DE(v, teinte); if (p[i] < encre) p[i] = encre;
        }
    }
}

// Un trait qu'on suit : où il en est, et de quoi en faire des segments.
typedef struct { const plume_t *S; const fins_tirets_t *T; float x, y, g, s, epais; float haut, bas; } main_t;
static void aller(main_t *M, float x, float y, float g)
{
    segment(M->S, M->x, M->y, M->g, x, y, g, M->epais, M->s, M->T);
    M->s += hypotf(x - M->x, y - M->y); M->x = x; M->y = y; M->g = g; M->haut = fminf(M->haut, y); M->bas = fmaxf(M->bas, y);
}
static void courber(main_t *M, float cx, float cy, float gc, float x, float y, float g)
{   // une parabole tirée par (cx, cy) : juste assez de morceaux pour un dixième de pixel fin
    const float ax = M->x, ay = M->y, ga = M->g, e = hypotf(ax - 2.f * cx + x, ay - 2.f * cy + y); const int n = borne((int)ceilf(sqrtf(e * 2.5f)), 1, 16);
    for (int i = 1; i <= n; i++) { const float t = (float)i / (float)n, u = 1.f - t, a = u * u, b = 2.f * u * t, c = t * t; aller(M, a * ax + b * cx + c * x, a * ay + b * cy + c * y, a * ga + b * gc + c * g); }
}

void fin_suivre(const vue_t *V, const pt_t *P, int n, const uint8_t *gris, int de, int a, int e, const tirets_t *T)
{
    plume_t S; if (!plume(V, &S) || (!gris && maxi(de, a) <= 8)) return;
    #define X(i) (S.ox + (float)P[i].x * S.z)
    #define Y(i) (S.oy + (float)P[i].y * S.z)
    float total = 0.f, su = 0.f; const float neuf = 9.f * 64.f * S.z;        // au-delà de neuf points, un segment est une vraie droite
    if (!gris && de != a) for (int i = 1; i < n; i++) total += hypotf(X(i) - X(i - 1), Y(i) - Y(i - 1));
    #define GRIS_ICI(i, s) (gris ? (float)gris[i] : total > 0.f ? (float)de + (float)(a - de) * (s) / total : (float)de)
    const fins_tirets_t F = T ? (fins_tirets_t){ (float)T->plein * S.z, (float)(T->plein + T->vide) * S.z, (float)T->depart * S.z } : (fins_tirets_t){ 0 };
    main_t M = { .S = &S, .T = T && F.periode > 0.f ? &F : 0, .x = X(0), .y = Y(0), .g = (float)borne((int)GRIS_ICI(0, 0.f), 0, 240), .epais = (float)e / 256.f, .haut = Y(0), .bas = Y(0) };
    if (n == 1) aller(&M, M.x, M.y, M.g);
    for (int i = 1; i < n; i++)
    {
        const float x = X(i), y = Y(i), d1 = hypotf(x - X(i - 1), y - Y(i - 1)); su += d1;
        const float g = fminf(GRIS_ICI(i, su), 240.f);
        if (i + 1 < n && d1 > 0.f && d1 < neuf)
        {   // entre deux morceaux courts qui tournent peu : une courbe, jusqu'au milieu du suivant ; un vrai angle reste un angle
            const float u = X(i + 1), v = Y(i + 1), d2 = hypotf(u - x, v - y);
            if (d2 > 0.f && d2 < neuf && ((x - X(i - 1)) * (u - x) + (y - Y(i - 1)) * (v - y)) > 0.72f * d1 * d2)
            { courber(&M, x, y, g, (x + u) / 2.f, (y + v) / 2.f, (g + fminf(GRIS_ICI(i + 1, su + d2), 240.f)) / 2.f); continue; }
        }
        aller(&M, x, y, g);
    }
    const float m = demi(&S, 240.f) * M.epais + 1.5f; salir(V->ecran, maxi((int)floorf(M.haut - m), S.y0), mini((int)ceilf(M.bas + m), S.y1));
    #undef X
    #undef Y
    #undef GRIS_ICI
}

// Un pavé aux coins ronds, son milieu, ses demi-côtés et le rayon de ses coins en pixels fins ; un grain est un pavé tout en coins.
static void pave(const plume_t *S, int e, float x, float y, float l, float h, float r, int gris)
{
    const int i0 = maxi((int)floorf(x - l - 1.f), S->x0), i1 = mini((int)ceilf(x + l + 1.f), S->x1), j0 = maxi((int)floorf(y - h - 1.f), S->y0), j1 = mini((int)ceilf(y + h + 1.f), S->y1), c = lumiere[borne(gris, 0, 240)];
    for (int j = j0; j < j1; j++)
    {
        uint16_t *p = S->image + (size_t)j * (size_t)large; const float v = fmaxf(0.f, fabsf((float)j + 0.5f - y) - h + r);
        for (int i = i0; i < i1; i++)
        {
            const float u = fmaxf(0.f, fabsf((float)i + 0.5f - x) - l + r), k = fminf(r + 0.5f - sqrtf(u * u + v * v), 1.f); if (k <= 0.f) continue;
            const int w = (int)((float)c * k + 0.5f); const uint16_t encre = ENCRE_DE(w, S->teinte); if (p[i] < encre) p[i] = encre;
        }
    }
    salir(e, j0, j1);
}
void fin_grain(const vue_t *V, int x, int y, int gris, int r)
{
    plume_t S; if (!plume(V, &S)) return;
    const float k = S.gras * 0.52f * (float)r / 256.f; pave(&S, V->ecran, S.ox + (float)x * S.z, S.oy + (float)y * S.z, k, k, k, gris);
}
void fin_carre(const vue_t *V, int x, int y, int l, int h, int gris)
{
    plume_t S; if (!plume(V, &S)) return;
    pave(&S, V->ecran, S.ox + (float)x * S.z, S.oy + (float)y * S.z, (float)l * S.z / 2.f, (float)h * S.z / 2.f, (float)mini(l, h) * S.z * 0.16f, gris);
}

void fin_cacher(const vue_t *V, const pt_t *P, int n)
{
    plume_t S; if (!plume(V, &S)) return;
    enum { BORDS = 32 }; int haut = 32767, bas = -32768;
    for (int i = 0; i < n; i++) { haut = mini(haut, P[i].y); bas = maxi(bas, P[i].y); }
    const int j0 = maxi((int)floorf(S.oy + (float)haut * S.z), S.y0), j1 = mini((int)ceilf(S.oy + (float)bas * S.z), S.y1);
    for (int j = j0; j < j1; j++)
    {
        float X[BORDS]; int nb = 0; const float y = (float)j + 0.5f;
        for (int i = 0, k = n - 1; i < n && nb < BORDS; k = i++)
        {
            const float ya = S.oy + (float)P[k].y * S.z, yb = S.oy + (float)P[i].y * S.z; if ((ya > y) == (yb > y)) continue;
            const float x = S.ox + S.z * ((float)P[k].x + (float)(P[i].x - P[k].x) * (y - ya) / (yb - ya));
            int q = nb++; for (; q > 0 && X[q - 1] > x; q--) X[q] = X[q - 1];
            X[q] = x;
        }
        for (int k = 0; k + 1 < nb; k += 2)
        {
            const int a = maxi((int)ceilf(X[k] - 0.5f), S.x0), b = mini((int)ceilf(X[k + 1] - 0.5f), S.x1);
            if (a < b) memset(S.image + (size_t)j * (size_t)large + a, 0, (size_t)(b - a) * sizeof(uint16_t));
        }
    }
    salir(V->ecran, j0, j1);
}

void fin_vider(const vue_t *V, int x, int y, int l, int h)
{
    if (!fine[V->ecran]) return;
    const int x0 = bord(x, large), x1 = bord(x + l, large), y0 = bord(y, haute), y1 = y + h >= ECRAN_H ? haute : bord(y + h, haute);
    for (int j = y0; j < y1; j++) memset(fine[V->ecran] + (size_t)j * (size_t)large + x0, 0, (size_t)(x1 - x0) * sizeof(uint16_t));
    salir(V->ecran, y0, y1);
}

// --- Ce que lit la coque ------------------------------------------------------------------------------------------------------------

static pthread_mutex_t verrou = PTHREAD_MUTEX_INITIALIZER;
static uint32_t *publiee[2];                            // la même image en couleurs, ses bandes numérotées
static uint32_t numeros[2][TAKO_BANDES], numero;
static int pub_l, pub_h;
static tako_etat_t pub_etat;
static _Atomic uint32_t voulue;                         // la définition que demande la coque : largeur << 16 | hauteur
static uint32_t couleurs[256 << 3];
static int accent_ici;

bool ui_en_live(void);

void tako_definition(int l, int h)
{
    if (l < ECRAN_L || h < ECRAN_H || l > TAKO_LARGEUR_MAX || h > TAKO_HAUTEUR_MAX) return;
    atomic_store(&voulue, (uint32_t)l << 16 | (uint32_t)h);
}

static void definir(int l, int h)
{
    pthread_mutex_lock(&verrou);
    for (int e = 0; e < 2; e++)
    {
        free(fine[e]); free(publiee[e]);
        fine[e] = calloc((size_t)l * (size_t)h, sizeof(uint16_t)); publiee[e] = calloc((size_t)l * (size_t)h, sizeof(uint32_t));
        for (int b = 0; b < TAKO_BANDES; b++) numeros[e][b] = ++numero;
        fine_sale[e] = (1u << TAKO_BANDES) - 1;
    }
    pub_l = large = l; pub_h = haute = h;
    pthread_mutex_unlock(&verrou);
    K = (float)l / (float)ECRAN_L;
    // `gras` de toile-hd.js : 1,12 point à deux pixels par point, 0,8 à quatorze (un dessin a 1,9375 pixel de la DS par point)
    gras_fin = K * (1.12f - 0.32f * fminf(fmaxf((1.9375f * K - 2.f) / 12.f, 0.f), 1.f)) / 1.12f;
    for (int g = 0; g <= 240; g++) lumiere[g] = (uint8_t)lroundf(255.f * powf((float)g / 240.f, 0.82f));
    crayon_ou = fine[HAUT] && fine[BAS] && publiee[HAUT] && publiee[BAS] ? EN_PIXELS | EN_FIN : EN_PIXELS;
    zones_oublier(HAUT); zones_oublier(BAS);            // tout est à retracer
}

static void teindre(int accent)
{   // les teintes de la DS, sur huit bits au lieu de cinq
    for (int t = 0; t < 8; t++)
    {
        int c[3]; couleur_pleine(t, accent, c);
        for (int k = 0; k < 256; k++) couleurs[k << 3 | t] = 0xFF000000u | (uint32_t)((c[0] * k + 127) / 255) << 16 | (uint32_t)((c[1] * k + 127) / 255) << 8 | (uint32_t)((c[2] * k + 127) / 255);
    }
}

static void publier(void)
{
    if (!(crayon_ou & EN_FIN)) return;
    const tako_etat_t etat = { .accent = couleur(PAL.accent, accent_ici), .blanc = couleur(248 | ENCRE, accent_ici), .live = ui_en_live() };
    pthread_mutex_lock(&verrou);
    pub_etat = etat;
    for (int e = 0; e < 2; e++) for (int b = 0; b < TAKO_BANDES; b++)
    {
        if (!(fine_sale[e] >> b & 1)) continue;
        const size_t de = (size_t)tako_bande_haut(b, haute) * (size_t)large, a = (size_t)tako_bande_haut(b + 1, haute) * (size_t)large;
        const uint16_t *p = fine[e]; uint32_t *q = publiee[e]; bool change = false;
        for (size_t i = de; i < a; i++) { const uint32_t c = couleurs[p[i] & 2047]; change |= q[i] != c; q[i] = c; }
        if (change) numeros[e][b] = ++numero;           // ce qui se vide et se retrace pareil ne part pas
    }
    fine_sale[HAUT] = fine_sale[BAS] = 0;
    pthread_mutex_unlock(&verrou);
}

uint32_t tako_bandes(int e, uint32_t vues[TAKO_BANDES], uint32_t *pixels, int l, int h, tako_etat_t *etat)
{
    uint32_t neuves = 0;
    pthread_mutex_lock(&verrou);
    if (e >= 0 && e < 2 && publiee[e] && l == pub_l && h == pub_h)
    {
        *etat = pub_etat;
        for (int b = 0; b < TAKO_BANDES; b++)
        {
            if (vues[b] == numeros[e][b]) continue;
            const size_t de = (size_t)tako_bande_haut(b, h) * (size_t)l, a = (size_t)tako_bande_haut(b + 1, h) * (size_t)l;
            memcpy(pixels + de, publiee[e] + de, (a - de) * sizeof(uint32_t));
            vues[b] = numeros[e][b]; neuves |= 1u << b;
        }
    }
    pthread_mutex_unlock(&verrou);
    return neuves;
}

// --- Les écrans de la DS (trait/ecrans.h) ---------------------------------------------------------------------------------------------

static uint16_t *vram[2], seize[256];

void ecrans_accent(int accent)
{
    accent_ici = accent;
    for (int i = 0; i < 256; i++) seize[i] = (uint16_t)(0x8000 | couleur(i, accent));
    teindre(accent);
    ecran_salir(HAUT, 0, ECRAN_H - 1); ecran_salir(BAS, 0, ECRAN_H - 1);
    fine_sale[HAUT] = fine_sale[BAS] = (1u << TAKO_BANDES) - 1;
}

void ecrans_init(void)
{
    vram[HAUT] = bgGetGfxPtr(bgInit(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0));
    vram[BAS] = bgGetGfxPtr(bgInitSub(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0));
    ecrans_accent(ACCENT_ROSE); memset(ecran_image, 0, sizeof ecran_image); ecrans_envoyer();
}

void ecrans_envoyer(void)
{
    for (int e = 0; e < 2; e++)
    {
        for (int b = 0; b < ECRAN_H / 8; b++) if (ecran_sale[e] >> b & 1)
        {
            const bool large_ = ecran_large[e] >> b & 1; const int de = large_ ? 0 : ecran_de[e][b] * 4, a = large_ ? ECRAN_L : ecran_a[e][b] * 4;
            for (int j = b * 8; j < b * 8 + 8; j++) for (int i = de; i < a; i++) vram[e][j * 256 + i] = seize[ecran_image[e][j][i]];
        }
        ecran_sale[e] = ecran_large[e] = 0;
    }
    publier();
    const uint32_t v = atomic_load(&voulue); const int l = (int)(v >> 16), h = (int)(v & 0xFFFF);
    if (v && (l != large || h != haute)) definir(l, h);
}

#ifdef ESSAI_HOTE
// Pour les essais : l'image fine telle quelle (pieuvre/essais/fin.c).
const uint16_t *crayon_essai_image(int e, int *l, int *h) { *l = large; *h = haute; return fine[e]; }
#endif
