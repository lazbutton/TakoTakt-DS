// SON, LES DEUX OSCILLATEURS : une balance (`maquette/dessins-neufs/balance.js`). Chaque plateau porte l'onde d'un oscillateur ; le mélange
// fait pencher le fléau du côté de celui qu'on entend le plus. Plus le second est accordé haut, plus son onde est serrée ; désaccordé,
// elle glisse sans fin. v : OSC 1, OSC 2, SEMI, DETUNE ; plus : un son_t.
#include "poulpe.h"
#include "son.h"

#define PX_ PT(64)
#define PY_ PT(8)
#define BRAS PT(36)
#define FIL PT(21)
#define DEMI PT(13)
#define DEMI_ONDE PT(7)
#define HAUTE PT(3)
enum { SCIE, CARRE, TRI, SINUS, BRUIT };

// 2^(d / 12), de 0,4 à 5 cycles et demi : une octave, en 1/4096
static const uint16_t DEMI_TON[12] = { 4096, 4340, 4598, 4871, 5161, 5468, 5793, 6137, 6502, 6889, 7298, 7732 };

// L'onde d'un oscillateur sur son plateau, autour de y : `cycles` et `phase` en 1/65536 de tour. Elle a ses vrais coins, pas un point tous
// les demi-points : une scie de cinq dents coûte dix traits.
static void onde_d_osc(const vue_t *V, int cx, int y, int sorte, int cycles, uint32_t phase, int large, int gris)
{
    pt_t *P = brouillon; int n = 0;
    const int x0 = cx - DEMI_ONDE, l = 2 * DEMI_ONDE; const uint32_t fin = phase + (uint32_t)cycles;
    #define X(f) (x0 + (int)((uint64_t)((f) - phase) * (unsigned)l / (unsigned)cycles))
    if (sorte == BRUIT)
        for (int i = 0; i < 9; i++)
        {   // neuf paliers au hasard, qui changent six fois par cycle
            const int h = y + HAUTE - (int)((int64_t)hasard(i, 3 + (int)((phase & 0xffff) * 6 >> 16)) * 2 * HAUTE >> 16);
            P[n++] = pt(x0 + l * i / 9, h); P[n++] = pt(x0 + l * (i + 1) / 9, h);
        }
    else if (sorte == SINUS)
        for (int i = 0, nb = maxi(12, cycles * 9 >> 16); i <= nb; i++) { const int f = (int)(phase + (uint32_t)((int64_t)cycles * i / nb)); P[n++] = pt(x0 + l * i / nb, y - (HAUTE * sinus(f) >> 14)); }
    else
    {   // de coin en coin : f0, le début d'un cycle ; `demi`, la place de son coin du milieu
        const uint32_t demi = sorte == CARRE ? 32768 - (uint32_t)large * 206 : 32768;       // (0,4 fois la largeur, au plus)
        #define H(f) (sorte == SCIE ? y - HAUTE + (int)((f) * 2 * HAUTE >> 16) : sorte == CARRE ? ((f) < demi ? y - HAUTE : y + HAUTE) : y + HAUTE - (int)(((f) < 32768 ? (f) : 65536 - (f)) * 4 * HAUTE >> 16))
        P[n++] = pt(x0, H(phase & 0xffff));
        for (uint32_t c = phase & ~0xffffu; c < fin && n < BROUILLON - 6; c += 65536)
        {
            if (c > phase) { const int x = X(c); if (sorte != TRI) P[n++] = pt(x, sorte == SCIE ? y + HAUTE : y + HAUTE); P[n++] = pt(x, sorte == TRI ? y + HAUTE : y - HAUTE); }
            const uint32_t m = c + demi;
            if (sorte != SCIE && m > phase && m <= fin) { const int x = X(m); P[n++] = pt(x, y - HAUTE); if (sorte == CARRE) P[n++] = pt(x, y + HAUTE); }
        }
        const uint32_t f = (fin - 1) & 0xffff; P[n++] = pt(x0 + l, H(f));
        #undef H
    }
    #undef X
    trait(V, P, n, gris);
}

// Un nombre s'écrit en grand, un mot en petites capitales.
static bool est_nombre(const char *s) { if (*s == '+' || *s == '-') s++; if (!*s) return false; for (; *s; s++) if (*s < '0' || *s > '9') return false; return true; }

void dessin_balance(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    static const char *const NOMS[4] = { "OSC 1", "OSC 2", "SEMI", "DETUNE" };
    const son_t *S = E->plus; const int a = E->actif; const bool libre = a < 0;
    const int penche = (2 * S->mix - 127) * TOUR(0.0318310) / 127, c = cosinus(penche), s = sinus(penche), fer = libre ? GRIS(9) : S->rangee && a == 0 ? GRIS(15) : GRIS(5);
    // le pied, le fléau
    ligne(V, PX_, PY_, PX_, PT(41), fer); ligne(V, PX_ - PT(9), PT(41), PX_ + PT(9), PT(41), fer);
    pt_t B[2]; for (int i = 0; i < 2; i++) { const int q = i ? BRAS : -BRAS; B[i] = pt(PX_ + (q * c >> 14), PY_ + (q * s >> 14)); }
    trait_epais(V, B, 2, fer, PART(1.15)); cacher(V, brouillon, arc(brouillon, PX_, PY_, PT(1.6), PT(1.6), 0, TOUR(1), 0)); rond(V, PX_, PY_, PT(1.6), fer);
    // les deux plateaux, et sur chacun son onde
    for (int i = 0; i < 2; i++)
    {
        const int x = B[i].x, y = B[i].y, yt = y + FIL;
        trait(V, (pt_t[3]){ pt(x - DEMI, yt), pt(x, y), pt(x + DEMI, yt) }, 3, fer * 4 / 5);
        trait(V, brouillon, bezier(brouillon, pt(x - DEMI, yt), pt(x - PT(8), yt + PT(3.2)), pt(x + PT(8), yt + PT(3.2)), pt(x + DEMI, yt), 0), fer);
        int cycles = TOUR(1.5); uint32_t phase = 0;
        if (i)
        {
            const int d = E->v[2] + 48, o = d / 12 - 4; cycles = (int)((unsigned)cycles * DEMI_TON[d % 12] >> 12); cycles = borne(o < 0 ? cycles >> -o : cycles << o, TOUR(0.4), TOUR(5));
            // le désaccord : un soixantième de cycle par seconde et par centième, à 140 à la noire ; tout recommence au bout de 560 pas
            const int32_t p = (S->place < 0 ? PAS(3) : S->place) % PAS(560); phase = (uint32_t)(p * E->v[3] / 35 * 16) & 0xffff;
        }
        const int g = libre ? GRIS(15) : !S->rangee && (i ? a >= 1 : a == 0) ? GRIS(15) : S->rangee && a == 1 && E->v[i] == CARRE ? GRIS(15) : GRIS(6);
        onde_d_osc(V, x, yt - PT(4.5), E->v[i], cycles, phase, S->large, g);
    }
    for (int i = 0; i < 4; i++)
    {
        const int x = PT(16) + i * PT(32); char t[8]; const char *d = dit(E, i, t);
        texte_au_centre(V, 0, x, PT(46), S->noms[i] ? S->noms[i] : NOMS[i], gris_mot(a, i));
        if (est_nombre(d)) texte_au_centre(V, 2, x, PT(53), d, gris_nombre(a, i)); else texte_au_centre(V, 0, x, PT(55), d, gris_nombre(a, i));
    }
    // La pieuvre cachée : assise sur le fléau, du côté le plus léger, pour voir si elle pèse.
    if (E->cachette) { const int q = S->mix > 63 ? -1 : 1; mini_pieuvre(V, PX_ + q * PT(14), PY_ + q * (PT(14) * s >> 14) + PT(0.5) - (255 - E->cachette) * PT(16) / 255, &(mini_t){ .pose = ASSISE, .r = PT(3), .du = -q * PT(0.4) }); }
}
