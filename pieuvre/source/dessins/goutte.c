// SON, UN FÛT DE PRÈS (`maquette/dessins/goutte.js`) : une goutte tombe à chaque coup et l'eau fait sa couronne. L'accord change la goutte
// (aiguë : petite), le timbre découpe la couronne, le déclin la dresse et la déchire, le volume jette des embruns. La goutte du prochain
// coup pend déjà en haut : on la voit venir. v : TUNE (-24 à 24), TONE, DECAY, LEVEL (0 à 100) ; dits : ces valeurs telles que l'écran du
// bas les écrit ; plus : un fut_t.
//
// Porté sans la cachette (la page n'en demande pas). En plus de la maquette : un fût que le coup d'un autre étouffe (CHOKE) voit sa
// couronne retomber d'un coup.
#include "futs.h"
#include "../trait/tampon.h"

#define CX PT(96)
#define Y PT(34)
#define EMBRUNS 90

// Ce que le hasard donne à chaque embrun, calculé une fois : quand il part, de quel côté, à quelle vitesse, son gris
static struct { uint8_t quand, gris; int16_t cote, vite; } EMBRUN[EMBRUNS];
static void preparer(void)
{
    static bool fait; if (fait) return; fait = true;
    for (int i = 0; i < EMBRUNS; i++)
    {
        const int w = ((i * TOUR(0.618) & 65535) - 32768) >> 7;
        EMBRUN[i].quand = (uint8_t)(PAS(0.1) + (hasard(i, 5) * PAS(0.3) >> 16)); EMBRUN[i].gris = (uint8_t)mel(GRIS(15), GRIS(7), hasard(i, 6) >> 8);
        EMBRUN[i].cote = (int16_t)w; EMBRUN[i].vite = (int16_t)(mel(PT(34), PT(20), absolu(w)) * mel(PART(0.4), PART(1.15), hasard(i, 2) >> 8) >> 8);
    }
}

// La couronne : ce dont ses deux bords ont besoin, calculé une fois par image
typedef struct { int dents, rr, ouvre, h, dent, rond; } couronne_t;      // rr, h en PT ; ouvre : ce qu'une pointe s'écarte en plus ; le reste, sur 256

// Le creux entre deux pointes, à la place s (en 1/65536) : 256 sur une pointe, 0 au fond ; rond ou aigu selon le timbre
static int creux(const couronne_t *C, int s)
{
    static const uint16_t AIGU[17] = { 0, 1, 3, 6, 12, 20, 30, 42, 56, 72, 91, 112, 136, 162, 191, 222, 256 };        // x puissance 2,2
    s &= 65535;
    const int c = absolu(cosinus(s / 2)) >> 6, x = absolu(2 * s - 65536) >> 4, i = mini(x >> 8, 15);
    return mel(c, AIGU[i] + ((AIGU[i + 1] - AIGU[i]) * (x - (i << 8)) >> 8), C->rond);
}
// Le bord de la couronne, à la place X (de -1024 à 1024) ; cote : -1 au fond, 1 devant
static pt_t bord(const couronne_t *C, int X, int cote)
{
    const int q = creux(C, (X + 1024) * (C->dents - 1) * 32 + (cote > 0 ? 0 : 32768));
    const int vue = (C->rr * (1048576 - X * X) >> 22) * cote;                                               // rr × K × (1 - X²)
    return pt(CX + (X * (C->rr + (C->ouvre * q >> 8)) >> 10), Y + vue - (C->h * (256 - C->dent + (C->dent * q >> 8)) >> 8));
}
#define BORD 31
static int le_bord(const couronne_t *C, pt_t *P, int cote)
{   // chaque pointe tombe sur un point
    const int par = C->dents > 4 ? 6 : C->dents > 3 ? 8 : 12, m = (C->dents - 1) * par;
    for (int i = 0; i <= m; i++) P[i] = bord(C, i * 2048 / m - 1024, cote);
    return m + 1;
}
// Vider entre deux bords, deux dents à la fois : une forme qui en aurait six côte à côte passerait les huit croisements de `cacher`
static void cacher_entre(const vue_t *V, const pt_t *A, const pt_t *B, int n)
{
    for (int de = 0; de < n - 1; de += 12)
    {
        pt_t P[14]; int m = 0; const int a = mini(de + 12, n - 1);                                          // un point sur deux suffit
        for (int i = de; i <= a; i += 2) P[m++] = A[i];
        for (int i = a; i >= de; i -= 2) P[m++] = B[i];
        cacher(V, P, m);
    }
}
// Un trait s'arrête au flanc : seule sa part en deçà se trace
static bool en_deca(const pt_t *F, int nf, pt_t p)
{
    if (absolu(p.x - CX) < F[0].x - CX - PT(0.4)) return true;                                               // il s'évase
    int k = 0; while (k < nf - 2 && F[k + 1].y > p.y) k++;                                                   // le flanc monte
    const int d = F[k].y - F[k + 1].y, x = d > 0 ? F[k].x + (F[k + 1].x - F[k].x) * borne(F[k].y - p.y, 0, d) / d : F[k].x;
    return absolu(p.x - CX) < x - CX - PT(0.4);
}
static void coupe(const vue_t *V, const pt_t *P, int n, const pt_t *F, int nf, int gris)
{
    pt_t *Q = brouillon; int m = 0; bool avant = false;
    for (int i = 0; i < n; i++)
    {
        const bool ici = en_deca(F, nf, P[i]);
        if (i && ici != avant)
        {   // où il passe le flanc : on s'en approche de moitié en moitié
            pt_t d = P[ici ? i : i - 1], h = P[ici ? i - 1 : i];
            for (int k = 0; k < 4; k++) { const pt_t c = pt((d.x + h.x) / 2, (d.y + h.y) / 2); if (en_deca(F, nf, c)) d = c; else h = c; }
            Q[m++] = d; if (!ici) { trait(V, Q, m, gris); m = 0; }
        }
        if (ici) Q[m++] = P[i];
        avant = ici;
    }
    if (m > 1) trait(V, Q, m, gris);
}
// Une perle au-dessus de chaque pointe, en tampon
static void une_perle(const vue_t *V, int x, int y, int gris, int quoi) { trait_epais(V, &(pt_t){ (int16_t)x, (int16_t)y }, 1, gris, quoi); }
static void perles(const vue_t *V, const couronne_t *C, int cote, int32_t age, int mordant, int n)
{
    static const uint8_t LANCE[3] = { 255, 102, 204 }; const int nb = C->dents - (cote < 0), saut = (PT(1) + (PT(3) * mordant >> 8)) * borne(age - PAS(0.3), 0, 256) >> 8;
    for (int k = 0; k < nb; k++)
    {
        const int X = (2 * k + (cote < 0)) * 1024 / (C->dents - 1) - 1024, l = PT(3) + (saut * LANCE[((absolu(X) * 7 + 512) >> 10) % 3] >> 8); const pt_t p = bord(C, X, cote);
        tampon(V, une_perle, cote > 0 ? PART(3.3) : PART(1.6), p.x + (X * l >> 10) * 2 / 5, p.y - l, cote > 0 ? n : n * 5 / 8, (boite_t){ PT(-1.6), PT(-1.6), PT(1.6), PT(1.6) });
    }
}
// Un rond couché sur l'eau : aplati quatre fois, il lui faut bien moins de points qu'à un cercle
static void rond_d_eau(const vue_t *V, int R, int de, int m, int gris)
{   // de `de` au tour entier, ou à son symétrique, en m pas
    pt_t *P = brouillon; for (int i = 0; i <= m; i++) { const int a = de + i * (65536 - 2 * de) / m; P[i] = pt(CX + (R * sinus(a) >> 14), Y - (R * cosinus(a) >> 16)); }
    trait(V, P, m + 1, gris);
}
static void une_goutte(const vue_t *V, int x, int y, int gris, int r)
{
    pt_t *P = brouillon; int n = arc(P, x, y, r, r, TOUR(0.17), TOUR(0.83), 0); const pt_t haut = pt(x, y - r * 23 / 10), gauche = P[n - 1], droite = P[0];
    n += bezier(P + n, gauche, pt(x - r / 2, y - r * 23 / 20), pt(x, y - r * 3 / 2), haut, 6); n += bezier(P + n, haut, pt(x, y - r * 3 / 2), pt(x + r / 2, y - r * 23 / 20), droite, 6);
    cacher(V, P, n); trait(V, P, n, gris);
}

static void la_goutte(const vue_t *V, int y, int r, int gris)
{   // entière, elle est en tampon (la plus grosse n'y tient pas)
    if (r > PT(4.7)) une_goutte(V, CX, y, gris, r); else tampon(V, une_goutte, r, CX, y, gris, (boite_t){ (int16_t)(-r - PT(0.5)), (int16_t)(-r * 23 / 10 - PT(0.5)), (int16_t)(r + PT(0.5)), (int16_t)(r + PT(0.5)) });
}

void dessin_goutte(const vue_t *V, const etat_t *E, const musique_t *M)
{
    // à l'arrêt : un pas après le coup du kick et de la caisse, trois après celui du charley, dont la goutte suivante part
    static const coup_t REPOS_[3] = { { PAS(1.1), PAS(2.9), 127, 127 }, { PAS(1.1), PAS(6.9), 127, 127 }, { PAS(3.1), PAS(0.9), 99, 99 } };
    preparer(); const fut_t *F = E->plus; const int fut = borne(F->fut, 0, 2); const coup_t C = F->joue ? M->coup[fut] : REPOS_[fut]; const bool libre = E->actif < 0;
    #define PART_(q, r) (libre || E->actif == (q) || E->actif == (r) ? 256 : 128)                            // ce que règle la croix reste clair
    const int timbre = E->v[1] * 256 / 100, mordant = E->v[2] * 256 / 100, bruit = E->v[3], grosse = borne((24 - E->v[0]) * 256 / 48, 0, 256), force = C.force * 256 / 127;
    const int32_t age = C.age; const int fort = mel(PART(0.6), 256, force), r = mel(PT(1.6), PT(5.4), grosse);

    // la couronne : elle se dresse d'un coup, tient, et retombe
    int e = age >= PAS(3) ? 0 : lisse(age * 10 / 7) * (256 - lisse((age - PAS(1.4)) * 5 / 8)) >> 8; if (F->etouffe < JAMAIS) e = e * (256 - lisse(F->etouffe * 3)) >> 8;
    const int rb = (mel(PT(15), PT(19), grosse) + 32) & ~63; couronne_t W = { .dents = 3 + (timbre * 34 / 10 + 128) / 256, .rr = rb + (PT(7) * e >> 8), .ouvre = (PT(3) * mordant >> 8) * e >> 8, .dent = mel(PART(0.35), PART(0.8), mordant), .rond = borne(timbre * 8 / 5, 0, 256) };
    W.h = (mel(PT(8), PT(21), mordant) * mel(PART(0.75), 256, force) >> 8) * e >> 8;
    const int n = (GRIS(15) * PART_(1, 2) >> 8) * borne(e * 8 / 5, 0, 256) >> 8;
    // l'eau : le rond qui s'en va du coup, puis un autre
    bool ronds = false;
    for (int k = 0; k < 2; k++)
    {
        const int32_t d = age - (k ? PAS(2.6) : PAS(0.4)); const int R = rb + PT(9) + (int)mini(d, PAS(9)) * 3 / 2; if (d <= 0 || R >= PT(38)) continue;
        const int u = (R - PT(18)) * 256 / PT(22), g = ((GRIS(9) * fort >> 8) * PART_(-2, -2) >> 8) * (256 - (u * u >> 8) * u / 256) >> 8;
        rond_d_eau(V, R, 0, 24, g); ronds = true;
    }
    if (W.h > PT(1.5))
    {
        static pt_t FOND_[BORD], FACE[BORD], FLANC[9]; const int nf = le_bord(&W, FOND_, -1), na = le_bord(&W, FACE, 1); const pt_t haut = bord(&W, 1024, 1);
        const int ns = bezier(FLANC, pt(CX + rb, Y), pt(CX + rb + PT(1), Y - W.h / 2), pt(CX + W.rr - PT(1), Y - W.h * 3 / 5), haut, 6);
        if (ronds) cacher_entre(V, FOND_, FACE, nf);                                                         // derrière la couronne, il n'y a qu'eux
        coupe(V, FOND_, nf, FLANC, ns, n * 27 / 64); perles(V, &W, -1, age, mordant, n); souffler();
        for (int i = 0; i < na; i++) { const int X = i * 2048 / (na - 1) - 1024; FOND_[i] = pt(CX + (X * rb >> 10), Y + (rb * (int)racine((uint32_t)(1048576 - X * X)) >> 12)); }
        cacher_entre(V, FACE, FOND_, na); rond_d_eau(V, rb, TOUR(0.25), 11, n / 2); coupe(V, FACE, na, FLANC, ns, n);
        trait(V, FLANC, ns, n); for (int i = 0; i < ns; i++) FLANC[i].x = (int16_t)(2 * CX - FLANC[i].x);
        trait(V, FLANC, ns, n); perles(V, &W, 1, age, mordant, n); souffler();
    }
    // les embruns : jetés autour, chacun sur sa courbe
    const int vif = fort * PART_(3, 3) >> 8;
    if (age < PAS(3.5)) for (int i = 0, nb = mini((bruit * 9 + 5) / 10, EMBRUNS); i < nb; i++)
    {
        const int a = age - EMBRUN[i].quand; if (a <= 0 || a >= PAS(3)) continue;                             // sur 256, au plus 768
        const int x = CX + (EMBRUN[i].cote * (rb + PT(4) + a * 17 / 4) >> 8), y = Y - PT(3) - (a * EMBRUN[i].vite >> 8) + (a * a * 15 >> 11);
        if (y >= Y + PT(4) || (y <= PT(20) && x <= PT(62)) || y < 0 || x > PT(128)) continue;
        const int g = (EMBRUN[i].gris * vif >> 8) * (65536 - a * a * 25 / 256) >> 16; if (g > GRIS(0.6)) grain(V, x, y, g);
    }
    // le coup : la goutte vient d'entrer, l'eau se creuse
    if (age < PAS(0.5)) { const int R = PT(6) + age * 11 / 2; rond_d_eau(V, R, 0, 24, (GRIS(15) * PART_(-2, -2) >> 8) * (256 - age * 8 / 5) >> 8); }
    // la goutte : celle du prochain coup se forme en haut, puis tombe
    const int neuve = age >= PAS(1) ? 256 : lisse(age * 10 / 9), chute = borne(256 - mini(C.dans, PAS(2)) * 10 / 11, 0, 256);
    if (neuve > PART(0.2))
    {
        const int y = mel(r * 23 / 10 + PT(1), Y, chute * chute >> 8), queue = y - r * 23 / 10 - PT(2);
        if (chute > 0 && queue > 0) trait_degrade(V, (pt_t[2]){ pt(CX, 0), pt(CX, queue) }, 2, 0, GRIS(7) * chute >> 8);
        if (neuve < 256) une_goutte(V, CX, y, GRIS(15) * PART_(0, 0) >> 8, r * neuve >> 8); else la_goutte(V, y, r, GRIS(15) * PART_(0, 0) >> 8);
    }

    static const char *const NOMS[4] = { "TUNE", "TONE", "DECAY", "LEVEL" };
    texte(V, 4, PT(1), PT(1), E->nom ? E->nom : "", libre ? GRIS(15) : GRIS(8));
    for (int i = 0; i < 4; i++)
    {
        char t[8]; const int x = PT(16) + i * PT(32); texte_au_centre(V, 0, x, PT(45), NOMS[i], gris_mot(E->actif, i));
        texte_au_centre(V, 3, x, PT(51), E->dits[i] ? E->dits[i] : nombre(t, E->v[i], !i), gris_nombre(E->actif, i));
    }
}
