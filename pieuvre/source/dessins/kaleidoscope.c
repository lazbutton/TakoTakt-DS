// LIVE, TENIR, LE STYLET SUR UNE TABLE (ou un nuage) : un kaléidoscope (`maquette/dessins-ds/kaleidoscope.js`). L'onde qu'on lit est pliée entre
// deux miroirs et répétée tout autour, avec son reflet ; avancer dans le son fait tourner la rosace. Elle respire avec les notes de la piste.
// v[0] : 1 pour un nuage ; v[1] : la place, de 0 à 100 ; nom : la piste ; plus : un onde_table_t. À jour tant que le stylet y est : la place est
// donc toujours ce qu'on règle.
//
// Porté sans ses huit tables inventées : l'onde est celle du sample. On n'en voit que la moitié du bas, on n'en calcule que celle-là.
#include "kaleidoscope.h"

#define CX PT(64)
#define PLIS 16                 // les points d'un pli (la moitié d'un cycle de miroirs) ; huit miroirs : un pli fait un huitième de tour

// La rosace : un point tous les seizièmes de pli, du bord gauche au bord droit. `w` : l'écart au rayon, de -256 à 256, pour les dix-sept points
// d'un pli ; `saut` : 2 pour une ligne douce, la moitié des points.
static void rosace(const vue_t *V, const int16_t w[PLIS + 1], int r, int a, int gris, int tour, int saut)
{
    pt_t *P = brouillon; const int pas = 65536 / 8 / PLIS, de = -((16384 + tour) / pas) - 1, fin = (16384 - tour) / pas + 1; int n = 0;
    for (int i = de & -saut; i <= fin + saut - 1; i += saut) { const int f = ((i % (2 * PLIS)) + 2 * PLIS) % (2 * PLIS), q = i * pas + tour, d = r + a * w[f <= PLIS ? f : 2 * PLIS - f] / 256; P[n++] = pt(CX + (d * sinus(q) >> 14), d * cosinus(q) >> 14); }
    trait(V, P, n, gris);
}

void dessin_kaleidoscope(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const onde_table_t *Q = E->plus; const int q = E->v[1], tour = q * 16384 / 100; int bas = Q->onde[0], haut = bas, force = 0; int16_t W[PLIS + 1], N[PLIS + 1], C[PLIS + 1];
    if (E->piste >= 0 && E->piste < 4 && M->note[E->piste].age < PAS(16))
    {
        const note_jouee_t *n = &M->note[E->piste]; const int l = PAS(maxi(n->longueur, 1));
        force = (n->tenue ? 256 - 90 * mini(n->age, l) / l : 166 * decroit(maxi(0, n->age - l) * 4 / 5) >> 8) * n->force / 127;
    }
    for (int i = 0; i < ONDE_POINTS; i++) { bas = mini(bas, Q->onde[i]); haut = maxi(haut, Q->onde[i]); }
    for (int i = 0; i <= PLIS; i++) { W[i] = (int16_t)(haut - bas < 300 ? 0 : (Q->onde[2 * i] - bas) * 512 / (haut - bas) - 256); N[i] = (int16_t)-W[i]; C[i] = (int16_t)(-cosinus(i * 32768 / PLIS) / 64); }

    { pt_t *P = brouillon; trait(V, P, arc(P, CX, 0, PT(35), PT(35), TOUR(0.25), TOUR(0.75), 0), GRIS(5)); }
    const int a = PT(8.5) * (192 + 90 * force / 256) / 256;
    rosace(V, N, PT(22), a, GRIS(6), tour, 1); rosace(V, W, PT(22), a, GRIS(15), tour, 1); souffler(); rosace(V, C, PT(7.5), PT(2.8) * (179 + force / 2) / 256, GRIS(9), -tour, 2);

    char t[8]; texte_au_centre(V, 0, PT(112), PT(41), "PLACE", GRIS(15)); texte_au_centre(V, 3, PT(112), PT(48), nombre(t, q, false), GRIS(15));
    texte(V, 0, PT(2), PT(41), E->v[0] ? "CLOUD" : "TABLE", GRIS(3)); texte(V, 3, PT(1), PT(48), E->nom, GRIS(6));
}
