// SON, UN SAMPLE (`maquette/dessins-ds/ciseaux.js`) : des ciseaux dans un ruban de papier où l'onde est dessinée. On garde ce qui est entre
// les deux coupes (la boucle, la fenêtre d'un nuage, tout le son d'un fût), le reste tombe. Quand on joue, la lecture noircit le ruban, dans
// son sens. v : la première coupe, la seconde (0 à 100, sur le son entier), à l'envers (0, 1), - ; dits : la rangée de réglages où est la
// croix, telle que l'écran du bas l'écrit ; plus : un ruban_t (l'onde, la lecture, les libellés).
//
// Porté sans la cachette (la page n'en demande pas), ni la hauteur de l'onde (LEVEL, que le jeu n'a pas : 85 toujours, comme la page de la
// maquette). En plus : un son dont la note commence par la tête garde tout son ruban (`entier`), les ciseaux y marquent la boucle.
#include "futs.h"
#include "../trait/fin.h"
#include "../trait/tables.h"
#include "../trait/tampon.h"

#define X0 PT(8)
#define X1 PT(119)
#define DESSUS PT(21)
#define DESSOUS PT(41)
#define MI PT(31)
#define PIVOT PT(14)
#define HAUTEUR_ PT(7.225)

static int a_la_place(int c) { return PT((X0 * 100 + (X1 - X0) * c + 3200) / 6400); }       // au point entier

// Une moitié de ciseaux, l'autre est son reflet, autour du pivot : la pointe, où la branche rejoint son anneau, l'anneau, le galbe de la lame.
static const struct { pt_t pointe, branche, anneau, avant, galbe; } LAMES[3] = {        // au repos ; un cran, puis l'autre
    { { 234, 554 }, { -223, -333 }, { -315, -472 }, { 91, 109 }, { 151, 242 } },
    { { 288, 528 }, { -252, -319 }, { -356, -449 }, { 105, 102 }, { 174, 226 } },
    { { 84, 596 }, { -141, -353 }, { -203, -507 }, { 50, 123 }, { 84, 273 } } };
static void un_anneau(const vue_t *V, int x, int y, int gris, int quoi) { (void)quoi; rond(V, x, y, PT(2.6), gris); }
static void des_ciseaux(const vue_t *V, int x, int ouverts, int gris)
{
    #define AU(p) pt(x + k * LAMES[ouverts].p.x, PIVOT + LAMES[ouverts].p.y)
    pt_t P[BEZIER_POINTS + 1]; const pt_t pivot = pt(x, PIVOT);
    for (int k = -1; k <= 1; k += 2)
    {
        P[0] = AU(pointe); P[1] = pivot; P[2] = AU(branche); trait(V, P, 3, gris);
        const int n = bezier(P, pivot, AU(avant), AU(galbe), AU(pointe), 6); trait(V, P, n, gris * 3 / 5);
        const pt_t c = AU(anneau); tampon(V, un_anneau, 0, c.x, c.y, gris, (boite_t){ PT(-4), PT(-4), PT(4), PT(4) });
    }
    #undef AU
}

typedef struct { const ruban_t *R; int vus, lu; bool envers; } lit_t;        // vus : le gris de ce qui n'est pas lu ; lu : la place de la lecture, -1
// Une crête tous les deux points, comme la maquette ; moins nombreuses, elles se partagent le ruban
static int crete(const ruban_t *R, int i, int *x) { *x = X0 + (R->nb > 54 ? PT(2) * i : PT(110) * i / maxi(R->nb - 1, 1)); return R->onde[i] * HAUTEUR_ / R->haut; }
// Un brin de l'onde, debout : ce que `ligne` tracerait, trois fois plus vite. Il y en a cinquante-cinq, tous debout : leurs colonnes ont la
// même clarté de haut en bas (à demi couverte, à demi claire).
static void brin(const vue_t *V, int x, int c, int h, int gris)
{
    FIN_SEUL(ligne(V, x, c - h, x, c + h, gris)); FIN((void)0);
    const int X = (V->x + x * V->z + 2) >> 2, w = V->gras * mel(PART(0.56), PART(0.84), gris * 256 / GRIS(15)) >> 9, clair = T_CLARTE[gris];                // en 1/256 de pixel
    const int j0 = maxi((V->y + (c - h) * V->z - w * 2 + 512) >> 10, V->y0), j1 = mini(maxi((V->y + (c + h) * V->z + w * 2 + 512) >> 10, j0 + 1), V->y1) - 1;
    if (j1 < j0) return;
    for (int i = maxi((X - w - 128) >> 8, V->x0), fin = mini((X + w + 128) >> 8, V->x1 - 1); i <= fin; i++)
    {
        const int k = borne(w + 128 - absolu(i * 256 + 128 - X), 0, 256), v = (clair * k >> 8) & 0xf8; if (!v) continue;
        uint8_t *p = &ecran_image[V->ecran][j0][i]; for (int j = j0; j <= j1; j++, p += ECRAN_L) if (*p < v) *p = (uint8_t)(v | V->teinte);
    }
    ecran_salir(V->ecran, j0, j1);
}
// Un morceau tombé, de x à y : `cote` -1 à gauche de la première coupe, 1 à droite de la seconde ; il a glissé de trois points du côté de la coupe
static int tombe(int x, int y, int cote, int q) { const int u = (cote < 0 ? q - x : y - q) * 256 / maxi(y - x, 1); return PT(3) * (u * (int)racine((uint32_t)u << 8) >> 8) >> 8; }
static void morceau(const vue_t *V, const ruban_t *R, int x, int y, int cote, int gris)
{
    pt_t *P = brouillon; int n = 0; const int m = borne((y - x) / PT(6), 2, 16);
    for (int i = 0; i <= m; i++) { const int q = x + (y - x) * i / m; P[n++] = pt(q, DESSUS + tombe(x, y, cote, q)); }
    for (int i = m; i >= 0; i--) { const int q = x + (y - x) * i / m; P[n++] = pt(q, DESSOUS + tombe(x, y, cote, q)); }
    P[n] = P[0]; trait(V, P, n + 1, gris);
    for (int i = 0; i < R->nb; i++) { int q; const int h = crete(R, i, &q), c = MI + tombe(x, y, cote, borne(q, x, y)); if (q >= x + PT(2) && q <= y - PT(2)) brin(V, q, c, h, gris); }
}
static void garde(const vue_t *V, const lit_t *L, int x, int y, int gris)
{
    trait(V, (pt_t[5]){ pt(x, DESSUS), pt(y, DESSUS), pt(y, DESSOUS), pt(x, DESSOUS), pt(x, DESSUS) }, 5, gris);
    for (int i = 0; i < L->R->nb; i++)
    {
        int q; const int h = crete(L->R, i, &q); if (q < x + PT(2) || q > y - PT(2)) continue;
        const int loin = L->envers ? q - L->lu : L->lu - q; brin(V, q, MI, h, L->lu < 0 || loin < 0 ? L->vus : mel(GRIS(15), GRIS(9), mini(loin / 10, 256)));
    }
}

void dessin_ciseaux(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M; const ruban_t *R = E->plus; const bool libre = E->actif < 0; const int debut = E->v[0], fin = maxi(E->v[1], debut + 2), a = a_la_place(debut), b = mini(X1 + PT(2), a_la_place(fin));
    const lit_t L = { R, libre ? GRIS(9) : E->actif == 3 ? GRIS(15) : GRIS(6), R->lecture < 0 ? -1 : X0 + (X1 - X0) * R->lecture / LU, E->v[2] };
    if (a - X0 > PT(3) && !R->entier) morceau(V, R, X0, a - PT(3), -1, libre || E->actif == 0 ? GRIS(4) : GRIS(3));
    if (X1 - b > PT(3)) morceau(V, R, b + PT(3), X1, 1, libre || E->actif == 1 ? GRIS(4) : GRIS(3));
    garde(V, &L, R->entier ? X0 : a, b, libre ? GRIS(13) : GRIS(9)); souffler();
    if (L.lu >= 0) ligne(V, L.lu, DESSUS - PT(2), L.lu, DESSOUS + PT(2), libre || E->actif == 2 ? GRIS(15) : GRIS(9));

    // une paire de ciseaux par coupe, un coup de lame par cran ; trop près l'une de l'autre, il n'en reste qu'une
    const bool seule = b - a < PT(17);
    if (!seule || E->actif != 1) des_ciseaux(V, a, E->actif == 0 ? 1 + debut % 2 : 0, libre || E->actif == 0 ? GRIS(15) : GRIS(5));
    if (!seule || E->actif == 1) des_ciseaux(V, b, E->actif == 1 ? 1 + E->v[1] % 2 : 0, libre || E->actif == 1 ? GRIS(15) : GRIS(5));

    for (int i = 0; i < 4; i++)
    {   // une valeur en chiffres est en grand ; un mot, en petites capitales, ce qui en tient ; il déborde sur une place vide
        const char *t = E->dits[i] ? E->dits[i] : ""; const int x = PT(16) + i * PT(32), large = (i && R->noms[i - 1]) || (i < 3 && R->noms[i + 1]) ? 32 : 60; char mot_[24]; bool lettres = false;
        for (const char *c = t; *c; c++) lettres |= (*c >= 'A' && *c <= 'Z') || (*c >= 'a' && *c <= 'z') || *c & 128;
        bref(mot_, sizeof mot_, R->noms[i] ? R->noms[i] : "", mini(large + 1, 60)); texte_au_centre(V, 0, x, PT(59), mot_, gris_mot(E->actif, i));
        if (!lettres) { texte_au_centre(V, 2, x, PT(47), t, gris_nombre(E->actif, i)); continue; }
        bref(mot_, sizeof mot_, t, large); texte_au_centre(V, 0, borne(x, PT(largeur_texte(0, mot_)) / 2, PT(127) - PT(largeur_texte(0, mot_)) / 2), PT(51), mot_, gris_nombre(E->actif, i));
    }
}
