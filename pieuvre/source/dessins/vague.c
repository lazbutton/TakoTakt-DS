// COMPO, PAS : LA BATTERIE, la surface de l'eau (`maquette/dessins-ds/vague.js`). Seize pas de large, trois fûts, le kick devant. Un coup
// est un rond : sa force en fait la taille, ses frappes le partagent en bulles. La lecture est une vague : elle passe de gauche à droite,
// soulève tout et allume les ronds. Un fil descend du ciel sur la case choisie. v : le pas, le fût, VEL, ROLLS ; plus : un eau_pas_t.
//
// Porté pour les trois fûts de la DS, sans la cachette (la page n'en demande pas). La vague n'est là que si la lecture est dans la page
// qu'on voit ; à l'arrêt, elle attend au premier pas. Un fût coupé ne s'allume pas quand elle passe.
#include "pas.h"
#include "../trait/tampon.h"

#define X(s) (PT(4) + PT(8) * (s))
#define Y(f) (PT(58) - PT(12) * (f))
#define CRETE PT(4.4)

// De combien la vague soulève l'eau à la place x ; elle est en `ici` (hors de l'écran : pas de vague), et rentre par la gauche.
static int bosse(int x, int ici)
{
    int d = absolu(x - ici); if (ici < 0) return 0;
    d = mini(d, PT(128) - d); return d > PT(16) ? 0 : CRETE * decroit(d * d / 484) >> 8;           // exp(-(d / 5,5)²)
}
// Un vrai rond couché sur l'eau, ou autant de bulles que de frappes, côte à côte : un tampon (r au quart de point).
static void des_bulles(const vue_t *V, int x, int y, int gris, int quoi)
{
    pt_t *P = brouillon; const int frappes = quoi & 3, r = quoi >> 8, h = quoi >> 2 & 63 ? PT(2.4) : PT(1.45), l = r / frappes;
    for (int i = 0; i < frappes; i++) { const int n = arc(P, x - r + l * (2 * i + 1), y, l, h, 0, TOUR(1), 0); cacher(V, P, n); trait(V, P, n, gris); }
}
static void bulles(const vue_t *V, int x, int y, int r, bool grand, int frappes, int gris)
{
    r = (r + 8) & ~15; tampon(V, des_bulles, r << 8 | grand << 2 | frappes, x, y, gris, (boite_t){ (int16_t)(-r - PT(1)), (int16_t)(grand ? PT(-3.4) : PT(-2.4)), (int16_t)(r + PT(1)), (int16_t)(grand ? PT(3.4) : PT(2.4)) });
}

void dessin_vague(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M; const eau_pas_t *Q = E->plus; const bool libre = E->actif < 0; const int col = E->v[0] - 1, choisi = borne(E->v[1], 0, 2), debut = 16 * (Q->mesure - 1);
    const int32_t dedans = Q->place < 0 ? 0 : Q->place - PAS(debut); const int ici = dedans >= 0 && dedans < PAS(16) ? X(0) + (int)dedans * 2 : -1;
    const int cy = Y(choisi) - bosse(X(col), ici); const bool pose = Q->force[choisi][col] > 0;
    ligne(V, X(col), PT(19), X(col), cy - PT(4), E->actif < 2 ? GRIS(8) : GRIS(4));                 // le fil, du ciel à la case choisie
    for (int f = 2; f >= 0; f--)
    {
        const bool mien = f == choisi, muet = Q->muets >> f & 1; const int fond = mien ? (libre ? GRIS(9) : GRIS(6)) : libre ? GRIS(4) : GRIS(3);
        // l'eau : plate, et serrée là où passe la vague
        souffler(); pt_t *P = brouillon; uint8_t g[80]; int n = 0;
        for (int x = 0; x <= PT(127); )
        {
            const int b = bosse(x, ici); P[n] = pt(x, Y(f) - b); g[n++] = (uint8_t)mel(fond, GRIS(11), b * 256 / CRETE);
            if (x == PT(127)) break;
            int pas = PT(2.5), d = absolu(x - ici); if (ici < 0) pas = PT(127); else if (mini(d, PT(128) - d) >= PT(16)) pas = maxi(PT(2.5), x < ici ? ici - PT(15) - x : ici + PT(113) - x);
            x = mini(PT(127), x + pas);
        }
        if (ici < 0) ligne(V, 0, Y(f), PT(127), Y(f), fond); else trait_gris(V, P, n, g);
        for (int s = 0; s < 16 && debut + s < Q->longueur; s++)
        {
            const int x = X(s), b = bosse(x, ici), h = Y(f) - b, force = Q->force[f][s], q = force * 256 / 127, k = borne(Q->frappes[f][s], 1, 3);
            if (!force) { if (s % 4 == 0) grain(V, x, h, fond + GRIS(4)); continue; }
            if (mien && s == col) continue;
            int gris = muet ? GRIS(4) : mel(mel(GRIS(5), GRIS(10), q), GRIS(15), b * 256 / CRETE); if (!libre) gris = maxi(gris * 7 / 10, GRIS(3));
            bulles(V, x, h, (k > 1 ? PT(3) : PT(1) + q / 2) + PT(0.2), false, k, gris);
        }
    }
    // la case choisie : son rond, en plus grand ; vide, deux crochets l'attendent
    const int q = Q->force[choisi][col] * 256 / 127, k = borne(E->v[3], 1, 3);
    if (pose) bulles(V, X(col), cy, k > 2 ? PT(4.4) : k > 1 ? PT(3.4) + q / 4 : PT(2) + q * 3 / 5, q >= PART(0.4), k, GRIS(15));
    else for (int c = -1; c <= 1; c += 2) { const int x = mini(PT(127), X(col) + c * PT(4)); trait(V, (pt_t[4]){ pt(x - c * PT(1), cy - PT(2)), pt(x, cy - PT(2)), pt(x, cy + PT(2)), pt(x - c * PT(1), cy + PT(2)) }, 4, E->actif < 2 ? GRIS(15) : GRIS(9)); }

    static const char *const NOMS[4] = { "STEP", "DRUM", "VEL", "ROLLS" };
    for (int i = 0; i < 4; i++) { char t[8]; const int g = gris_nombre(E->actif, i); texte_au_centre(V, 0, PT(16) + i * PT(32), PT(1), NOMS[i], gris_mot(E->actif, i)); texte_au_centre(V, 2, PT(16) + i * PT(32), PT(7), i == 1 ? Q->nom : nombre(t, E->v[i], false), i > 1 && !pose ? mini(GRIS(6), g) : g); }
    if (Q->mesures > 1) for (int i = 0; i < Q->mesures; i++) grain(V, PT(18) - PT(2) * Q->mesures + PT(4) * i, PT(18), i == Q->mesure - 1 ? GRIS(15) : GRIS(6));
}
