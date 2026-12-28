// SON, LA VUE DES SONS : une carte du ciel (`maquette/dessins-ds/ciel.js`). Une famille est une constellation, un son une étoile ; les
// familles voisines se devinent aux bords ; le son écouté ou gardé brille et bat à chaque note de la piste ; son nom est en grand.
// v : la figure (0 à 8), le rang du son dans sa famille, combien elle en a ; dits[0] : ce qui s'écrit à la place du nom de la figure
// (la carte : « CARD ») ; nom : le son.
//
// L'écart avec la maquette : le jeu n'a ni variation ni volume par son, donc ni ronde autour de l'étoile ni force à régler.
#include "dessins.h"
#include "poulpe.h"
#include "../trait/tampon.h"

#define FIGURES 9
#define PLACES 12
#define SANS 0xFF

static const char *const NOMS[FIGURES] = { "PADS", "BASSES", "KEYS", "LEADS", "BELLS", "PERC", "FX", "TEXTURES", "VOICES" };

// Douze places par figure, en points, reliées dans l'ordre où l'on passe d'un son au suivant.
static const uint8_t PLACE[FIGURES][PLACES][2] = {
    { {26,21},{33,16},{40,20},{37,29},{42,37},{58,42},{80,41},{104,25},{88,29},{80,17},{66,22},{56,31} },         // un cygne
    { {94,13},{112,15},{100,25},{84,24},{64,16},{40,15},{23,24},{25,35},{44,41},{55,33},{64,41},{86,37} },        // une baleine
    { {42,38},{30,38},{23,28},{30,18},{42,18},{49,28},{64,28},{78,28},{83,37},{89,28},{95,38},{105,28} },         // une clé
    { {23,17},{42,15},{54,39},{28,34},{61,33},{68,41},{76,34},{83,39},{90,30},{96,34},{103,24},{109,27} },        // un cerf-volant
    { {42,38},{50,32},{52,22},{58,16},{70,16},{76,22},{78,32},{86,38},{72,38},{64,42},{56,38},{64,11} },          // une cloche
    { {70,41},{56,41},{40,41},{46,31},{52,21},{57,13},{63,22},{69,31},{75,41},{88,37},{95,27},{102,17} },         // un triangle et sa baguette
    { {64,28},{70,24},{76,29},{69,35},{57,35},{48,28},{54,19},{70,15},{88,19},{95,30},{84,40},{60,43} },          // une spirale
    { {20,41},{31,35},{38,23},{56,15},{80,14},{106,20},{88,33},{66,39},{46,40},{48,30},{66,25},{84,21} },         // une feuille
    { {34,27},{46,19},{56,14},{64,18},{72,14},{82,19},{94,27},{80,38},{64,42},{48,38},{54,27},{74,27} },          // des lèvres
};
// Les traits de plus (a << 4 | b), et les traits de la suite qu'on ne trace pas (le bit du premier bout).
static const uint8_t EN_PLUS[FIGURES][4] = {
    { 0xB4, SANS, SANS, SANS }, { 0x02, 0xB2, SANS, SANS }, { 0x05, SANS, SANS, SANS }, { 0x03, 0x13, 0x24, SANS }, { 0xA0, 0x8A, 0x3B, 0x4B },
    { SANS, SANS, SANS, SANS }, { SANS, SANS, SANS, SANS }, { 0x81, 0x19, 0xB5, SANS }, { 0x90, 0x0A, 0xB6, SANS } };
static const uint16_t PAS_DE_TRAIT[FIGURES] = { 0, 0, 0, 1u << 3, 1u << 10, 1u << 8, 0, 1u << 8, 1u << 9 };

// Les traits d'une figure, dans l'ordre : ceux de la suite, puis ceux de plus. Rend leur nombre (16 au plus).
static int traits(int f, uint8_t T[16][2])
{
    int n = 0;
    for (int i = 0; i < PLACES - 1; i++)
        if (!(PAS_DE_TRAIT[f] >> i & 1))
            T[n][0] = (uint8_t)i, T[n][1] = (uint8_t)(i + 1), n++;
    for (int i = 0; i < 4 && EN_PLUS[f][i] != SANS; i++)
        T[n][0] = EN_PLUS[f][i] >> 4, T[n][1] = EN_PLUS[f][i] & 15, n++;
    return n;
}

// Les quatre branches d'une étoile, de `l` points, qui s'éteignent vers leur bout.
static void branches(const vue_t *V, int x, int y, int l, int de, int gris)
{
    for (int i = 0; i < 4; i++)
    {
        const pt_t P[2] = { pt(x, y), sur(x, y, l, i * TOUR(0.25) + de) };
        trait_degrade(V, P, 2, gris, gris / 4);
    }
}

// Une petite étoile, celle qu'on repose au tampon : `quoi` dit si elle a des branches.
static void petite(const vue_t *V, int x, int y, int gris, int rayons)
{
    if (!gris)
        return;
    grain_gros(V, x, y, gris, rayons ? 320 : 264);
    if (rayons)
        branches(V, x, y, PT(1.9), 0, gris);
}

static void voisine(const vue_t *V, int f, int gauche)
{
    uint8_t T[16][2];
    const uint8_t (*P)[2] = PLACE[f];
    int bord = P[0][0];
    for (int i = 1; i < PLACES; i++)
        bord = gauche ? maxi(bord, P[i][0]) : mini(bord, P[i][0]);
    const int d = gauche ? 6 - bord : 121 - bord, n = traits(f, T);
    for (int i = 0; i < n; i++)
    {
        const int a = P[T[i][0]][0] + d, b = P[T[i][1]][0] + d;
        if (maxi(a, b) < 0 || mini(a, b) > 127)
            continue;
        ligne(V, PT(a), PT(P[T[i][0]][1]), PT(b), PT(P[T[i][1]][1]), GRIS(4.03));
    }
    for (int i = 0; i < PLACES; i++)
        if (P[i][0] + d >= 0 && P[i][0] + d <= 127)
            grain(V, PT(P[i][0] + d), PT(P[i][1]), GRIS(8.5));
}

// La pieuvre cachée : une constellation de plus, à sa forme. Ses étoiles s'allument l'une après l'autre, puis elle cligne.
static void cachette(const vue_t *V, int f, int vie, uint32_t position)
{
    static const uint8_t OU[FIGURES][2] = { {110,43}, {44,34}, {66,24}, {84,26}, {20,36}, {24,32}, {24,34}, {110,42}, {20,42} };
    static const uint8_t PART_[7] = { 0, 20, 36, 50, 64, 80, 100 };
    const int x = PT(OU[f][0]), y = PT(OU[f][1]);
    const poulpe_t C = { .x = x, .y = y - PT(4), .r = PT(4.2) };
    pt_t *H = brouillon, S[11];
    const int n = tete(H, &C) - 1;
    S[0] = pt(x - PT(6), y - PT(1)); S[1] = pt(x - PT(2.5), y);
    for (int i = 0; i < 7; i++)
        S[2 + i] = H[(PART_[i] * n + 50) / 100];
    S[9] = pt(x + PT(2.5), y); S[10] = pt(x + PT(6), y - PT(1));
    const int m = vie * 11;                                                 // en 1/255 d'étoile
    for (int i = 1; i < 11; i++)
        if (m >= (i + 1) * 255)
            ligne(V, S[i - 1].x, S[i - 1].y, S[i].x, S[i].y, GRIS(7));
    for (int i = 0; i < 11; i++)
        if (m > i * 255)
        {
            int c = maxi(0, cosinus((int)(position * 32u & 0xFFFF) - i * 65536 / 11));   // un tour en deux noires
            c = c * c >> 14;
            c = c * c >> 14;
            grain(V, S[i].x, S[i].y, GRIS(11) + ((GRIS(4) * c) >> 14));
        }
    if (vie > 229)
        for (int c = -1; c <= 1; c += 2)
            grain(V, x + c * PT(2), y - PT(9), position % PAS(16) > PAS(14.8) ? GRIS(4) : GRIS(15));
}

void dessin_ciel(const vue_t *V, const etat_t *E, const musique_t *M)
{
    static uint16_t H[PLACES];
    static int8_t fait = -1;
    const int f = borne(E->v[0], 0, FIGURES - 1), s = maxi(0, E->v[1]), page = s / PLACES * PLACES;
    const int nb = borne(E->v[2] - page, 2, PLACES), ici = mini(s - page, nb - 1);
    if (fait != f)
    {
        fait = (int8_t)f;
        for (int i = 0; i < PLACES; i++)
            H[i] = (uint16_t)hasard(i + f * 13, 5);
    }
    // les places qui ont une étoile, et celle du son choisi
    int prises = 0, choisie = 0;
    for (int i = 0; i < nb; i++)
    {
        const int r = (i * 2 * (PLACES - 1) + (nb - 1)) / (2 * (nb - 1));
        prises |= 1 << r;
        if (i == ici)
            choisie = r;
    }
    const uint8_t (*P)[2] = PLACE[f];
    const int x = PT(P[choisie][0]), y = PT(P[choisie][1]);
    const vue_t F = vue_fenetre(V, 0, 11, 127, 44);

    voisine(&F, (f + FIGURES - 1) % FIGURES, 1);
    voisine(&F, (f + 1) % FIGURES, 0);
    souffler();

    // la constellation : ses traits s'arrêtent avant ses étoiles
    uint8_t T[16][2];
    const int n = traits(f, T);
    for (int i = 0; i < n; i++)
    {
        const int ax = PT(P[T[i][0]][0]), ay = PT(P[T[i][0]][1]), bx = PT(P[T[i][1]][0]), by = PT(P[T[i][1]][1]);
        const int l = maxi(1, longueur(bx - ax, by - ay)), u = (bx - ax) * PT(2) / l, v = (by - ay) * PT(2) / l;
        ligne(&F, ax + u, ay + v, bx - u, by - v, GRIS(6.5));
    }
    souffler();
    for (int i = 0; i < PLACES; i++)
    {
        const int a = PT(P[i][0]), b = PT(P[i][1]);
        if (i == choisie)
            continue;
        if (!(prises >> i & 1))
        {
            grain(&F, a, b, GRIS(6.5));
            continue;
        }
        // elle scintille : de temps en temps, un éclat
        int c = maxi(0, cosinus((int)((M->position * 16u + H[i]) & 0xFFFF)));
        c = c * c >> 14;
        c = c * c >> 14;
        c = c * c >> 14;
        const int gris = GRIS(9) + (int)((GRIS(3) * (uint32_t)H[i]) >> 16) + ((GRIS(3) * c) >> 14);
        tampon(&F, petite, H[i] > 26214, a, b, mini(gris, 240), (boite_t){ PT(-3), PT(-3), PT(3), PT(3) });
    }
    souffler();

    // l'étoile choisie, qui bat à chaque note
    pt_t *Q = brouillon;
    cacher(&F, Q, arc(Q, x, y, PT(5.73), PT(5.73), 0, TOUR(1), 0));
    int l = PT(6.55);
    if (E->piste >= 0 && E->piste < 4 && M->note[E->piste].age < PAS(16))
    {
        const note_jouee_t *N = &M->note[E->piste];
        l += ((PT(1.27) * N->force / 127) * decroit((N->age * 230) >> 8)) >> 8;
    }
    grain_gros(&F, x, y, GRIS(15), 540);
    branches(&F, x, y, l, 0, GRIS(15));
    branches(&F, x, y, PT(2.36), TOUR(0.125), GRIS(10.5));

    if (E->cachette)
        cachette(&F, f, E->cachette, M->position);
    souffler();

    // en haut, la famille ; en bas, le nom, au plus grand qui tienne
    const char *fam = E->dits[0] ? E->dits[0] : NOMS[f], *nom = E->nom ? E->nom : "";
    texte(V, 0, maxi(PT(1), PT(16) - PT(largeur_texte(0, fam) + 6) / 2) + PT(3), PT(3), fam, GRIS(7));
    char t[40];
    int r = largeur_texte(4, nom) <= 100 ? 4 : largeur_texte(3, nom) <= 126 ? 3 : 2;
    court(t, sizeof(t), nom, 31);
    for (int k = 30; k > 1 && r == 2 && largeur_texte(2, t) > 126; k--)
        court(t, sizeof(t), nom, k);
    const int w = largeur_texte(r, t);
    texte(V, r, mini(maxi(PT(1), PT(48) - PT(w) / 2), PT(127 - w)), PT(62 - 4 * r), t, GRIS(15));
}
