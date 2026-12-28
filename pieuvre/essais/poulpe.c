// L'essai de la pieuvre : les planches de references-poulpe.mjs redessinées en C et comparées, puis des poses au hasard sous l'œil des
// vérificateurs du compilateur.  ./poulpe [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/poulpe.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))
#define Q(x, y) pt(PT(x), PT(y))
static pt_t P[512], A[128], B[128];
static void contour(const vue_t *V, const poulpe_t *C, int gris) { trait(V, P, tete(P, C), gris); }

static void humeurs(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    for (int i = 0; i < 10; i++) { poulpe_t C = { .x = PT(12.3) + i % 5 * PT(25.4), .y = PT(29.2) + i / 5 * PT(32), .rot = i < 5 ? 0 : TOUR(0.03) * (i - 7) }; contour(&V, &C, GRIS(15)); regard(&V, &C, i, i % 3 == 1 ? PT(1.5) : 0, i % 3 == 1 ? PT(-1) : 0, GRIS(15)); }
    V = vue_dessin(HAUT, 4, 128);
    for (int i = 0; i < 11; i++)
    {
        poulpe_t C = { .x = PT(5) + i * PT(11.6), .y = PT(11.4), .r = PT(3.6) }, D = { .x = PT(7) + i * PT(11.6), .y = PT(27), .r = PT(5), .ecart = PT(5.2) }; contour(&V, &C, GRIS(15)); regard(&V, &C, i, 0, 0, GRIS(15));
        if (i < 10) { contour(&V, &D, GRIS(11)); regard(&V, &D, i, 0, 0, GRIS(9)); }
    }
    planche("poulpe-humeurs", MOYEN_INTERFACE);
}
static void poses(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2); const cote_t RIEN = { 0 };
    #define ELLE(...) &(poulpe_t){ __VA_ARGS__ }
    #define COTE(...) &(cote_t){ __VA_ARGS__ }
    #define POSE(...) &(pose_t){ __VA_ARGS__ }
    pieuvre(&V, ELLE(PT(18), PT(30.5)), &RIEN, &RIEN, &(pose_t){ 0 });
    pt_t m = Q(40, 6), n = Q(76.5, 30); pieuvre(&V, ELLE(PT(58), PT(24), PT(8), TOUR(0.03)), COTE(PT(36), &m), COTE(PT(36), &n, PT(3)), POSE(CLIN, PT(1)));
    ligne(&V, PT(82), PT(40), PT(127), PT(8), GRIS(7)); ligne(&V, PT(82), PT(6), PT(127), PT(38), GRIS(7)); pieuvre(&V, ELLE(PT(104), PT(24), PT(9.4), 0, PART(1.12), PART(0.9)), COTE(.pied = PT(-2)), COTE(.pied = PT(3), .hanche = PT(6)), POSE(RIRE, .pale = GRIS(4), .cache = true));
    pieuvre(&V, ELLE(PT(20), PT(57), PT(4)), COTE(PT(63)), COTE(PT(63)), &(pose_t){ 0 }); m = Q(30, 45); pieuvre(&V, ELLE(PT(46), PT(56), PT(5.5)), COTE(PT(63), &m, PT(-3)), COTE(PT(63)), POSE(CLOS));
    V = vue_dessin(HAUT, 4, 98);
    m = Q(70, 20); pieuvre(&V, ELLE(PT(30), PT(44), PT(17), TOUR(-0.02)), COTE(PT(60)), COTE(PT(60), &m, PT(6)), POSE(.dv = PT(1)));
    poulpe_t D = { .x = PT(100), .y = PT(58), .r = PT(22) }; contour(&V, &D, GRIS(15)); yeux(&V, &D, true, false, PT(1), 0, PT(4), GRIS(15)); trait(&V, (pt_t[]){ place(&D, PT(-8), PT(20)), place(&D, 0, PT(10)), place(&D, PT(8), PT(20)) }, 3, GRIS(7));
    poulpe_t F = { .x = PT(66), .y = PT(50), .r = PT(9), .rot = TOUR(0.04) }; int a = onde(A, (pt_t[]){ Q(63, 51), Q(58, 61), Q(52, 54) }, 3), b = souple(B, (pt_t[]){ Q(69.5, 51), Q(73, 60), Q(78, 50), Q(84, 52) }, 4); trait(&V, P, corps(P, &F, A, a, B, b), GRIS(15)); regard(&V, &F, OUVERTS, 0, 0, GRIS(15));
    planche("poulpe-poses", MOYEN_INTERFACE);
}
static void nage(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    nageuse(&V, ELLE(PT(24), PT(26)), &(nage_t){ PART(1), TOUR(0.3) }); ligne(&V, PT(50), PT(10), PT(100), PT(10), GRIS(7)); nageuse(&V, ELLE(PT(66), PT(24), PT(8), TOUR(0.2)), &(nage_t){ 0, TOUR(0.6), .pose = { EFFORT, .cache = true } });
    nageuse(&V, ELLE(PT(104), PT(22), PT(6), TOUR(-0.15)), &(nage_t){ PART(0.5), TOUR(1.1), PT(34), { CLOS, PT(1), .pale = GRIS(4) } }); nageuse(&V, ELLE(PT(92), PT(50), PT(4)), &(nage_t){ PART(0.5), TOUR(0.1), PT(24), { VIDE } });
    V = vue_dessin(HAUT, 4, 118); poulpe_t C = { .x = PT(64), .y = PT(22), .r = PT(7.5) }; const pt_t M[8] = { Q(3, 30), Q(20, 34), Q(38, 32), Q(55, 36), Q(72, 36), Q(90, 20), Q(107, 32), Q(124, 4) };
    for (int i = 0; i < 8; i++) trait(&V, P, huit_bras(P, &C, i, M[i], 0), GRIS(15) - i % 4 * GRIS(2));
    cacher(&V, P, tete(P, &C)); contour(&V, &C, GRIS(15)); regard(&V, &C, OUVERTS, 0, 0, GRIS(15)); planche("poulpe-nage", MOYEN_INTERFACE);
}
static void minis(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    static const mini_t L[] = { { 0 }, { MARCHE, .temps = TOUR(0.25) }, { MARCHE, .temps = TOUR(0.75), .du = PT(0.4) }, { SAUTE, .temps = TOUR(0.25) }, { SAUTE, .temps = TOUR(0.1) }, { ASSISE, .temps = TOUR(0.25), .du = PT(-0.4) }, { ASSISE }, { DORT, .temps = TOUR(0.25) }, { DORT, .temps = TOUR(0.75) } };
    for (int i = 0; i < N(L); i++) { int x = PT(8) + i * PT(13.9); ligne(&V, x - PT(6), PT(18), x + PT(6), PT(18), GRIS(5)); mini_pieuvre(&V, x, PT(17), &L[i]); }
    static const mini_t K[] = { { PEND }, { PEND, .gauche = true, .temps = TOUR(0.25), .du = PT(0.3) }, { PEND, .temps = TOUR(0.75) }, { MONTE, .dv = PT(-0.3) }, { MONTE, .gauche = true, .temps = TOUR(0.25), .humeur = CLOS }, { MONTE, .temps = TOUR(0.75) }, { GUETTE }, { GUETTE, .r = PT(4.4), .du = PT(0.4), .transparente = true } };
    for (int i = 0; i < N(K); i++)
    {
        int x = PT(12) + i * PT(15.2), y = K[i].pose == MONTE ? PT(38) : K[i].pose == GUETTE ? PT(36.4) : PT(22); if (K[i].pose == MONTE) ligne(&V, x, PT(24), x, PT(42), GRIS(5));
        if (K[i].pose == GUETTE) ligne(&V, x - PT(7), PT(36.4), x + PT(7), PT(36.4), GRIS(5));
        mini_pieuvre(&V, x, y, &K[i]);
    }
    for (int i = 0; i < 11; i++) mini_pieuvre(&V, PT(7) + i * PT(11.5), PT(61), &(mini_t){ .r = i % 2 ? PT(3) : PT(3.8), .humeur = i, .rot = i > 7 ? TOUR(0.03) : 0 });
    V = vue_dessin(HAUT, 4, 128); mini_pieuvre(&V, PT(14), PT(30), &(mini_t){ .r = PT(8) }); mini_pieuvre(&V, PT(42), PT(30), &(mini_t){ MARCHE, PT(6), TOUR(0.25), .pale = GRIS(6) }); mini_pieuvre(&V, PT(66), PT(30), &(mini_t){ DORT, PT(6.5), TOUR(0.25) });
    mini_pieuvre(&V, PT(90), PT(24), &(mini_t){ ASSISE, PT(5), TOUR(0.25) }); mini_pieuvre(&V, PT(104), PT(22), &(mini_t){ .r = PT(1.6) }); mini_pieuvre(&V, PT(118), PT(24), &(mini_t){ GUETTE, PT(2.4) });
    planche("poulpe-mini", MOYEN_INTERFACE);
}

// Au hasard : rien ne déborde des tableaux ni des entiers, même loin de l'écran ou d'une taille folle.
static void hasards(int tours)
{
    int trop = 0; vue_t V = vue_dessin(HAUT, 4, 18);
    for (int i = 0; i < tours; i++)
    {
        #define OU_ZERO(a, b) (au(0, 2) ? au(a, b) : 0)
        poulpe_t C = { PT(au(-60, 190)), PT(au(-60, 130)), OU_ZERO(1, PT(70)), OU_ZERO(-90000, 90000), OU_ZERO(100, 400), OU_ZERO(100, 400), OU_ZERO(0, 600) };
        const pt_t m = pt(PT(au(-60, 190)), PT(au(-60, 130))); const cote_t g = { OU_ZERO(-500, 6000), au(0, 1) ? &m : 0, OU_ZERO(-600, 600), OU_ZERO(-600, 900), OU_ZERO(-600, 600) }, d = { OU_ZERO(-500, 6000), au(0, 1) ? &m : 0, OU_ZERO(-600, 600), OU_ZERO(-600, 900), OU_ZERO(-600, 600) };
        const pose_t q = { au(0, 11), OU_ZERO(-400, 400), OU_ZERO(-400, 400), OU_ZERO(0, 240), au(0, 1) };
        switch (au(0, 3))
        {
            case 0: pieuvre(&V, &C, &g, &d, &q); break;
            case 1: nageuse(&V, &C, &(nage_t){ au(0, 256), au(-99999, 99999), OU_ZERO(1, PT(60)), q }); break;
            case 2: trop += huit_bras(P, &C, au(0, 7), m, OU_ZERO(-600, 600)) > HUIT_POINTS || bras(P, &C, 1, &g) > BRAS_POINTS || tete(P, &C) > TETE_POINTS; break;
            default: mini_pieuvre(&V, m.x, m.y, &(mini_t){ au(0, 7), OU_ZERO(1, PT(30)), au(-99999, 99999), OU_ZERO(-90, 90), OU_ZERO(-90, 90), OU_ZERO(-9999, 9999), au(0, 10), OU_ZERO(0, 240), au(0, 1), au(0, 1) });
        }
    }
    verifier(!trop, "au hasard : les tableaux suffisent");
}
int main(int n, char **v) { if (n > 2) GRAINE = (uint32_t)atoi(v[2]); humeurs(); poses(); nage(); minis(); hasards(n > 1 ? atoi(v[1]) : 20000); return bilan(); }
