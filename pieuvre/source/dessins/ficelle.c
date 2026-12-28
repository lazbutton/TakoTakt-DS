// RÉGLAGES, MIDI : LA SESSION DU MAC, un téléphone à ficelle (`maquette/dessins/ficelle.js`). Personne au bout, le fil pend et se balance ;
// quelqu'un, il se tend ; on se parle, il est droit et vibre. v[0] : le fil (0 à 2) ; plus : un fil_t (reseaux.h).
//
// Porté avec le mot donné par la page (la DS a plus de façons de ne pas joindre le Mac que NO MAC et OPEN ATELIER), et un fil qui ne
// vibre que quand un message passe : dans la maquette il vibre sans arrêt.
#include "reseaux.h"

// Un pot : son ouverture vers le dehors, son fond vers le fil. `s` : 1 à gauche, -1 à droite.
static void pot(const vue_t *V, int x, int s, int gris)
{
    pt_t P[40]; const int y = PT(20), d = s > 0 ? 0 : TOUR(0.5), f = d + TOUR(0.5);
    ligne(V, x, y - PT(8), x + s * PT(15), y - PT(6), gris); ligne(V, x, y + PT(8), x + s * PT(15), y + PT(6), gris);
    trait(V, P, arc(P, x, y, PT(3), PT(8), 0, TOUR(1), 0), gris); trait(V, P, arc(P, x + s * PT(15), y, PT(2), PT(6), d, f, 0), gris);
    trait(V, P, arc(P, x + s * PT(5), y, PT(3), PT(7.4), d, f, 0), GRIS(5));
}

void dessin_ficelle(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M; const fil_t *F = E->plus; const int lien = E->v[0], a = PT(27), b = PT(100), y = PT(20), gris = lien ? GRIS(13) : GRIS(10); pt_t P[37]; int n;
    pot(V, PT(10), 1, lien ? GRIS(14) : GRIS(11)); pot(V, PT(117), -1, lien == 2 ? GRIS(14) : lien ? GRIS(9) : GRIS(6));
    if (F->vibre) { for (n = 0; n < 37; n++) { const int onde = (sinus(n * 65536 * 3 / 36) >> 6) * (sinus(n * 32768 / 36) >> 6) / 256; P[n] = pt(a + (b - a) * n / 36, y + (lien == 1 ? n * (36 - n) * PT(0.32 * 21) / 324 : 0) + (PT(2.4) * onde >> 8) * F->vibre / 256); } }
    else if (lien == 2) { P[0] = pt(a, y); P[1] = pt(b, y); n = 2; }
    else
    {   // une parabole : deux coudes, aux deux tiers de son sommet doublé
        const int creux = lien ? PT(0.32 * 21) : PT(21), bal = lien ? 0 : (PT(2.5) * (sinus((int)(F->temps * 8)) >> 6)) >> 8, m = (a + b) / 2 + 2 * bal;
        n = bezier(P, pt(a, y), pt(a + (m - a) * 2 / 3, y + creux * 4 / 3), pt(b + (m - b) * 2 / 3, y + creux * 4 / 3), pt(b, y), 0);
    }
    trait(V, P, n, gris);
    if (F->mot) texte_au_centre(V, lien || largeur_texte(3, F->mot) > 124 ? 2 : 3, PT(64), PT(50), F->mot, GRIS(15));
}
