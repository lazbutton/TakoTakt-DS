// SON, CLIP : une ampoule à filament, pendue au bord de l'écran (`maquette/dessins-ds/ampoule.js`). Son filament a le dessin de la courbe :
// une onde (SOFT), des créneaux (HARD), un ressort (FOLD). DRIVE le tend et le fait rougeoyer ; il chauffe à chaque note de la piste.
// v : la sorte (0 à 2, dans l'ordre du jeu), le gain (0 à 127) ; dits : ce qu'ils valent ; plus : un son_t.
//
// Porté sans le biais ni la part de l'effet, que le jeu n'a pas (la maquette les tient à 0 et à 80), sans la diode, ni la cachette.
#include "son.h"

#define CX PT(96)
#define CY PT(24)
#define R PT(18)
#define B PT(10)
#define PART_M PART(0.8)

void dessin_ampoule(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const son_t *S = E->plus; const int a = E->actif, sorte = borne(E->v[0], 0, 2), g = borne(E->v[1], 0, 127) * 256 / 127; pt_t *P = brouillon;
    const int f = S->place < 0 ? PART(0.874) : E->piste >= 0 && E->piste < 5 ? M->niveau[E->piste] : 0, pale = a < 0 ? 256 : PART(0.42);
    // le culot, coupé par le bord ; le verre
    for (int y = 0; y <= 2; y += 2) ligne(V, CX - PT(5), PT(y), CX + PT(5), PT(y), GRIS(7) * pale >> 8);
    const int d = TOUR(0.115); const pt_t D = sur(CX, CY, R, d), G = sur(CX, CY, R, -d); int n;
    n = bezier(P, pt(CX + PT(5), PT(3)), pt(CX + PT(5), PT(6)), pt(D.x - PT(2), D.y - PT(2)), D, 0) - 1; n += arc(P + n, CX, CY, R, R, d, TOUR(1) - d, 0) - 1;
    n += bezier(P + n, G, pt(G.x + PT(2), G.y - PT(2)), pt(CX - PT(5), PT(6)), pt(CX - PT(5), PT(3)), 0); trait(V, P, n, GRIS(11) * pale >> 8);
    // la lumière qui sort : neuf rayons, sauf vers le culot
    const int l = (mel(PT(3), PT(9), g) * PART_M >> 8) * mel(PART(0.6), 256, f) >> 8, clair = mel(GRIS(6), GRIS(15), PART_M * (PART(0.4) + (PART(0.6) * f >> 8)) >> 8) * pale >> 8;
    if (l > PT(0.4))
        for (int k = 2; k <= 10; k++)
        {
            const int court = l * 154 >> 8, r = k == 5 || k == 7 ? mini(PT(3), court) : k & 1 ? court : l; const pt_t u = sur(CX, CY, R + PT(3), k * 65536 / 12), v = sur(CX, CY, R + PT(3) + r, k * 65536 / 12); ligne(V, u.x, u.y, v.x, v.y, clair);
        }
    // le filament, ses creux et ses bosses à h, et ses deux fils
    const int h = mel(0, PT(7), g) * mel(PART(0.92), PART(1.08), f) >> 8, y0 = CY + PT(1); n = 0;
    const int chaud = mel(GRIS(6), GRIS(15), borne(((g * 205 + 90 * f) >> 8) + 26, 0, 256)) * mel(PART(0.45), 256, PART_M) >> 8;
    if (sorte == 1)
    {
        static const int8_t C[12][2] = { { -10, 0 }, { -8, 0 }, { -8, 1 }, { -4, 1 }, { -4, -1 }, { 0, -1 }, { 0, 1 }, { 4, 1 }, { 4, -1 }, { 8, -1 }, { 8, 0 }, { 10, 0 } };
        for (; n < 12; n++) P[n] = pt(CX + PT(C[n][0]), y0 - C[n][1] * h);
    }
    else
        for (int i = 0, nb = sorte ? 42 : 28; i <= nb; i++)
        {
            const int u = i * 65536 / nb * (sorte ? 3 : 2), x = CX - B + 2 * B * i / nb;
            P[n++] = sorte ? pt(x - (PT(2.6) * sinus(u) >> 14), y0 + (h * cosinus(u) >> 14)) : pt(x, y0 - (h * sinus(u) >> 14));
        }
    const pt_t bouts[2] = { P[0], P[n - 1] }; trait(V, P, n, chaud);
    for (int i = 0; i < 2; i++) { const int c = i ? 1 : -1; trait(V, (pt_t[4]){ pt(CX + c * PT(2), PT(4.4)), pt(CX + c * PT(2), PT(8)), pt(bouts[i].x, CY - PT(8)), bouts[i] }, 4, GRIS(6) * pale >> 8); }

    char t[8]; texte_au_centre(V, 0, PT(16), PT(2), "CLIP", gris_mot(a, 0)); texte_au_centre(V, 2, PT(16), PT(9), dit(E, 0, t), gris_nombre(a, 0));
    texte_au_centre(V, 0, PT(48), PT(2), "DRIVE", gris_mot(a, 1)); texte_au_centre(V, 2, PT(48), PT(9), dit(E, 1, t), gris_nombre(a, 1));
    texte(V, 4, PT(1), PT(44), "DRIVE", a < 0 ? GRIS(15) : GRIS(6));
}
