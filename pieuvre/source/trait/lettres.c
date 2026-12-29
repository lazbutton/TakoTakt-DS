// Les lettres : voir lettres.h.
#include <string.h>
#include "fin.h"
#include "lettres.h"
#include "lettres_images.h"
#include "tables.h"

// Un signe : son rang dans les images. 0 à 63 : l'ASCII de l'espace à « _ » ; puis le m d'un accord, ×, ∞ et le point du milieu.
enum { S_M = 64, S_FOIS, S_INFINI, S_POINT, NB_SIGNES, S_FIN = 255 };
#define TEXTE_MAX 48                         // plus long que l'écran ne peut montrer

// --- Réduire ------------------------------------------------------------------------------------------------------------------------

// Le Latin-1 et le latin étendu A sans leurs accents, comme `normalize('NFD')` puis les capitales ; « ? » : aucun signe proche.
static const char SANS_ACCENT[] =
    "AAAAAA#CEEEEIIII?NOOOOO??UUUUY?$AAAAAA#CEEEEIIII?NOOOOO??UUUUY?Y"        // C0 à FF (# : Æ, $ : ß)
    "AAAAAACCCCCCCCDD??EEEEEEEEEEGGGGGGGGHH??IIIIIIIIII??JJKK?LLLLLL??"       // 100 à 17F (& : Œ)
    "??NNNNNN???OOOOOO&&RRRRRRSSSSSSSSTTTT??UUUUUUUUUUUUWWYYYZZZZZZS";

static int proche(uint32_t u)
{
    switch (u)
    {
        case 0x2019: case 0x2018: case 0x201C: case 0x201D: return '\'' - 32;
        case 0xAB: return '<' - 32;
        case 0xBB: return '>' - 32;
        case 0x2013: case 0x2014: case '_': return '-' - 32;
        case 0x2026: return '.' - 32;
        case '[': case '{': return '(' - 32;
        case ']': case '}': return ')' - 32;
        case ';': return ',' - 32;
        case '*': case 0xD7: return S_FOIS;
        case 0x266F: return '#' - 32;
        case 0x266D: return 'B' - 32;
        case 0x221E: return S_INFINI;
        case 0xB7: return S_POINT;
        case '"': case '$': case '=': case '@': case '\\': case '^': return '?' - 32;
    }
    return -1;
}

// Un caractère UTF-8 ; un octet abîmé compte pour un signe inconnu.
static uint32_t lire(const uint8_t **p)
{
    uint32_t c = *(*p)++; int n = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : c >= 0xC0 ? 1 : 0;
    if (c >= 0x80 && !n) return 0xFFFD;
    if (n) c &= 0x3Fu >> n;
    while (n--) { if ((**p & 0xC0) != 0x80) return 0xFFFD; c = c << 6 | (*(*p)++ & 0x3Fu); }
    return c;
}

// Le texte en signes, S_FIN au bout. `fin` : en grand, le m d'un accord reste petit (si tout le reste est déjà en capitales).
static int reduire(uint8_t *vers, const char *s, bool fin)
{
    const uint8_t *p = (const uint8_t *)s; int n = 0; bool tel = fin;
    if (fin) for (const uint8_t *q = p; *q && tel; ) { uint32_t u = lire(&q); tel = (u >= 32 && u <= 'Z') || u == 'm' || u == 0xD7; }
    while (*p && n < TEXTE_MAX - 3)
    {
        uint32_t u = *p; int k;
        if ((u >= '0' && u <= '9') || (u >= 'A' && u <= 'Z') || u == ' ') { p++; vers[n++] = (uint8_t)(u - 32); continue; }      // presque tous
        u = lire(&p);
        if (u >= 0x300 && u < 0x370) continue;                       // un accent posé à part
        if (tel && u == 'm') { vers[n++] = S_M; continue; }
        if (u >= 'a' && u <= 'z') u -= 32;
        if ((k = proche(u)) >= 0) { vers[n++] = (uint8_t)k; continue; }
        if (u >= 32 && u < 96) { vers[n++] = (uint8_t)(u - 32); continue; }
        char c = u >= 0xC0 && u < 0x180 ? SANS_ACCENT[u - 0xC0] : '?';
        if (c == '#') { vers[n++] = 'A' - 32; c = 'E'; } else if (c == '&') { vers[n++] = 'O' - 32; c = 'E'; } else if (c == '$') { vers[n++] = 'S' - 32; c = 'S'; }
        vers[n++] = (uint8_t)(c - 32);
    }
    vers[n] = S_FIN; return n;
}

// --- Les traits d'une grande lettre (`signe` de lettres.js) -------------------------------------------------------------------------

int ecart_fin(int r) { return r <= 2 ? 2 : r <= 5 ? 3 : 4; }
static int arrondi(int v) { return (v + 2) >> 2; }                                              // des quarts

static int large_fin(int c, int r)
{
    int X = 2 * r;
    switch (c)
    {
        case S_M: default: return X + 1;
        case ' ' - 32: return r + 1;
        case '1' - 32: return maxi(2, arrondi(3 * r)) + 1;
        case '-' - 32: return maxi(3, r) + 1;
        case '+' - 32: return 2 * maxi(2, 2 * ((r + 1) / 2)) + 1;
        case '/' - 32: case S_FOIS: return r + 1;
        case 'E' - 32: case 'F' - 32: case 'L' - 32: return X;
        case 'I' - 32: case ':' - 32: case '.' - 32: case ',' - 32: case '!' - 32: case '\'' - 32: case S_POINT: return 1;
        case 'M' - 32: case 'W' - 32: case '>' - 32: case '<' - 32: return X + 3;
        case S_INFINI: return 2 * X + 1;
        case '(' - 32: case ')' - 32: return (r + 1) / 2 + 1;
    }
}

// La plume qui suit une lettre : `va` y pose un point, `leve` la trace et en commence une autre.
// `serre` : pour les petites capitales, la même lettre de rayon 3, ramenée à sa case (en 1/256, de large ; un tiers, de haut).
typedef struct { const vue_t *V; int x, y, gris, r, n, serre; } main_t;
static pt_t LIGNE[2 * ARC_POINTS];
static void va(main_t *M, int x, int y) { LIGNE[M->n++] = pt(x, y); }
static void leve(main_t *M)
{
    for (int i = 0; i < M->n; i++) { int x = LIGNE[i].x, y = LIGNE[i].y; if (M->serre) { x = (x * M->serre + 128) >> 8; y = (y * 341 + 512) >> 10; } LIGNE[i] = pt(M->x + x, M->y + y); }
    if (M->n) trait_epais(M->V, LIGNE, M->n, M->gris, M->serre ? PART(0.94) : 256);
    M->n = 0;
}
// Un arc du cercle du haut (cy = r) ou du bas (cy = 3r), les angles en tours
static void tourne(main_t *M, int cx, int cy, int rx, int ry, int de, int a) { M->n += arc(LIGNE + M->n, cx, cy, rx, ry, de, a, 0); }

#ifdef __clang__
#define RARE
#else
#define RARE __attribute__((optimize("Os")))      // on ne trace que les plus grandes : la place compte plus que le temps
#endif
RARE static void tracer(main_t *M, int c)
{
    const int r = M->r, R = PT(1) * r, X = 2 * R, Y = 4 * R, m = 2 * R, b = 3 * R, U = PT(1);
    // les bouts ouverts s'arrêtent sur un point : asin(1 / r), en tours, r de 2 à 10
    static const uint16_t OUVERT[9] = { 5461, 3545, 2636, 2100, 1747, 1495, 1307, 1161, 1045 };
    const int q = OUVERT[borne(r, 2, 10) - 2], T0 = 0, T1 = TOUR(0.25), T2 = TOUR(0.5), T3 = TOUR(0.75), T4 = TOUR(1);
    #define D(x0, y0, x1, y1) do { va(M, x0, y0); va(M, x1, y1); leve(M); } while (0)            // une droite toute seule
    #define A(cy, de, a) tourne(M, R, cy, R, R, de, a)
    #define VENU(y0, y1) do { va(M, 0, y0); va(M, R, y0); tourne(M, R, ((y0) + (y1)) / 2, R, ((y1) - (y0)) / 2, T0, T2); va(M, 0, y1); leve(M); } while (0)
    #define P(x, y) va(M, x, y)
    switch (c < 64 ? c + 32 : c + 64)
    {
        case '0': case 'O': A(R, T3, T4 + T1); A(b, T1, T3); P(0, R); break;
        case 'Q': A(R, T3, T4 + T1); A(b, T1, T3); P(0, R); leve(M); D(R, b, X, Y); break;
        case '1': { int h = maxi(2, arrondi(3 * r)) * U; P(0, h); P(h, 0); P(h, Y); break; }
        case '2': A(R, T3, T4 + 23096); P(0, Y); P(X, Y); break;                                 // la droite quitte la boucle en tangente
        case '3': P(0, 0); P(X, 0); P(R, m); A(b, T0, T3 - q); break;
        case '4': { int s = ((29 * r + 10) / 20) * U; P(s, Y); P(s, 0); P(0, 2 * s); P(X, 2 * s); break; }
        case '5': P(X - (r > 2 ? U : 0), 0); P(0, 0); P(0, m); P(R, m); A(b, T0, T3 - q); break;
        case '6': A(R, T4 + T1 - q, T3); P(0, b); leve(M); A(b, T0, T4); break;
        case '7': P(0, 0); P(X, 0); P(((r + 1) / 2) * U, Y); break;
        case '8': A(R, T0, T4); leve(M); A(b, T0, T4); break;
        case '9': A(R, T0, T4); leve(M); P(X, R); A(b, T1, T3 - q); break;
        case '-': P(0, m); P(maxi(3, r) * U, m); break;
        case '+': { int h = maxi(2, 2 * ((r + 1) / 2)) * U; D(0, m, 2 * h, m); D(h, m - h, h, m + h); break; }
        case '/': P(R, 0); P(0, Y); break;
        case 'A': P(0, Y); P(0, R); A(R, T3, T4 + T1); P(X, Y); leve(M); D(0, m + U, X, m + U); break;
        case 'B': D(0, 0, 0, Y); VENU(0, m); VENU(m, Y); break;
        case 'C': A(R, T4 + T1 - q, T3); A(b, T3, T1 + q); break;
        case 'D': P(0, 0); P(R, 0); A(R, T0, T1); A(b, T1, T2); P(0, Y); P(0, 0); break;
        case 'E': P(X - U, 0); P(0, 0); P(0, Y); P(X - U, Y); leve(M); D(0, m, X - 2 * U, m); break;
        case 'F': P(X - U, 0); P(0, 0); P(0, Y); leve(M); D(0, m, X - 2 * U, m); break;
        case 'G': A(R, T4 + T1 - q, T3); A(b, T3, T1); P(X, m); P(R, m); break;
        case 'H': D(0, 0, 0, Y); D(X, 0, X, Y); D(0, m, X, m); break;
        case 'I': D(0, 0, 0, Y); break;
        case 'J': P(X, 0); P(X, b); A(b, T1, T3 - q); break;
        case 'K': D(0, 0, 0, Y); D(X, 0, 0, m + U); D(U, m, X, Y); break;
        case 'L': P(0, 0); P(0, Y); P(X - U, Y); break;
        case 'M': P(0, Y); P(0, 0); P(R + U, m); P(X + 2 * U, 0); P(X + 2 * U, Y); break;
        case 'N': P(0, Y); P(0, 0); P(X, Y); P(X, 0); break;
        case 'P': D(0, 0, 0, Y); VENU(0, m + U); break;
        case 'R': D(0, 0, 0, Y); VENU(0, m); D(R, m, X, Y); break;
        case 'S': A(R, T4 + T1 - q, T2); A(b, T0, T3 - q); break;
        case 'T': D(0, 0, X, 0); D(R, 0, R, Y); break;
        case 'U': P(0, 0); P(0, b); A(b, T3, T1); P(X, 0); break;
        case 'V': P(0, 0); P(R, Y); P(X, 0); break;
        case 'W': P(0, 0); P(R / 2 + U / 2, Y); P(R + U, m); P(X + U + U / 2 - R / 2, Y); P(X + 2 * U, 0); break;
        case 'X': D(0, 0, X, Y); D(X, 0, 0, Y); break;
        case 'Y': P(0, 0); P(R, m); P(X, 0); leve(M); D(R, m, R, Y); break;
        case 'Z': P(0, 0); P(X, 0); P(0, Y); P(X, Y); break;
        case S_M + 64: P(0, Y); P(0, m); P(R, m); P(R, Y); leve(M); P(R, m); P(X, m); P(X, Y); break;
        case ':': P(0, R); leve(M); P(0, b); break;
        case '.': case ',': P(0, Y); break;
        case '%': { int u = maxi(1, (r + 1) / 2) * U; D(X, 0, 0, Y); tourne(M, u, u, u, u, T0, T4); leve(M); tourne(M, X - u, Y - u, u, u, T0, T4); break; }
        case '#': { int u = maxi(1, (r + 1) / 2) * U; D(u, R, u, b); D(X - u, R, X - u, b); D(0, m - u, X, m - u); D(0, m + u, X, m + u); break; }
        case S_FOIS + 64: D(0, b - R, R, b); D(R, b - R, 0, b); break;
        case '!': D(0, 0, 0, b); P(0, Y); break;
        case '\'': D(0, 0, 0, R); break;
        case '>': case '<': { int L = X + 2 * U, p = (R * 243) >> 8, d = c == '>' - 32; D(0, m, L, m); P(d ? L - p : p, m - p); P(d ? L : 0, m); P(d ? L - p : p, m + p); break; }
        case S_POINT + 64: P(0, m); break;
        case S_INFINI + 64: for (int i = 0; i <= 48; i++) P(X + ((X * sinus(i * 65536 / 48)) >> 14), m - ((((R * 205) >> 8) * sinus(i * 131072 / 48)) >> 14)); break;
        case '(': { int h = ((r + 1) / 2) * U; P(h, 0); P(0, R); P(0, b); P(h, Y); break; }
        case ')': { int h = ((r + 1) / 2) * U; P(0, 0); P(h, R); P(h, b); P(0, Y); break; }
        case '&': P(X, Y); P(U, R); tourne(M, R, R / 2 + U / 2, R - U, R / 2 + U / 2, T3, T4 + T1); P(0, b); A(b, T3, T1); break;
        default: A(R, T3, T4 + T2); P(R, b); leve(M); P(R, Y); break;                            // « ? »
    }
    leve(M);
    #undef D
    #undef A
    #undef P
    #undef VENU
}

// --- Écrire -------------------------------------------------------------------------------------------------------------------------

static int large_signe(int r, int c) { return r ? large_fin(c, r) : LETTRES[MOT_10].large[c]; }
static int largeur_signes(int r, const uint8_t *s, int ecart) { int l = -ecart; for (; *s != S_FIN; s++) l += large_signe(r, *s) + ecart; return l; }

// Ce que vaut chacun des seize niveaux d'une image, pour ce gris et cette teinte : la distance, moins ce que perd un trait plus sombre.
static void niveaux(uint8_t T[16], const jeu_lettres_t *J, int gris, int teinte)
{
    gris = borne(gris, 0, 240); int moins = (J->perd * (240 - gris)) >> 8, clair = T_CLARTE[gris];             // en 1/256 de niveau
    for (int i = 1; i < 16; i++)
    {
        int k = borne(((i * 256 - moins) * LETTRES_NIVEAU) >> 12, 0, 256);
        int o = (((clair * k) >> 8) + 4) & 0xf8; T[i] = o ? (uint8_t)(o | teinte) : 0;
    }
    T[0] = 0;
}

#ifdef CRAYON_FIN
// Un signe sur l'image fine : tracé, à la place où son image se pose. `x` et `y` : dans la vue ; r : 0 pour les petites capitales.
static void signe_fin(const vue_t *V, int r, int c, int x, int y, int gris)
{
    const int l = large_fin(c, 3);
    main_t M = { .V = V, .x = x, .y = y, .gris = gris, .r = r ? r : 3, .serre = r ? 0 : l > 1 ? (large_signe(0, c) - 1) * 256 / (l - 1) : 256 };
    tracer(&M, c);
}
// Une lettre de l'interface : x en 1/16 de pixel, y en pixels. Sa case est posée comme outils/lettres.mjs la pose (MOT_7 : un quart de pixel plus haut).
static void lettre_fine(const vue_t *V, const jeu_lettres_t *J, int c, int x, int y, int gris)
{
    const int d = J->z == 24 ? -256 : 0; vue_t F = vue_zoom(V->ecran, 0, 0, J->z);
    F.x += x * 64 + d; F.y += y * 1024 + d; F.x0 = V->x0; F.y0 = V->y0; F.x1 = V->x1; F.y1 = V->y1; F.teinte = V->teinte;
    signe_fin(&F, J->r, c, 0, 0, gris);
}
#endif

int mot(const vue_t *V, int taille, int x, int y, const char *s, int gris, int cote)
{
    const jeu_lettres_t *J = &LETTRES[taille]; uint8_t S[TEXTE_MAX], T[16]; reduire(S, s, J->r != 0);
    const int e = J->r ? ecart_fin(J->r) : 1, l = largeur_signes(J->r, S, e) * J->z * 4;
    if (l < 0) return 0;
    if (cote == MILIEU) x -= l / 2; else if (cote == DROITE) x -= l;
    x = ((x + PX(0.5)) >> 6) * 16; y = (y + PX(0.5)) >> 6;                          // au pixel ; puis en 1/16, pour la suite du mot
    niveaux(T, J, gris, V->teinte);
    for (const uint8_t *p = S; *p != S_FIN; p++)
    {
        int phase = J->phases == 2 && (x & 8), ou = J->ou[*p + (phase ? NB_SIGNES : 0)];
        if (ou != 0xffff) { FIN_SEUL(lettre_fine(V, J, *p, x, y, gris)); poser_lettre(V, J->images + ou, x >> 4, y, T); }
        x += (J->large[*p] + e) * J->z;
    }
    return l;
}
int largeur_mot(int taille, const char *s)
{
    const jeu_lettres_t *J = &LETTRES[taille]; uint8_t S[TEXTE_MAX]; reduire(S, s, J->r != 0);
    return maxi(0, largeur_signes(J->r, S, J->r ? ecart_fin(J->r) : 1) * J->z * 4);
}
int mot_barre(const vue_t *V, int taille, int x, int y, const char *s, int gris, int cote)
{
    int z = LETTRES[taille].z, l = mot(V, taille, x, y, s, gris, cote);
    x = (x - (cote == MILIEU ? l / 2 : cote == DROITE ? l : 0) + PX(0.5)) & ~63;
    vue_t F = vue_gras(V, z * 8); ligne(&F, x - PX(2), y + z * 10, x + l + PX(2), y + z * 10, CLAIR); return l;       // à 2,5 points
}

static int ecrire_signes(const vue_t *V, int r, int x, int y, const uint8_t *S, int gris, int e)
{
    if (gris <= 8) return largeur_signes(r, S, e);
    int debut = x, jeu = V->z != 31 ? -1 : r == 0 ? 4 : r <= 4 ? 3 + r : -1; uint8_t T[16];
    if (jeu >= 0) niveaux(T, &LETTRES[jeu], gris, V->teinte);
    main_t M = { .V = V, .y = y, .gris = gris, .r = r ? r : 3 };
    // une image se pose au pixel le plus proche : le coin de la case, sans le demi-point du milieu
    const int ox = V->x - V->z * 32 + 512, oy = V->y - V->z * 32 + 512;
    for (; *S != S_FIN; S++)
    {
        if (jeu >= 0) { int ou = LETTRES[jeu].ou[*S]; if (ou != 0xffff) { FIN_SEUL(signe_fin(V, r, *S, x, y, gris)); poser_lettre(V, LETTRES[jeu].images + ou, (ox + x * V->z) >> 10, (oy + y * V->z) >> 10, T); } }
        else if (*S)
        {
            int l = large_fin(*S, 3); M.x = x; M.serre = r ? 0 : l > 1 ? (large_signe(0, *S) - 1) * 256 / (l - 1) : 256;
            tracer(&M, *S);
        }
        x += (large_signe(r, *S) + e) * PT(1);
    }
    return (x - debut) / PT(1) - e;
}
int texte_ecart(const vue_t *V, int r, int x, int y, const char *s, int gris, int ecart) { uint8_t S[TEXTE_MAX]; reduire(S, s, r != 0); return ecrire_signes(V, r, x, y, S, gris, ecart); }
int texte(const vue_t *V, int r, int x, int y, const char *s, int gris) { return texte_ecart(V, r, x, y, s, gris, r ? ecart_fin(r) : 1); }
int largeur_ecart(int r, const char *s, int ecart) { uint8_t S[TEXTE_MAX]; reduire(S, s, r != 0); return largeur_signes(r, S, ecart); }
int largeur_texte(int r, const char *s) { return largeur_ecart(r, s, r ? ecart_fin(r) : 1); }
int texte_a_droite(const vue_t *V, int r, int x, int y, const char *s, int gris) { return texte(V, r, x - (largeur_texte(r, s) - 1) * PT(1), y, s, gris); }
int texte_au_centre(const vue_t *V, int r, int x, int y, const char *s, int gris)
{   // au point entier, comme dans lettres.js : x - (l - 1) / 2, arrondi
    return texte(V, r, (x - (largeur_texte(r, s) - 1) * PT(0.5) + 32) & ~63, y, s, gris);
}

// --- Raccourcir ---------------------------------------------------------------------------------------------------------------------

// Des signes au texte (pour rendre un nom raccourci : il ne garde que ce qui s'affichera)
static void vers_texte(char *vers, int taille, const uint8_t *S, int n)
{
    int k = 0;
    while (n > 0 && S[n - 1] == 0) n--;
    for (int i = 0; i < n; i++)
    {
        static const char AUTRES[4][4] = { "m", "\xC3\x97", "\xE2\x88\x9E", "\xC2\xB7" };
        if (S[i] < 64) { if (k + 1 < taille) vers[k++] = (char)(S[i] + 32); }
        else { int l = (int)strlen(AUTRES[S[i] - 64]); if (k + l < taille) { memcpy(vers + k, AUTRES[S[i] - 64], (size_t)l); k += l; } }
    }
    vers[k] = 0;
}
static int sans_bords(uint8_t *S, int n)
{
    int d = 0; while (n > 0 && S[n - 1] == 0) n--;
    while (d < n && S[d] == 0) d++;
    memmove(S, S + d, (size_t)(n - d)); n -= d; S[n] = S_FIN; return n;
}
static int large_n(const uint8_t *S, int n) { int l = -1; for (int i = 0; i < n; i++) l += LETTRES[MOT_10].large[S[i]] + 1; return l; }
static int bref_signes(const uint8_t *S, int n, int l)
{
    while (large_n(S, n) > l) { int k = n - 1; while (k > 0 && S[k] != 0) k--; if (k <= 0) break; n = k; }
    while (n > 1 && large_n(S, n) > l) n--;
    return n;
}
void bref(char *vers, int taille, const char *nom, int l)
{
    uint8_t S[TEXTE_MAX]; int n = sans_bords(S, reduire(S, nom, false)); vers_texte(vers, taille, S, bref_signes(S, n, l));
}
void court(char *vers, int taille, const char *nom, int n)
{
    uint8_t S[TEXTE_MAX]; int k = sans_bords(S, reduire(S, nom, false));
    if (k > n) { int p = 0; while (p < k && S[p] != '(' - 32) p++; if (p < k) { while (p > 0 && S[p - 1] == 0) p--; if (p) k = p; } }
    if (k > n)
    {   // au dernier mot entier (un espace ou un tiret), s'il en reste plus de deux signes
        int f = n + 1; while (f > 0 && S[f - 1] != 0 && S[f - 1] != '-' - 32) f--;
        while (f > 0 && (S[f - 1] == 0 || S[f - 1] == '-' - 32)) f--;
        k = f > 2 ? f : n;
    }
    vers_texte(vers, taille, S, k);
}
char *nombre(char *vers, int v, bool signe)
{
    char t[12]; int n = 0, k = 0; unsigned u = v < 0 ? 0u - (unsigned)v : (unsigned)v;
    do t[n++] = (char)('0' + u % 10); while (u /= 10);
    if (v < 0) vers[k++] = '-'; else if (signe && v > 0) vers[k++] = '+';
    while (n) vers[k++] = t[--n];
    vers[k] = 0; return vers;
}
int texte_au_plus_grand(const vue_t *V, int x, int y, const char *nom, int l, int gris, int ecart)
{
    uint8_t S[TEXTE_MAX]; int n = sans_bords(S, reduire(S, nom, true));
    if (largeur_signes(3, S, ecart) <= l) { ecrire_signes(V, 3, x, y, S, gris, ecart); return 3; }
    if (largeur_signes(2, S, 2) <= l) { ecrire_signes(V, 2, x, y, S, gris, 2); return 2; }
    n = sans_bords(S, reduire(S, nom, false)); int k = bref_signes(S, n, l); uint8_t c = S[k];
    S[k] = S_FIN; ecrire_signes(V, 0, x, y, S, gris, 1); S[k] = c;
    if (k < n && c == 0) { n = sans_bords(S + k, n - k); S[k + bref_signes(S + k, n, l)] = S_FIN; ecrire_signes(V, 0, x, y + PT(8), S + k, gris, 1); }
    return 0;
}
