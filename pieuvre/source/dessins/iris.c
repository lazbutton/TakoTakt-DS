// SON, FILTRE : l'iris d'un objectif (`maquette/dessins-ds/iris.js`). La coupure l'ouvre ; la résonance fait sonner son bord, en
// anneaux ; le mordant courbe ses lames ; le bruit y met de la poussière. Il respire à chaque note de la piste.
//
// Porté sans ce que le jeu ne montre jamais (la page Son lui donne un nom et une piste vides, et ne cache pas la pieuvre derrière) :
// le nom du son, le cartouche de la piste, la cachette.
#include "dessins.h"

#define LAMES 7
#define CX PT(64)
#define CY PT(25)
#define R PT(25)

// Ce qui se calcule une fois : la bague, le hasard des grains.
static pt_t BAGUE[ARC_POINTS]; static int nb_bague;
static uint8_t H_RAYON[64], H_ANGLE[64], H_GRIS[48];
static void preparer(void)
{
    if (nb_bague) return;
    nb_bague = arc(BAGUE, CX, CY, R, R, 0, TOUR(1), 0);
    for (int i = 0; i < 64; i++) { H_RAYON[i] = (uint8_t)(hasard(i, 7) >> 8); H_ANGLE[i] = (uint8_t)(hasard(i, 3) >> 8); if (i < 48) H_GRIS[i] = (uint8_t)(hasard(i, 9) >> 8); }
}

// Un coin de l'ouverture (l'angle de la lame k), à q points du centre.
static int angle(int k, int t0) { return k * 65536 / LAMES + t0; }

// Le bord d'une lame : il suit un côté de l'ouverture, puis file jusqu'à la bague. Le même pour les sept, à une rotation près :
// `s`, le long du côté ; `w`, de combien il s'en écarte vers le dedans.
#define PROFIL 24
static int profil(pt_t *P, int q, int mordant)
{
    int cote = (q * 14217) >> 14, creux = (q * 14761) >> 14, fin = 0;               // 2 sin(π/7) et cos(π/7)
    #define ECART(s) ((int)(((int64_t)(s) * ((s) - cote) >> 6) * mordant * 154 / (R * 1024)))        // s (s - l) × mordant × 0,6 / R
    for (int s = 0; s < 3 * R; s += PT(0.5))
    {
        int u = s - cote / 2, v = creux - ECART(s);
        if (s * 5 > cote * 3 && u * u + v * v > R * R) break;
        fin = s;
    }
    int n = mordant ? borne(2 + mordant * fin / (PT(2.8) * 256), 3, PROFIL - 1) : 1;       // juste assez pour que la courbe n'ait pas de facettes ; droite, aucun
    for (int i = 0; i <= n; i++) { int s = fin * i / n; P[i] = pt(s, ECART(s)); }
    #undef ECART
    return n + 1;
}

static void iris(const vue_t *V, const int w[4], int n, const int fort[4], int graine)
{
    static pt_t P[PROFIL], Q[PROFIL];
    int q = mel(PT(2), PT(21.5), w[0]), t0 = TOUR(0.012) + ((w[0] * 6554) >> 8);
    trait(V, BAGUE, nb_bague, (GRIS(9) * n) >> 8);
    int m = profil(P, q, w[2]), g = maxi(n, maxi(fort[0], fort[2]));
    for (int k = 0; k < LAMES; k++)
    {
        pt_t a = sur(CX, CY, q, angle(k, t0)); int milieu = angle(k, t0) + 65536 / (2 * LAMES), c = cosinus(milieu), s = sinus(milieu);
        for (int i = 0; i < m; i++) Q[i] = pt(a.x + ((c * P[i].x - s * P[i].y) >> 14), a.y + ((s * P[i].x + c * P[i].y) >> 14));
        trait_degrade(V, Q, m, (GRIS(15) * g) >> 8, (GRIS(6) * g) >> 8);
    }
    // la résonance : le bord se répète vers le dedans, de moins en moins
    static const uint8_t FORCE[4] = { GRIS(12), GRIS(7.68), GRIS(4.92), GRIS(3.15) };
    for (int j = 1; j <= (w[1] * 4 + 255) >> 8; j++)
    {
        int gris = (((FORCE[j - 1] * mini(w[1] * 4 - (j - 1) * 256, 256)) >> 8) * maxi(n, fort[1])) >> 8, dedans = q - j * PT(3);
        if (dedans < PT(1.2) || gris < GRIS(3.4)) break;
        for (int k = 0; k <= LAMES; k++) Q[k] = sur(CX, CY, dedans, angle(k, t0));
        trait(V, Q, LAMES + 1, gris);
    }
    // le bruit : des grains bien répartis, chacun d'un point ; N = bruit × 48
    int N = w[3] * 48, vif = maxi(n, fort[3]);                                              // en 1/256 de grain
    for (int i = 0; i * 256 < N; i++)
    {
        int part = racine((uint32_t)(i * 256 + 77 + ((H_RAYON[i + graine] * 154) >> 8)) * 65536 / (uint32_t)N);       // 256 pour 1
        pt_t p = sur(CX, CY, (part * (q - PT(2))) >> 8, i * TOUR(0.618) + H_ANGLE[i + graine] * TOUR(0.12) / 256);
        grain(V, p.x, p.y, (mel(GRIS(7), GRIS(15), H_GRIS[i]) * vif) >> 8);
    }
}

void dessin_iris(const vue_t *V, const etat_t *E, const musique_t *M)
{
    static const char *const NOMS[4] = { "CUTOFF", "RESO", "DRIVE", "NOISE" };
    static const struct { uint8_t x, y; int8_t dx; } OU[4] = { { 16, 24, 0 }, { 43, 44, -7 }, { 85, 44, 7 }, { 112, 24, 0 } };
    const bool libre = E->actif < 0; int w[4], fort[4]; preparer();
    for (int i = 0; i < 4; i++) { w[i] = (E->v[i] * 256 + 50) / 100; fort[i] = E->actif == i ? 256 : 0; }
    // il respire : chaque note l'ouvre un peu, puis il retombe
    if (E->piste >= 0 && E->piste < 4 && M->note[E->piste].age < PAS(16))
    {
        const note_jouee_t *N = &M->note[E->piste];
        int souffle = (((N->force * 516) >> 8) * mini(256, N->age * 3) >> 8) * decroit((N->age * 141) >> 8) >> 8;
        w[0] = borne(w[0] + (((13 + ((33 * w[0]) >> 8)) * souffle) >> 8), 0, 256);
    }
    iris(V, w, libre ? 256 : PART(0.62), fort, (int)(M->position / PAS(2)) & 15);
    for (int i = 0; i < 4; i++)
    {
        const int x = PT(OU[i].x), y = PT(OU[i].y); char t[8];
        texte_au_centre(V, 0, x + PT(1) * OU[i].dx, y, NOMS[i], gris_mot(E->actif, i));
        texte_au_centre(V, 3, x, y + PT(7), nombre(t, E->v[i], false), gris_nombre(E->actif, i));
        if (OU[i].y >= 40) continue;
        // l'aplomb : jusqu'en bas, sous sa valeur
        const pt_t P[2] = { pt(x, y + PT(23)), pt(x, PT(63)) };
        if (E->actif == i) trait(V, P, 2, GRIS(15)); else trait_tirets(V, P, 2, libre ? GRIS(5) : GRIS(3), (tirets_t){ PT(1), PT(1), 0 });
    }
}
