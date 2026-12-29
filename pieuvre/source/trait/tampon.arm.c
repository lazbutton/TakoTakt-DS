// Les tampons : voir tampon.h. Compilé en ARM.
//
// Un pixel gardé : sa clarté dans les cinq bits du haut, et le bit 0 : il cache ce qui est derrière. Pour l'apprendre, la forme se trace
// deux fois sur un coin de l'écran, remis comme il était : d'abord en noir sur du blanc (ce qu'elle cache), puis en gris sur du noir.
// Une seule image pour tous les gris : tracée au gris MOYEN, elle prend celui qu'on veut quand on la pose (un trait clair y perd un
// douzième de son épaisseur, un sombre en gagne autant). Chaque rangée gardée commence sur un mot, et des zéros la finissent : elle se lit
// quatre pixels à la fois.
#include <string.h>
#include "fin.h"
#include "tables.h"
#include "tampon.h"
#define MOYEN GRIS(11)

#define NB 48
static struct { forme_t *forme; int32_t quoi; uint16_t ou; uint8_t l, h, z; } TAMPONS[NB];
static int nb, libre;
static uint8_t IMAGES[TAMPONS_OCTETS + 4] __attribute__((aligned(4)));
typedef uint32_t __attribute__((may_alias)) mot_t;
#define LARGE(l) (((l) + 3) & ~3)
#define COIN_X 96                               // au milieu de la place d'un dessin
#define COIN_Y 56

static void apprendre(const vue_t *V, forme_t *forme, int quoi, int dx, int dy, int l, int h, uint8_t *I)
{
    static uint8_t dessous[TAMPON_AIRE] __attribute__((aligned(4)));
    uint8_t *E = &ecran_image[V->ecran][COIN_Y][COIN_X]; vue_t C = *V;
    C.x0 = COIN_X; C.y0 = COIN_Y; C.x1 = (int16_t)(COIN_X + l); C.y1 = (int16_t)(COIN_Y + h); C.teinte = 0; C.x = (COIN_X - dx) * 1024; C.y = (COIN_Y - dy) * 1024;
    for (int j = 0; j < h; j++) { memcpy(dessous + j * l, E + j * ECRAN_L, (size_t)l); memset(E + j * ECRAN_L, 0xf8, (size_t)l); }
    forme(&C, 0, 0, 0, quoi);
    const int L = LARGE(l); memset(I, 0, (size_t)(L * h));
    for (int j = 0; j < h; j++) for (int i = 0; i < l; i++) { uint8_t *p = E + j * ECRAN_L + i; I[j * L + i] = *p < 0x80; *p = 0; }
    forme(&C, 0, 0, MOYEN, quoi);
    for (int j = 0; j < h; j++) { for (int i = 0; i < l; i++) I[j * L + i] |= E[j * ECRAN_L + i] & 0xf8; memcpy(E + j * ECRAN_L, dessous + j * l, (size_t)l); }
}

#define PIXEL(p, v) do { const int w = teint[(v) >> 3 & 31]; if ((v) & 1 || *(p) < w) *(p) = (uint8_t)w; } while (0)
EN_MEMOIRE_RAPIDE __attribute__((noinline)) static void poser_rangee(const mot_t *s, uint8_t *q, int n, const uint8_t *teint)
{
    for (; n > 0; n -= 4, q += 4)
    {
        const uint32_t m = *s++; if (!m) continue;
        if (m & 0xff) PIXEL(q, m);
        if (m & 0xff00) PIXEL(q + 1, m >> 8);
        if (m & 0xff0000) PIXEL(q + 2, m >> 16);
        if (m >> 24) PIXEL(q + 3, m >> 24);
    }
}

#ifdef CRAYON_FIN
// L'image fine n'a pas de tampons : la forme s'y trace, à sa vraie place. Celle de la DS s'apprend et se pose sans y toucher.
static void tampon_pixels(const vue_t *V, forme_t *forme, int quoi, int x, int y, int gris, boite_t B);
void tampon(const vue_t *V, forme_t *forme, int quoi, int x, int y, int gris, boite_t B)
{
    const int ou = crayon_ou;
    if (gris > 8) FIN_SEUL(forme(V, x, y, mini(gris, 240), quoi));
    if (ou & EN_PIXELS) { crayon_ou = EN_PIXELS; tampon_pixels(V, forme, quoi, x, y, gris, B); crayon_ou = ou; }
}
#define tampon tampon_pixels           // (déclarée static plus haut)
#endif

void tampon(const vue_t *V, forme_t *forme, int quoi, int x, int y, int gris, boite_t B)
{
    gris = borne(gris, 0, 240); if (gris <= 8 || V->x0 >= V->x1 || V->y0 >= V->y1) return;
    const int dx = (B.x0 * V->z) >> 10, dy = (B.y0 * V->z) >> 10, l = mini(((B.x1 * V->z + 1023) >> 10) + 1 - dx, TAMPON_L_MAX), h = mini(((B.y1 * V->z + 1023) >> 10) + 1 - dy, mini(TAMPON_H_MAX, TAMPON_AIRE / l));
    int k = 0;
    while (k < nb && (TAMPONS[k].forme != forme || TAMPONS[k].quoi != quoi || TAMPONS[k].z != V->z)) k++;
    if (k == nb)
    {
        if (nb == NB || libre + LARGE(l) * h > TAMPONS_OCTETS) nb = libre = k = 0;
        apprendre(V, forme, quoi, dx, dy, l, h, IMAGES + libre);
        TAMPONS[k].forme = forme; TAMPONS[k].quoi = quoi; TAMPONS[k].z = V->z; TAMPONS[k].ou = (uint16_t)libre; TAMPONS[k].l = (uint8_t)l; TAMPONS[k].h = (uint8_t)h; libre += LARGE(l) * h; nb = k + 1;
    }
    const int X = ((V->x + x * V->z + 512) >> 10) + dx, Y = ((V->y + y * V->z + 512) >> 10) + dy, a = maxi(V->x0 - X, 0), b = mini(V->x1 - X, l), c = maxi(V->y0 - Y, 0), d = mini(V->y1 - Y, h), teinte = V->teinte;
    if (a >= b || c >= d) return;
    uint8_t teint[32]; const int part = T_CLARTE[gris] * 256 / T_CLARTE[MOYEN];
    for (int i = 0; i < 32; i++) { const int v = mini((i * part + 128) >> 8, 31); teint[i] = (uint8_t)(v ? v << 3 | teinte : 0); }
    const uint8_t *I = IMAGES + TAMPONS[k].ou + c * LARGE(l); uint8_t *p = &ecran_image[V->ecran][Y + c][0] + X;
    for (int j = c; j < d; j++, I += LARGE(l), p += ECRAN_L)
    {
        if (a || b < l) { for (int i = a; i < b; i++) if (I[i]) PIXEL(p + i, I[i]); continue; }
        poser_rangee((const mot_t *)I, p, l, teint);
    }
    ecran_salir_de(V->ecran, Y + c, Y + d - 1, V->x0, V->x1);
}
