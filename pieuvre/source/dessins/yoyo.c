// UNE SECONDE, quand on annule ou qu'on refait : un yo-yo qui remonte dans la main, ou qui repart (`maquette/dessins/yoyo.js`).
// Un moment (moments/moments.h), porté et non cuit : il va dans un sens ou dans l'autre. v[0] : -1 défait, 1 refait ; `nom` : quoi.
// Son temps : `horloge`, depuis son début.
#include "dessins.h"

#define X PT(28)
void dessin_yoyo(const vue_t *V, const etat_t *E, const musique_t *M)
{
    static pt_t P[2 * BEZIER_POINTS + 4]; const bool defait = E->v[0] < 0; char t[48];
    const int u = (int)mini(M->horloge, PAS(16)) * 61 / 512, k = lisse(u), y = defait ? mel(PT(50), PT(15), k) : mel(PT(15), PT(50), k), v = sinus(borne(u, 0, 256) * 128) >> 6;      // il lui faut 0,9 seconde
    // de profil : deux moitiés rondes, et le fil qui s'enroule entre elles
    ligne(V, X, 0, X, y, GRIS(9));
    for (int s = -1; s <= 1; s += 2)
    {
        #define A(a, b) pt(X + s * PT(a), y + PT(b))
        int n = bezier(P, A(2, -10), A(9, -10), A(11, -5), A(11, 0), 0) - 1; n += bezier(P + n, A(11, 0), A(11, 5), A(9, 10), A(2, 10), 0); P[n++] = A(2, -10);
        cacher(V, P, n); trait(V, P, n, GRIS(15)); trait(V, P, bezier(P, A(5, -7), A(8, -5), A(8, 5), A(5, 7), 0), GRIS(6));
        #undef A
    }
    ligne(V, X - PT(2), y, X + PT(2), y, GRIS(9));
    // derrière lui, d'où il vient
    static const struct { int8_t d, l; } TRAINES[3] = { { -7, 5 }, { 0, 9 }, { 7, 5 } };
    if (v > PART(0.25)) for (int i = 0; i < 3; i++)
    {
        const int d = TRAINES[i].d, s = defait ? 1 : -1, y0 = y + s * (PT(13) - PT(absolu(d)) / 3), y1 = y0 + s * PT(TRAINES[i].l) * v / 256;
        if (d || defait) ligne(V, X + PT(d), y0, X + PT(d), y1, GRIS(6));
    }
    texte(V, 4, PT(56), PT(16), defait ? "UNDO" : "REDO", GRIS(15)); if (E->nom) { bref(t, sizeof t, E->nom, 69); texte(V, 0, PT(57), PT(41), t, GRIS(8)); }
}
