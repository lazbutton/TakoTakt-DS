// SON, GLIDE ET MODE : un patineur (`maquette/dessins-ds/patineur.js`). La glace est la partition, l'aigu en haut : sa trace est la hauteur
// des dernières notes de la piste. GLIDE arrondit le chemin d'une note à l'autre ; MONO le coupe entre deux notes, LEGATO jamais, POLY
// trace tout l'accord. Une note douce laisse une trace pâle. v : MODE, GLIDE (en ms) ; plus : un son_t, le motif de la piste.
//
// Porté sans VELO ni BEND, que la page éteint, et sans la cachette. La hauteur est comptée depuis la note la plus aiguë du motif, et
// resserrée s'il a plus d'une octave : une basse patine à la même place qu'une mélodie.
#include "son.h"

#define TETE PT(86)
#define VITE 333                // ce que fait un pas, en 1/64 de point : 5,2 points
#define TRACES 24

// Lui, la lame en (0, 0) : la jambe d'appui, le dos, la jambe levée, le bras devant, celui de derrière, l'avant de la lame ; ses deux lames.
#define A(a, b) { PT(a), PT(b) }
static const pt_t CORPS[6][4] = {
    { A(0, 0), A(-0.9, -3.6), A(-1.9, -7), A(1, -11) }, { A(1, -11), A(2.4, -13.4), A(4.4, -15.2), A(6.5, -17) }, { A(1, -11), A(-4.4, -9.6), A(-8.4, -12), A(-13.4, -14) },
    { A(6.2, -16.8), A(9, -14.8), A(12, -15.6), A(15, -14.6) }, { A(6.2, -16.8), A(1.4, -16.6), A(-2.4, -18.6), A(-5, -22.4) }, { A(3, 0), A(3.6, 0), A(4, -0.4), A(4, -1) } };
static const pt_t LAMES[2][2] = { { A(-3, 0), A(3, 0) }, { A(-15, -12), A(-12, -16) } };
#undef A

// Une note entendue : quand (depuis maintenant, donc négatif), d'où elle part, où elle va.
typedef struct { int32_t d; int16_t a, b; uint8_t l, f; } trace_t;
static int hauteur(const trace_t *N, int32_t q, int tau) { return tau > 2 ? N->b + ((N->a - N->b) * decroit((int)((q - N->d) * 256 / tau)) >> 8) : N->b; }

void dessin_patineur(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    static const char *const MODES[3] = { "POLY", "MONO", "LEGATO" };
    const son_t *S = E->plus; const int a = E->actif, mode = borne(E->v[0], 0, 2), tau = E->v[1] * 199 / 250, tour = PAS(maxi(1, S->longueur));   // (à 140 à la noire, un tiers de la glisse)
    const int32_t p = S->place < 0 ? PAS(1.6) : S->place; trace_t N[TRACES]; int nb = 0;
    int haut = 0, bas = 127; for (int i = 0; i < S->nb; i++) { haut = maxi(haut, S->notes[i].n); bas = mini(bas, S->notes[i].n); }
    const int pente = haut - bas > 12 ? PT(14.4) / (haut - bas) : PT(1.2);
    // les dernières notes, de la plus fraîche à la plus vieille : ce que la glace montre, et deux de plus pour savoir d'où la première part
    for (int c = 0, encore = 2; S->nb && nb < TRACES && encore > 0; c++)
        for (int i = S->nb - 1; i >= 0 && nb < TRACES && encore > 0; i--)
        {
            const int32_t d = PAS(S->notes[i].p) - p - c * tour; if (d > 0) continue;
            N[nb++] = (trace_t){ .d = d, .b = (int16_t)(PT(26) + (haut - S->notes[i].n) * pente), .l = S->notes[i].l, .f = S->notes[i].f }; if (d < -PAS(17.6)) encore--;
        }
    // chacune part de là où celle d'avant est arrivée
    for (int i = nb - 1; i >= 0; i--) N[i].a = (int16_t)(i == nb - 1 ? N[i].b : hauteur(&N[i + 1], N[i].d, tau));
    #define X(q) (TETE + (int)((q) * VITE / 256))
    #define VOILE(x) ((uint8_t)((g * borne(64 + (x) * 2 / 25, 0, 256)) >> 8))
    for (int i = nb - 1; i >= 0; i--)
    {
        const trace_t *n = &N[i]; const int32_t fin = i ? N[i - 1].d : 0, tenue = mode == 2 ? fin : mini(fin, n->d + PAS(n->l)); if (tenue < -PAS(16.6)) continue;
        if (i % 6 == 5) souffler();
        const int f = n->f * 2 + (n->f > 63), r = (int)racine((uint32_t)f << 8), doux = (f * r >> 8) * (230 + f / 10) >> 8, g = GRIS(2.5) + (GRIS(12.5) * doux >> 8);        // la force à la puissance 1,6, à un gris près
        pt_t P[14]; uint8_t G[14]; int k = 0;
        #define VA(q, y) do { const int x_ = X(q); P[k] = pt(x_, y); G[k++] = VOILE(x_); } while (0)
        if (mode == 2 && tau <= 2 && i < nb - 1) VA(n->d, n->a);
        VA(n->d, hauteur(n, n->d, tau));
        if (absolu(n->a - n->b) > PT(0.3) && tau > 2) for (int j = 1; j <= 9; j++) { const int32_t q = n->d + (int32_t)tau * j * j / 18; if (q >= tenue) break; VA(q, hauteur(n, q, tau)); }        // serrés au début, là où ça tourne
        const int32_t coude = -PAS(9.32); if (n->d < coude && tenue > coude && absolu(n->a - n->b) <= PT(0.3)) VA(coude, n->b);       // la trace est pleine à partir d'ici
        VA(tenue, hauteur(n, tenue, tau)); trait_gris(V, P, k, G);
        if (mode == 0 && S->accord) for (int j = 1; j <= 2; j++) { for (int m = 0; m < k; m++) { P[m].y = (int16_t)(P[m].y + PT(4)); if (j == 1) G[m] = (uint8_t)(G[m] * 3 / 4); } trait_gris(V, P, k, G); }
    }
    souffler();
    // lui
    const int Y = nb ? hauteur(&N[0], 0, tau) : PT(26); pt_t *P = brouillon;
    for (int i = 0; i < 6; i++)
    {
        pt_t q[4]; for (int j = 0; j < 4; j++) q[j] = pt(TETE + CORPS[i][j].x, Y + CORPS[i][j].y);
        trait(V, P, bezier(P, q[0], q[1], q[2], q[3], 0), GRIS(15));
    }
    for (int i = 0; i < 2; i++) ligne(V, TETE + LAMES[i][0].x, Y + LAMES[i][0].y, TETE + LAMES[i][1].x, Y + LAMES[i][1].y, GRIS(15));
    rond(V, TETE + PT(9), Y - PT(20), PT(2), GRIS(15));
    if (nb && N[0].d > -PAS(1))
    {   // la glace gicle sous la lame, à chaque note
        static const int8_t E_[3][3] = { { -4, -2, 100 }, { -7, -1, 70 }, { -6, -4, 80 } }; const int age = -N[0].d, f = N[0].f * 2;
        for (int i = 0; i < 3; i++) grain(V, TETE + PT(E_[i][0]) - age * 6 / 4, Y + PT(E_[i][1]) - age * 3 / 4 + age * age / 256 * 5 / 4, GRIS(14) * E_[i][2] / 100 * (256 - age * 3 / 5) / 256 * f / 256);
    }

    char t[8]; const char *s = dit(E, 1, t); const int l = largeur_texte(3, s);
    texte_au_centre(V, 0, PT(48), PT(1), "GLIDE", gris_mot(a, 1)); texte(V, 3, PT(48) - PT(l / 2), PT(8), s, gris_nombre(a, 1));
    texte(V, 0, PT(1), PT(48), "MODE", gris_mot(a, 0)); texte(V, 2, PT(1), PT(55), E->dits[0] ? E->dits[0] : MODES[mode], gris_nombre(a, 0));
}
