// RÉGLAGES, LECTURE : LA CHARGE, la pieuvre pendue la tête en bas, prise dans ses propres bras (`maquette/dessins/pieuvre-noeud.js`).
// Plus le processeur est chargé, au-dessus de 80, plus le nœud se serre. À droite, la charge en très grand.
// v : la charge (0 à 100).
//
// Elle ne bouge pas avec la musique, comme dans la page de la maquette : elle ne se refait que quand la charge change, et ne fausse pas
// ce qu'elle montre. L'instant est le repos de la maquette (secondes(3)).
#include "lecture.h"
#include "poulpe.h"

#define BRAS_N 9                        // les points d'un bras, le premier au cou
#define BEZ 4                           // les morceaux d'une courbe : un bras fait 4 × 9 + 1 points (le crayon paie à chaque point)
#define BRAS_PTS (BEZ * BRAS_N + 1)
#define CROIX_MAX 24
#define G PT(1.7)                       // la largeur du passage autour d'un trait qui passe dessus
#define LOIN PT(3.2)                    // la longueur du morceau qu'on redessine, de chaque côté

int lisser(pt_t *P, const pt_t *A, int n, int morceaux)
{
    int m = 0;
    for (int i = 0; i + 1 < n; i++)
    {
        const pt_t a = A[i], b = A[i + 1], p = A[maxi(i - 1, 0)], q = A[mini(i + 2, n - 1)];
        m += bezier(P + m, a, pt(a.x + (b.x - p.x) / 6, a.y + (b.y - p.y) / 6), pt(b.x - (q.x - a.x) / 6, b.y - (q.y - a.y) / 6), b, morceaux) - 1;
    }
    return m + 1;
}

// Les croisements d'un trait avec lui-même : deux places par croisement (1/256 de point du trait), la sienne et celle qu'il croise.
// Ils se gardent : le même nœud pour le même serrage.
static uint16_t CROIX[CROIX_MAX][2];
static int nb_croix, serrage = -1;

static void chercher_croix(const pt_t *P, int n)
{
    nb_croix = 0;
    for (int i = 0; i + 1 < n && nb_croix < CROIX_MAX; i++)
        for (int j = i + 2; j + 1 < n && nb_croix < CROIX_MAX; j++)
        {
            // trop loin pour se toucher : les points se suivent de près
            if (absolu(P[j].x - P[i].x) > PT(8) || absolu(P[j].y - P[i].y) > PT(8))
                continue;
            const int a = P[i].x, b = P[i].y, c = P[i + 1].x, d = P[i + 1].y, e = P[j].x, f = P[j].y, g = P[j + 1].x, h = P[j + 1].y;
            const int D = (c - a) * (h - f) - (d - b) * (g - e);
            if (!D)
                continue;
            const int u = (e - a) * (h - f) - (f - b) * (g - e), v = (e - a) * (d - b) - (f - b) * (c - a);
            const int s = D < 0 ? -1 : 1;
            if (u * s < 0 || u * s >= D * s || v * s < 0 || v * s >= D * s)
                continue;
            CROIX[nb_croix][0] = (uint16_t)(i * 256 + (int)((int64_t)u * 256 / D));
            CROIX[nb_croix++][1] = (uint16_t)(j * 256 + (int)((int64_t)v * 256 / D));
        }
}

// Là où un trait se croise, l'un passe dessus : l'autre s'interrompt de part et d'autre, et cela alterne.
static void croiser(const vue_t *V, const pt_t *P, int n, int gris)
{
    trait(V, P, n, gris);
    for (int k = 0; k < nb_croix; k++)
    {
        // le rang du premier passage parmi toutes les places : pair, le premier passe dessus
        const int i = CROIX[k][0];
        int rang = 0;
        for (int l = 0; l < nb_croix; l++)
            rang += (CROIX[l][0] < i) + (CROIX[l][1] < i);
        const int q = rang & 1 ? CROIX[k][1] : i, m = q >> 8, part = q & 255;
        const pt_t c = pt(mel(P[m].x, P[m + 1].x, part), mel(P[m].y, P[m + 1].y, part));
        // le morceau qui passe : de part et d'autre, jusqu'à 3,2 points
        int de = m, au = m + 1;
        while (de > 0 && longueur(P[de].x - c.x, P[de].y - c.y) < LOIN)
            de--;
        while (au + 1 < n && longueur(P[au].x - c.x, P[au].y - c.y) < LOIN)
            au++;
        pt_t S[14], C[30];
        int ns = 0;
        for (int l = de; l <= m && ns < 6; l++)
            S[ns++] = P[l];
        S[ns++] = c;
        for (int l = m + 1; l <= au && ns < 14; l++)
            S[ns++] = P[l];
        // on vide un couloir autour, puis on le retrace
        for (int l = 0; l < ns; l++)
        {
            const pt_t a = S[maxi(0, l - 1)], b = S[mini(ns - 1, l + 1)];
            const int dx = b.x - a.x, dy = b.y - a.y, lg = maxi(1, longueur(dx, dy)), nx = -dy * G / lg, ny = dx * G / lg;
            C[l] = pt(S[l].x + nx, S[l].y + ny);
            C[2 * ns - 1 - l] = pt(S[l].x - nx, S[l].y - ny);
        }
        cacher(V, C, 2 * ns);
        trait(V, S, ns, gris);
    }
}

// Les deux bras, à la taille du logo : ils partent du cou
static const int8_t BRAS_G[BRAS_N][2] = { { -1, 30 }, { -13, 26 }, { -20, 17 }, { -13, 8 }, { 0, 9 }, { 11, 16 }, { 22, 21 }, { 25, 12 }, { 19, 4 } };
static const int8_t BRAS_D[BRAS_N][2] = { { 1, 30 }, { 13, 25 }, { 19, 15 }, { 10, 5 }, { -3, 14 }, { -11, 19 }, { -22, 25 }, { -27, 18 }, { -25, 8 } };

// Tout pend d'un point au-dessus de l'écran, un peu de côté (0,046 radian)
static pt_t tourne(int x, int y)
{
    const int c = cosinus(482), s = sinus(482), dx = x - PT(32), dy = y + PT(8);
    return pt(PT(32) + ((dx * c - dy * s) >> 14), PT(-8) + ((dx * s + dy * c) >> 14));
}

void dessin_noeud(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    const int charge = borne(E->v[0], 0, 100), niveau = (borne(charge - 80, 0, 20) + 2) / 5, serre = niveau * 64;
    const int f = mel(310, 260, serre);                             // la largeur des bras : 1,21 à 1,02, en 1/256
    const pt_t cou = tourne(PT(32), PT(35));
    const poulpe_t C = { .x = cou.x, .y = cou.y, .r = PT(10), .rot = TOUR(0.5) + 482, .ey = 256 - serre * 3 / 256, .ecart = PT(4.8) };
    const int cx = (cosinus(482) * PT(2.73)) >> 14, cy = (sinus(482) * PT(2.73)) >> 14;
    pt_t *g = brouillon + 144, *d = brouillon + 200;
    for (int c = 0; c < 2; c++)
    {
        const int8_t (*B)[2] = c ? BRAS_D : BRAS_G;
        const int sens = c ? -1 : 1;
        pt_t A[BRAS_N + 1];
        A[0] = pt(cou.x + sens * cx, cou.y + sens * cy);
        for (int k = 0; k < BRAS_N; k++)
            A[k + 1] = tourne(PT(32) + PT(B[k][0]) * f / 256, PT(B[k][1] - 1) - (PT(0.6) * serre >> 8));
        lisser(c ? d : g, A, BRAS_N + 1, BEZ);
    }
    pt_t *P = brouillon;
    const int n = corps(P, &C, g, BRAS_PTS, d, BRAS_PTS);
    if (serrage != niveau)
    {
        chercher_croix(P, n);
        serrage = niveau;
    }
    souffler();
    croiser(V, P, n, GRIS(15));
    souffler();
    // ses yeux tournent : elle a le vertige
    yeux(V, &C, true, true, PT(-0.92), PT(0.92), PT(3), GRIS(15));
    char t[8];
    texte_a_droite(V, 3, PT(124), PT(5), "LOAD", GRIS(15));
    texte_a_droite(V, 8, PT(124), PT(26), nombre(t, charge, false), GRIS(15));
    }
