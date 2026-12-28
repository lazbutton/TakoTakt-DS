// RÉGLAGES, GROUPE : une cane et ses canetons, sur l'eau (`maquette/dessins-neufs/canetons.js`). Celui qui mène nage devant, les autres le
// suivent à la file ; le nôtre est blanc. Ceux qu'on cherche sont en pointillé. En miroir, on n'est que le reflet de celui qui mène.
// plus : une file_t (reseaux.h).
//
// Porté avec le titre et ce qu'il dit donnés par la page.
#include "reseaux.h"
#include "poulpe.h"
#include "../trait/tampon.h"

#define EAU PT(44)
#define DEVANT PT(106)
#define GRAND 122               // la taille d'un canard, en 1/64 : 1,9
#define PETIT 74                // 1,15
static const int16_t SUITE[4] = { PT(80), PT(61), PT(42), PT(23) };

// Un canard qui nage vers la droite, posé sur l'eau en (x, y) ; `s`, sa taille ; `m` : -1, son reflet. Ses nombres sont en 1/64, une fois `s`.
static void canard(const vue_t *V, int x, int y, int s, int gris, bool tirets, int m)
{
    #define K(a) (PT(a) * s / 64)
    #define A(a, b) pt(x + K(a), y + m * K(b))
    #define TRACER(P, n) do { if (tirets) trait_tirets(V, P, n, gris, (tirets_t){ PT(1.5), PT(1.4), 0 }); else trait(V, P, n, gris); } while (0)
    pt_t P[48]; int n = 0;
    P[n++] = A(-4.5, -2.1); P[n++] = A(-7.2, -3.2); const int coude = n; n += arc(P + n, x, y, K(5.5), K(3.7), -TOUR(0.25), TOUR(0.25), 0);
    if (m < 0) for (int i = coude; i < n; i++) P[i].y = (int16_t)(2 * y - P[i].y);
    P[coude] = A(-5.5, 0); TRACER(P, n);
    n = arc(P, x + K(4.4), y - m * K(5.7), K(2.2), K(2.2), 0, TOUR(1), 0); cacher(V, P, n); TRACER(P, n);
    const pt_t bec[3] = { A(6.4, -6.3), A(8.7, -5.4), A(6.5, -4.8) }, oeil = A(5, -6.2); TRACER(bec, 3);
    if (!tirets) grain(V, oeil.x, oeil.y, gris);
}
static void un_caneton(const vue_t *V, int x, int y, int gris, int quoi) { canard(V, x, y, PETIT, gris, quoi, 1); }

static int nage(uint32_t temps, int k) { return PT(0.5) * (sinus((int)(temps * 64) + k * TOUR(0.3)) >> 6) / 256; }

void dessin_canetons(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M; const file_t *Q = E->plus; const bool miroir = Q->role == REFLET, suit = Q->role == SUIT; const int autres = Q->role == SEUL ? 0 : mini(Q->autres, 4);
    // l'eau, et le sillage de chacun
    ligne(V, 0, EAU + PT(0.5), PT(127), EAU + PT(0.5), GRIS(5));
    static const uint8_t SILLAGES[5][2] = { { 18, 49 }, { 60, 53 }, { 96, 48 }, { 38, 58 }, { 110, 56 } };
    for (int i = 0; i < 5; i++)
    {   // (un huitième de radian par pas, et un radian par point)
        const int x = PT(SILLAGES[i][0]) + (PT(2) * (sinus((int)((Q->temps * 1304u >> 8) + SILLAGES[i][0] * 10430u)) >> 6)) / 256, y = PT(SILLAGES[i][1]); ligne(V, x, y, x + PT(9), y, GRIS(3));
    }
    if (Q->role == SEUL) canard(V, PT(64), EAU + nage(Q->temps, 0), GRAND, GRIS(15), false, 1);
    else
    {   // celui qui mène, devant ; puis la file
        const bool lui = suit || miroir, attendu = lui && Q->cherche; canard(V, DEVANT, EAU + nage(Q->temps, 0), GRAND, !lui ? GRIS(15) : attendu ? GRIS(7) : GRIS(10), attendu, 1);
        if (miroir) { const vue_t F = vue_fenetre(V, 0, 45, 127, 63); canard(&F, DEVANT, EAU + PT(2) - nage(Q->temps, 0), GRAND, GRIS(15), false, -1); }
        for (int k = 0; k < (miroir ? maxi(0, autres - 1) : autres); k++)
        {
            const bool moi = suit && !k;
            tampon(V, un_caneton, !moi && Q->cherche, SUITE[k], EAU + nage(Q->temps, k + 1), moi ? GRIS(15) : Q->cherche ? GRIS(6) : GRIS(8), (boite_t){ PT(-9.2), PT(-10.2), PT(11), PT(0.8) });
        }
    }
    texte(V, 3, PT(1), PT(1), Q->titre, GRIS(15)); if (Q->dit) texte(V, 0, PT(2), PT(17), Q->dit, GRIS(7));

    // La pieuvre cachée : elle fait le dernier caneton. Sa tête dépasse de l'eau, au bout de la file.
    if (E->cachette && !miroir && autres < 4)
    {
        const vue_t F = vue_fenetre(V, 0, 24, 127, 44); const int x = Q->role == SEUL ? PT(40) : SUITE[autres];
        mini_pieuvre(&F, x, EAU + (255 - E->cachette) * PT(8) / 255 + nage(Q->temps, autres), &(mini_t){ .pose = GUETTE, .r = PT(3.6), .du = PT(0.5), .transparente = true });
    }
}
