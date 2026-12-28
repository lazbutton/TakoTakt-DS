// SON, LA CARTE VIDE OU ABSENTE : un cactus dans le désert, rien que le vent et une boule d'herbes qui passe
// (`maquette/dessins-ds/cactus.js`). nom : les grands mots ; dits[0] : les petits, dessous ; v[0] : 1 si le morceau joue (la boule
// roule), 0 à l'arrêt (elle est posée en chemin).
#include "dessins.h"

#define SOL 57
#define X 103
#define ARRET PAS(29)                    // le pas de la maquette au repos : où la boule est à l'arrêt

// Un tour d'ellipse en quatorze côtés : la boule roule, ses facettes ne se voient pas, et le crayon paie chaque coin.
static int rondeau(pt_t *P, int cx, int cy, int rx, int ry, int de, int a, int rot)
{
    const int c = cosinus(rot), s = sinus(rot);
    for (int i = 0; i <= 13; i++)
    {
        const int t = de + (a - de) * i / 13, u = (rx * sinus(t)) >> 14, v = -(ry * cosinus(t)) >> 14;
        P[i] = pt(cx + ((u * c - v * s) >> 14), cy + ((u * s + v * c) >> 14));
    }
    return 14;
}

static void boule(const vue_t *V, int p)
{
    const int x = -PT(14) + p * 13 / 20, y = PT(SOL - 8) - ((absolu(sinus((int)(p * 16u & 0xFFFF))) * PT(6)) >> 14), a = x * 1024 / 46;
    if (x >= PT(142))
        return;
    pt_t *P = brouillon;
    cacher(V, P, rondeau(P, x, y, PT(7), PT(7), 0, TOUR(1), 0));
    // un fouillis de tiges : des boucles l'une dans l'autre, quelques brins qui dépassent
    static const struct { uint16_t d; int16_t u, w; } B[4] = { { 0, PT(7), PT(5.6) }, { TOUR(0.17), PT(6.8), PT(4.2) }, { TOUR(0.33), PT(7), PT(5) }, { TOUR(0.42), PT(6.4), PT(3) } };
    for (int i = 0; i < 4; i++)
    {
        const pt_t c = sur(x, y, PT(0.7), a + B[i].d);
        trait(V, P, rondeau(P, c.x, c.y, B[i].u, B[i].w, i * TOUR(0.04), TOUR(0.93), a + B[i].d), GRIS(11) - i * GRIS(1));
    }
    static const uint16_t BRINS[4] = { TOUR(0.1), TOUR(0.36), TOUR(0.58), TOUR(0.83) };
    for (int i = 0; i < 4; i++)
    {
        const int u = a + BRINS[i];
        trait(V, P, bezier(P, sur(x, y, PT(6.4), u), sur(x, y, PT(7.6), u + TOUR(0.03)), sur(x, y, PT(8.4), u + TOUR(0.07)), sur(x, y, PT(9.6), u + TOUR(0.1)), 3), GRIS(8));
    }
}

// Le cactus d'un seul trait : le tronc, un bras de chaque côté.
static void cactus(const vue_t *V, bool devant)
{
    pt_t *P = brouillon;
    int n = 0;
    #define A(a, b) (P[n++] = pt(PT(X + (a)), PT(b)))
    #define ARC(a, b, r, de, au_) (n += arc(P + n, PT(X + (a)), PT(b), PT(r), PT(r), TOUR(de), TOUR(au_), 0))
    A(-5, SOL - 1); A(-5, 40); A(-12, 40); ARC(-12, 35, 5, 0.5, 0.75); A(-17, 26); ARC(-14, 26, 3, 0.75, 1.25); A(-11, 33); ARC(-9, 33, 2, 0.75, 0.5);
    A(-5, 35); A(-5, 10); ARC(0, 10, 5, 0.75, 1.25); A(5, 28); ARC(9, 26, 2, 0.5, 0.25); A(11, 19); ARC(14, 19, 3, 0.75, 1.25); A(17, 28);
    ARC(12, 28, 5, 0.25, 0.5); A(5, 33); A(5, SOL - 1);
    if (devant)                                     // il ne cache que la boule : le reste ne passe pas derrière lui
        cacher(V, P, n);
    trait(V, P, n, GRIS(15));
    const pt_t G[2] = { pt(PT(X - 1), PT(11)), pt(PT(X - 1), PT(SOL - 3)) }, D[2] = { pt(PT(X + 2), PT(14)), pt(PT(X + 2), PT(SOL - 6)) };
    trait_tirets(V, G, 2, GRIS(5), (tirets_t){ PT(5), PT(3), 0 });
    trait_tirets(V, D, 2, GRIS(4), (tirets_t){ PT(4), PT(4), 0 });
    #undef A
    #undef ARC
}

void dessin_cactus(const vue_t *V, const etat_t *E, const musique_t *M)
{
    // au loin, une butte ; puis le sol et ses cailloux
    static const pt_t BUTTE[7] = { { 0, PT(SOL - 3) }, { PT(6), PT(SOL - 4) }, { PT(9), PT(SOL - 10) }, { PT(24), PT(SOL - 10) }, { PT(28), PT(SOL - 4) },
                                   { PT(40), PT(SOL - 2) }, { PT(50), PT(SOL) } };
    static const uint8_t CAILLOUX[5][3] = { { 12, 3, 3 }, { 44, 5, 5 }, { 70, 2, 2 }, { 90, 5, 4 }, { 118, 3, 3 } };
    trait(V, BUTTE, 7, GRIS(4));
    ligne(V, 0, PT(SOL), PT(127), PT(SOL), GRIS(8));
    for (int i = 0; i < 5; i++)
        ligne(V, PT(CAILLOUX[i][0]), PT(SOL + CAILLOUX[i][1]), PT(CAILLOUX[i][0] + CAILLOUX[i][2]), PT(SOL + CAILLOUX[i][1]), GRIS(5));
    const int p = E->v[0] ? (int)(M->position % PAS(64)) : ARRET, x = -14 + p * 13 / 20 / 64;
    boule(V, p);
    souffler();
    cactus(V, x > X - 30 && x < X + 30);
    texte(V, 3, PT(3), PT(9), E->nom ? E->nom : "", GRIS(15));
    texte(V, 0, PT(4), PT(29), E->dits[0] ? E->dits[0] : "", GRIS(8));
}
