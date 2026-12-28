// Les vues, et les formes toutes faites : voir trait.h.
#include "trait.h"

void (*dessin_pause)(void);

// L'épaisseur d'un trait de dessin (`gras` de toile-hd.js) : 1,12 point, à deux pixels par point et en dessous.
#define GRAS_DESSIN(z) ((uint16_t)((287 * (z) + 8) >> 4))

vue_t vue_interface(int ecran) { return (vue_t){ .x1 = ECRAN_L, .y1 = ECRAN_H, .gras = GRAS_DESSIN(32), .z = 16, .ecran = (uint8_t)ecran }; }
vue_t vue_zoom(int ecran, int x, int y, int z)
{   // une place entière est le milieu d'un point : un demi-point de décalage
    return (vue_t){ .x = x * 1024 + z * 32, .y = y * 1024 + z * 32, .x0 = (int16_t)borne(x, 0, ECRAN_L), .y0 = (int16_t)borne(y, 0, ECRAN_H),
                    .x1 = (int16_t)borne(x + 8 * z, 0, ECRAN_L), .y1 = (int16_t)borne(y + 4 * z, 0, ECRAN_H), .gras = GRAS_DESSIN(z), .z = (uint8_t)z, .ecran = (uint8_t)ecran };
}
vue_t vue_dessin(int ecran, int x, int y) { return vue_zoom(ecran, x, y, 31); }
vue_t vue_teinte(const vue_t *V, int teinte) { vue_t R = *V; R.teinte = (uint8_t)teinte; return R; }
vue_t vue_gras(const vue_t *V, int k) { vue_t R = *V; R.gras = (uint16_t)((V->gras * k) >> 8); return R; }
vue_t vue_coupe(const vue_t *V, int x, int y, int l, int h)
{
    vue_t R = *V; R.x0 = (int16_t)maxi(V->x0, x); R.y0 = (int16_t)maxi(V->y0, y); R.x1 = (int16_t)mini(V->x1, x + l); R.y1 = (int16_t)mini(V->y1, y + h); return R;
}
vue_t vue_fenetre(const vue_t *V, int x0, int y0, int x1, int y1)
{   // du bord gauche du point x0 au bord droit du point x1
    int z = V->z, x = V->x - z * 32, y = V->y - z * 32;
    #define BORD(o, p) (((o) + (p) * z * 64 + 512) >> 10)
    return vue_coupe(V, BORD(x, x0), BORD(y, y0), BORD(x, x1 + 1) - BORD(x, x0), BORD(y, y1 + 1) - BORD(y, y0));
    #undef BORD
}

void ligne(const vue_t *V, int x0, int y0, int x1, int y1, int gris) { trait(V, (pt_t[2]){ pt(x0, y0), pt(x1, y1) }, 2, gris); }
void rond(const vue_t *V, int cx, int cy, int r, int gris) { static pt_t P[ARC_POINTS]; trait(V, P, arc(P, cx, cy, r, r, 0, TOUR(1), 0), gris); }

void cadre(const vue_t *V, int x, int y, int l, int h, int r, int gris)
{   // tracé juste dedans, à un pixel du bord : `tour` d'outils.js
    static pt_t P[4 * 20 + 1]; int a = x + PX(1), b = y + PX(1), c = x + l - PX(1), d = y + h - PX(1), n = 0;
    r = maxi(0, mini(r - PX(1), mini(l - PX(2), h - PX(2)) / 2));
    if (r < PX(0.5)) { P[0] = pt(a, b); P[1] = pt(c, b); P[2] = pt(c, d); P[3] = pt(a, d); n = 4; }
    else
    {
        n += arc(P + n, c - r, b + r, r, r, 0, TOUR(0.25), 0); n += arc(P + n, c - r, d - r, r, r, TOUR(0.25), TOUR(0.5), 0);
        n += arc(P + n, a + r, d - r, r, r, TOUR(0.5), TOUR(0.75), 0); n += arc(P + n, a + r, b + r, r, r, TOUR(0.75), TOUR(1), 0);
    }
    P[n] = P[0]; trait(V, P, n + 1, gris);
}
