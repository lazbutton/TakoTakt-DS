// La pieuvre : voir poulpe.h.
//
// Ce qui change par rapport à poulpe.js : lui redécoupe le trait entier tous les demi-points et l'adoucit d'un bout à l'autre. Ses
// courbes sont déjà lisses ; seul le cou, où les bras rejoignent la tête à angle vif, en a besoin. Ici on n'y touche que là.
#include <string.h>
#include "poulpe.h"
#include "../trait/tables.h"

// --- Des lignes ---------------------------------------------------------------------------------------------------------------------

int souple(pt_t *R, const pt_t *P, int nb, int n)
{
    if (nb < 1) return 0;
    R[0] = P[0];
    for (int i = 0; i + 1 < nb; i++)
    {
        const pt_t a = P[i], b = P[i + 1], p = i ? P[i - 1] : a, q = i + 2 < nb ? P[i + 2] : b;
        bezier(R + i * n, a, pt(a.x + (b.x - p.x) / 6, a.y + (b.y - p.y) / 6), pt(b.x - (q.x - a.x) / 6, b.y - (q.y - a.y) / 6), b, n);
    }
    return LIGNE_POINTS(nb, n);
}
int onde(pt_t *R, const pt_t *P, int nb, int n)
{
    if (nb < 1) return 0;
    R[0] = P[0];
    for (int i = 0; i + 1 < nb; i++)
    {
        const pt_t a = P[i], b = P[i + 1]; const int w = ((b.x - a.x) * 154) >> 8;                                    // 0,6
        bezier(R + i * n, a, i ? pt(a.x + w, a.y) : pt(a.x, mel(a.y, b.y, PART(0.6))), pt(b.x - w, b.y), b, n);
    }
    return LIGNE_POINTS(nb, n);
}

// Des points à pas égal le long d'une ligne, à partir du point `c`, dans le sens `sens` : U[0], U[sens], U[2 sens]… Rend combien de
// pas la ligne a tenus (`max` au plus) ; `dernier` : l'indice où elle finit de ce côté. `reste` : le premier point qui n'est pas atteint.
static int semer(pt_t *U, const pt_t *P, int c, int dernier, int sens, int pas, int max, int *reste)
{
    int n = 0, i = c, fait = 0; pt_t a = P[c];                         // `fait` : ce qu'on a déjà parcouru vers le prochain pas
    U[0] = a;
    while (n < max && i != dernier)
    {
        const pt_t b = P[i + sens]; const int l = longueur(b.x - a.x, b.y - a.y);
        if (fait + l < pas) { fait += l; a = b; i += sens; continue; }
        const int k = pas - fait; a = pt(a.x + (b.x - a.x) * k / l, a.y + (b.y - a.y) * k / l);
        n++; U[n * sens] = a; fait = 0;
    }
    *reste = i + sens; return n;
}

// Une moyenne autour de U[i] : chacun compte selon sa distance, une cloche de largeur `e`.
static pt_t moyenne(const pt_t *U, int i, int de, int a, int pas, int e)
{
    if (e < 4) return U[i];
    int x = 0, y = 0, w = 0; const int z = pas * 32 / e, m = mini(2 * e + e / 2, 1 << 14) / pas;
    for (int j = maxi(de, i - m); j <= mini(a, i + m); j++)
    {
        const int g = T_CLOCHE[mini(absolu(j - i) * z, 96)]; x += (U[j].x - U[i].x) * g; y += (U[j].y - U[i].y) * g; w += g;
    }
    return pt(U[i].x + x / w, U[i].y + y / w);
}

// Le cou : le point c de P devient une courbe. `k` : la taille ; `fort` : ce qui reste de l'adoucissement au bout. de, a : les bouts de
// ce qu'on peut prendre. Rend ses points dans R ; `avant`, `apres` : les premiers points de P qui restent tels quels, de chaque côté.
#define COU 6                   // six pas de chaque côté
#define COU_LOIN (COU + 6)
static int cou(pt_t *R, const pt_t *P, int c, int de, int a, int k, int fort, int *avant, int *apres)
{
    pt_t T[2 * COU_LOIN + 1], *U = T + COU_LOIN; const int pas = maxi(4, (PT(3) * k) >> 10); int rien;                   // 0,75 k
    const int g = semer(U, P, c, de, -1, pas, COU_LOIN, &rien), d = semer(U, P, c, a, 1, pas, COU_LOIN, &rien), g6 = mini(g, COU), d6 = mini(d, COU);
    semer(U, P, c, de, -1, pas, g6, avant); semer(U, P, c, a, 1, pas, d6, apres);
    int n = 0;
    for (int i = -g6; i <= d6; i++)
    {
        int e = (k * mel(PT(1.5), fort, lisse(absolu(i) * 256 / COU))) >> 8;
        // la ligne finit tout près : ses bouts ne bougent pas
        if (g < COU_LOIN) e = mini(e, (i + g) * pas * 2 / 5);
        if (d < COU_LOIN) e = mini(e, (d - i) * pas * 2 / 5);
        R[n++] = moyenne(U, i, -g, d, pas, e);
    }
    return n;
}

int adoucir(pt_t *R, const pt_t *P, int nb, int fort)
{
    static pt_t U[ADOUCI_POINTS]; if (nb < 3) { memcpy(R, P, (size_t)nb * sizeof *P); return nb; }
    int l = 0, rien; for (int i = 1; i < nb; i++) l += longueur(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    // un pas de la moitié de ce qu'on adoucit, plus long si la ligne est trop longue
    const int pas = maxi(maxi(PT(0.25), fort * 5 / 8), l / (ADOUCI_POINTS - 4) + 1), n = semer(U, P, 0, nb - 1, 1, pas, ADOUCI_POINTS - 2, &rien);
    for (int i = 0; i <= n; i++) R[i] = moyenne(U, i, 0, n, pas, mini(fort, mini(i, n - i) * pas * 2 / 5));
    R[n + 1] = P[nb - 1]; return n + 2;
}

// --- Son corps ------------------------------------------------------------------------------------------------------------------------

// À la taille du logo, en 1/256 de point, vers sa place
typedef struct { int xu, xv, yu, yv; } repere_t;
static repere_t repere(const poulpe_t *C)
{   // r / 11 en 1/65536, puis la part de chaque axe
    const int k = C->r * 1024 / 11, a = (int)(((int64_t)k * C->ex) >> 8), b = (int)(((int64_t)k * C->ey) >> 8), c = cosinus(C->rot), s = sinus(C->rot);
    return (repere_t){ (int)(((int64_t)a * c) >> 14), (int)(((int64_t)b * s) >> 14), (int)(((int64_t)a * s) >> 14), (int)(((int64_t)-b * c) >> 14) };
}
// u et v en 1/256 : jusqu'à 27 points × 5,5 en 1/65536, d'où les deux moitiés
static inline int fois(int a, int k) { return a * (k >> 6); }
static inline pt_t au_repere(const poulpe_t *C, const repere_t *K, int u, int v)
{
    return pt(C->x + ((fois(u, K->xu) + fois(v, K->xv) + 2048) >> 12), C->y + ((fois(u, K->yu) + fois(v, K->yv) + 2048) >> 12));
}
pt_t poulpe_place(const poulpe_t *C, int u, int v) { const repere_t K = repere(C); return au_repere(C, &K, u * 4, v * 4); }

int poulpe_tete(pt_t *R, const poulpe_t *C)
{   // moins de points quand elle est petite : un tous les pixels et demi
    const repere_t K = repere(C); const int saut = C->r > PT(24) ? 1 : C->r > PT(12) ? 2 : C->r > PT(6) ? 3 : C->r > PT(3) ? 5 : 6, m = 60 / saut;
    for (int i = 0; i <= m; i++)
    {
        const int u = T_TETE[i * saut * 2], v = T_TETE[i * saut * 2 + 1];
        R[i] = au_repere(C, &K, u, v); R[2 * m - i] = au_repere(C, &K, -u, v);
    }
    return 2 * m + 1;
}

// Un bras qui part un peu à côté du cou y est ramené, de moins en moins loin de lui.
static void mener(pt_t *R, const pt_t *B, int n, pt_t p, int k, int sens)
{   // sens : -1, il s'écrit à l'envers, du bout au cou
    const int u = p.x - B[0].x, v = p.y - B[0].y, loin = (PT(7) * k) >> 8; int s = 0;
    for (int i = 0; i < n; i++)
    {
        if (i && s < loin) s += longueur(B[i].x - B[i - 1].x, B[i].y - B[i - 1].y);
        const int q = s < loin && (u || v) ? 256 - lisse(s * 256 / loin) : 0;
        R[i * sens] = pt(B[i].x + ((u * q) >> 8), B[i].y + ((v * q) >> 8));
    }
}

int poulpe_joindre(pt_t *R, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd, int k, int fort)
{
    static pt_t Z[TETE_POINTS + 2 * BRAS_POINTS]; ng = mini(ng, BRAS_POINTS); nd = mini(nd, BRAS_POINTS);
    const int nt = poulpe_tete(Z + ng, C), n = ng + nt + nd, cg = ng, cd = ng + nt - 1, sommet = ng + nt / 2;
    if (ng) mener(Z + ng - 1, g, ng, Z[cg], k, -1);
    if (nd) mener(Z + ng + nt, d, nd, Z[cd], k, 1);
    int m = 0, a = 0, b;
    if (ng) { int fin; pt_t Q[2 * COU + 1]; const int q = cou(Q, Z, cg, 0, sommet, k, fort, &fin, &b); for (; a <= fin; a++) R[m++] = Z[a]; memcpy(R + m, Q, (size_t)q * sizeof *Q); m += q; a = b; }
    if (nd) { int fin; pt_t Q[2 * COU + 1]; const int q = cou(Q, Z, cd, sommet, n - 1, k, fort, &fin, &b); for (; a <= fin; a++) R[m++] = Z[a]; memcpy(R + m, Q, (size_t)q * sizeof *Q); m += q; a = b; }
    for (; a < n; a++) R[m++] = Z[a];
    return m;
}
int poulpe_corps(pt_t *R, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd)
{
    return poulpe_joindre(R, C, g, ng, d, nd, borne(C->r * 4 / 11, PART(0.3), PART(1.6)), PT(0.45));
}

// Une longueur du logo, à sa taille
static inline int a_taille(const poulpe_t *C, int l) { return l * C->r / PT(11); }

bras_t bras_au_sol(int sol) { return (bras_t){ .sol = sol, .coude = PT(5), .hanche = PT(5) }; }
bras_t bras_pose(const poulpe_t *C) { return bras_au_sol(C->y + a_taille(C, PT(16))); }
bras_t bras_vers(int sol, pt_t main, int coude) { bras_t B = bras_au_sol(sol); B.main = main; B.vers = true; B.coude = coude; return B; }

int poulpe_bras(pt_t *R, const poulpe_t *C, int c, const bras_t *B)
{
    #define X(u) (C->x + c * a_taille(C, u))
    const int y = C->y, s = B->sol, h = y + a_taille(C, B->hanche); const pt_t D = pt(C->x + ((c * a_taille(C, PT(3)) * C->ex) >> 8), y), a = pt(X(PT(10)), h);
    if (!B->vers) return onde(R, (pt_t[5]){ D, pt(X(PT(6)) + B->pied, s), a, pt(X(PT(14)), s - (s - h) * 31 / 256), pt(X(PT(18)), mel(s, h, PART(0.55))) }, 5, 8);
    const pt_t b = pt(X(PT(13.5)), h + a_taille(C, PT(3))), M = B->main; const int dx = M.x - b.x, dy = M.y - b.y, l = maxi(1, longueur(dx, dy)), q = l < PT(14) ? B->coude * l / PT(14) : B->coude;
    const int n = onde(R, (pt_t[3]){ D, pt(X(PT(6)) + B->pied, s), a }, 3, 8) - 1, sens = dx * c < 0 ? -1 : 1;                             // c × signe(c dx)
    return n + souple(R + n, (pt_t[5]){ a, b, pt(b.x + dx / 2 - dy * q / l * c * sens * 2 / 5, b.y + dy * 115 / 256 + q), pt(M.x - dx * 31 / 256, M.y - dy * 41 / 256 + q * 90 / 256), M }, 5, 8);
    #undef X
}

// --- Ses yeux -------------------------------------------------------------------------------------------------------------------------

// Un œil : son milieu, son côté ; il se penche avec elle. s : -1 à gauche, 1 à droite.
static void oeil(const vue_t *V, pt_t M, int l, humeur_t h, int s, int gris, int rot)
{
    static pt_t P[2 * 12 + 2]; const int gros = mini(PART(1.15), PART(0.72) + ((l * 143) >> 8)), u = l / 2; int n = 0, e = gros;                 // 0,14 par point
    #define F(x, y) (P[n++] = pt(PT(x), PT(y)))
    #define TRACER do { const int c = cosinus(rot), z = sinus(rot); for (int i = 0; i < n; i++) { const int p = P[i].x * u, q = P[i].y * u; P[i] = pt(M.x + (((p >> 6) * c - (q >> 6) * z + 8192) >> 14), M.y + (((p >> 6) * z + (q >> 6) * c + 8192) >> 14)); } trait_epais(V, P, n, gris, e); n = 0; } while (0)
    if (h == CLIN) h = s > 0 ? CLOS : OUVERTS;
    switch (h)
    {
        case CLOS: n = bezier(P, pt(PT(-1.5), PT(0.1)), pt(PT(-0.7), PT(0.75)), pt(PT(0.7), PT(0.75)), pt(PT(1.5), PT(0.1)), 6); TRACER; break;
        case RIRE: F(-1.35, 0.65); F(0, -0.75); F(1.35, 0.65); TRACER; break;
        case EFFORT: P[n++] = pt(s * PT(1.1), PT(-1.15)); P[n++] = pt(-s * PT(1.1), 0); P[n++] = pt(s * PT(1.1), PT(1.15)); TRACER; break;
        case ETOURDI: F(-1.05, -1.05); F(1.05, 1.05); TRACER; F(1.05, -1.05); F(-1.05, 1.05); TRACER; break;
        case SURPRIS: for (int i = 0; i <= 12; i++) P[n++] = pt((PT(1.45) * sinus(i * 65536 / 12)) >> 14, -((PT(1.55) * cosinus(i * 65536 / 12)) >> 14)); TRACER; break;
        case MEFIANT: carre(V, M.x, M.y, l, l * 115 / 256, gris); break;
        case AMOUR:
            e = gros * 230 / 256; n = bezier(P, pt(0, PT(1.7)), pt(PT(-2.1), PT(0.3)), pt(PT(-1.9), PT(-1.6)), pt(0, PT(-0.5)), 12);
            n += bezier(P + n, pt(0, PT(-0.5)), pt(PT(1.9), PT(-1.6)), pt(PT(2.1), PT(0.3)), pt(0, PT(1.7)), 12); TRACER; break;
        default: carre(V, M.x, M.y, l, l, gris);
    }
    #undef F
    #undef TRACER
}
void poulpe_yeux(const vue_t *V, const poulpe_t *C, bool gauche, bool droit, int du, int dv, int cote, int gris, int ecart)
{
    oeil(V, poulpe_place(C, du - ecart, PT(14.5) + dv), cote, gauche ? OUVERTS : CLOS, -1, gris, C->rot);
    oeil(V, poulpe_place(C, du + ecart, PT(14.5) + dv), cote, droit ? OUVERTS : CLOS, 1, gris, C->rot);
}
void poulpe_regard_ecart(const vue_t *V, const poulpe_t *C, humeur_t h, int du, int dv, int gris, int ecart)
{
    if (h == DE_DOS) return;
    const int k = C->r * 4 / 11, l = maxi(PT(1.15), (mini(k, PART(2.6)) * PT(2)) >> 8); if (k < PART(0.6)) ecart = ecart * 282 / 256;            // 1,1
    const pt_t G = poulpe_place(C, du - ecart, PT(14.5) + dv), D = poulpe_place(C, du + ecart, PT(14.5) + dv);
    if (h == LUNETTES)
    {
        const int a = maxi(PT(1.9), (k * PT(6.6)) >> 8), b = maxi(PT(1.5), (k * PT(3.6)) >> 8);
        carre(V, G.x, G.y, a, b, gris); carre(V, D.x, D.y, a, b, gris); ligne(V, G.x, G.y - b * 77 / 256, D.x, D.y - b * 77 / 256, gris); return;
    }
    oeil(V, G, l, h, -1, gris, C->rot); oeil(V, D, l, h, 1, gris, C->rot);
}
void poulpe_regard(const vue_t *V, const poulpe_t *C, humeur_t h, int du, int dv) { poulpe_regard_ecart(V, C, h, du, dv, GRIS(15), ECART_YEUX); }

// --- Elle, toute faite ------------------------------------------------------------------------------------------------------------------

static pt_t BG[BRAS_POINTS], BD[BRAS_POINTS], CORPS[CORPS_POINTS];

static void vider_tete(const vue_t *V, const poulpe_t *C) { const int n = poulpe_tete(CORPS, C); cacher(V, CORPS, n); }

void poulpe_debout(const vue_t *V, const poulpe_t *C, const bras_t *g, const bras_t *d, humeur_t h, int du, int dv, int gris, bool cache)
{
    if (cache) vider_tete(V, C);
    const int ng = poulpe_bras(BG, C, -1, g), nd = poulpe_bras(BD, C, 1, d);
    trait(V, CORPS, poulpe_corps(CORPS, C, BG, ng, BD, nd), gris); poulpe_regard_ecart(V, C, h, du, dv, gris, ECART_YEUX);
}

static int traine(pt_t *R, const poulpe_t *C, int u0, int sens, int ecarte, int q, int elan, int phase, int longueur)
{
    const int large = mel(PART(0.35), PART(1.6), elan), bas = (longueur * mel(PART(1.1), PART(0.8), elan)) >> 8;
    for (int i = 0; i < 13; i++)
    {
        const int s = i * 256 / 12, onde = (((PT(1.8) * sinus(i * 72090 / 12 - phase + q)) >> 14) * s) >> 8;                     // 1,1 tour d'un bout à l'autre
        R[i] = poulpe_place(C, u0 + sens * ((((ecarte * lisse(s * 358 / 256)) >> 8) * large) >> 8) + onde, -((s * bas) >> 8));
    }
    return 13;
}
void poulpe_nageuse(const vue_t *V, const poulpe_t *C, int elan, int phase, int longueur, humeur_t h, int du, int dv, int gris, bool cache)
{
    if (cache) vider_tete(V, C);
    traine(BG, C, PT(-3), -1, PT(7), 0, elan, phase, longueur); traine(BD, C, PT(3), 1, PT(7), TOUR(0.1), elan, phase, longueur);
    trait(V, CORPS, poulpe_corps(CORPS, C, BG, 13, BD, 13), gris);
    trait(V, BG, traine(BG, C, PT(-1.2), -1, PT(1.6), TOUR(0.35), elan, phase, longueur), gris * 3 / 4);
    trait(V, BG, traine(BG, C, PT(1.2), 1, PT(1.6), TOUR(0.6), elan, phase, longueur), gris * 3 / 4);
    poulpe_regard_ecart(V, C, h, du, dv, gris, ECART_YEUX);
}

void poulpe_huit_bras(pt_t R[8][25], const poulpe_t *C, const pt_t mains[8], int coude)
{
    for (int i = 0; i < 8; i++)
    {
        const int c = i < 4 ? -1 : 1, q = i < 4 ? 3 - i : i - 4; const pt_t a = poulpe_place(C, c * PT(3), 0), M = mains[i];
        const pt_t b = pt(C->x + c * a_taille(C, PT(4) + q * PT(4.2)), C->y + a_taille(C, PT(9) - q * PT(1.6))); const int dx = M.x - b.x, dy = M.y - b.y;
        const int leve = borne(-dy * 4 / 30, 0, 256), plie = (a_taille(C, coude) * mel(PART(0.4), 256, leve)) >> 8;
        souple(R[i], (pt_t[4]){ a, b, pt(b.x + dx / 2, b.y + dy * 2 / 5 + plie), M }, 4, 8);
    }
}

// Un bras de quatre points, en 1/64 de point pour un rayon de 3,6
static int petit_bras(pt_t *R, const poulpe_t *C, const pt_t P[4], int nb)
{
    pt_t Q[4]; for (int i = 0; i < nb; i++) Q[i] = pt(C->x + P[i].x * C->r / PT(3.6), C->y + P[i].y * C->r / PT(3.6));
    return souple(R, Q, nb, 4);
}
static void petite(const vue_t *V, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd, const mini_t *M, humeur_t h)
{
    if (M->cache) vider_tete(V, C);
    ng = petit_bras(BG, C, g, ng); nd = petit_bras(BD, C, d, nd);
    trait(V, CORPS, poulpe_corps(CORPS, C, BG, ng, BD, nd), M->gris); poulpe_regard_ecart(V, C, h, M->du * 3, M->dv * 3, M->gris, ECART_YEUX);
}
// Une jambe qui se pose : `ouvre`, vers le dehors ; `leve`, du sol
static void jambe(pt_t P[4], int q, int ouvre, int leve) { P[0] = pt(q * PT(1), 0); P[1] = pt(q * PT(1.2), PT(2.2)); P[2] = pt(q * (PT(2.8) + ouvre), PT(3.9)); P[3] = pt(q * (PT(4.8) + ouvre), PT(3) - leve); }

poulpe_t poulpe_mini(const vue_t *V, int x, int y, const mini_t *M)
{
    #define K(l) ((l) * M->r / PT(3.6))
    #define W(l) (((l) * w) >> 14)                              // le balancement, de -1 à 1
    const int w = sinus(M->temps * 128), c = M->c; pt_t G[4], D[4]; poulpe_t C = poulpe(x, y, M->r);
    switch (M->pose)
    {
        case GUETTE:
        {
            C.y = y + M->r * 9 / 11; const int n = poulpe_tete(CORPS, &C); int m = 0;
            for (int i = 0; i < n; i++) if (CORPS[i].y <= y) CORPS[m++] = CORPS[i];
            if (M->cache) cacher(V, CORPS, m);
            trait(V, CORPS, m, M->gris); poulpe_regard_ecart(V, &C, M->humeur, M->du * 3, M->dv * 3, M->gris, ECART_YEUX); return C;
        }
        case PEND:
        {
            C.x = x - c * K(PT(4)) + W(PT(1.6)); C.y = y + K(PT(15)); C.rot = -W(TOUR(0.03)) * c;
            const pt_t libre[2] = { pt(c * PT(1), 0), pt(c * PT(3.4), PT(0.6)) }; jambe(G, -c, W(PT(0.4)), 0);
            if (c > 0) petite(V, &C, G, 4, libre, 2, M, M->humeur); else petite(V, &C, libre, 2, G, 4, M, M->humeur);
            const pt_t P[4] = { pt(C.x + c * K(PT(3.4)), C.y + K(PT(0.6))), pt(C.x + c * K(PT(6)), C.y - K(PT(2.5))), pt(C.x + c * K(PT(5.6)), C.y - K(PT(8))), pt(x, y) };
            trait(V, BG, souple(BG, P, 4, 8), M->gris); return C;
        }
        case MONTE:
        {
            C.x = x - c * K(PT(6.5)); C.y = y - K(PT(4)) + W(PT(1.5)); C.rot = c * TOUR(0.02);
            const pt_t tient[4] = { pt(c * PT(1), 0), pt(c * PT(2.6), PT(1.6)), pt(c * PT(4.4), PT(0.6) + W(PT(1))), pt(c * PT(6.5), PT(-1) + W(PT(1))) }; jambe(G, -c, 0, 0);
            if (c > 0) petite(V, &C, G, 4, tient, 4, M, M->humeur); else petite(V, &C, tient, 4, G, 4, M, M->humeur);
            return C;
        }
        case ASSISE:
            C.y = y - K(PT(0.5)); C.rot = M->rot;
            for (int s = -1; s <= 1; s += 2) { pt_t *P = s < 0 ? G : D; P[0] = pt(s * PT(1), 0); P[1] = pt(s * PT(1.6), PT(2)); P[2] = pt(s * PT(2.2) + W(PT(0.5)), PT(5)); }
            petite(V, &C, G, 3, D, 3, M, M->humeur); return C;
        case DORT:
            C.y = y - K(PT(2.4)); C.rot = M->rot; C.ey = PART(0.74) + W(PART(0.05)); C.ex = PART(1.2);
            for (int s = -1; s <= 1; s += 2) { pt_t *P = s < 0 ? G : D; P[0] = pt(s * PT(1), 0); P[1] = pt(s * PT(1.6), PT(1.6)); P[2] = pt(s * PT(3.4), PT(2.4)); P[3] = pt(s * PT(6), PT(2.4)); }
            petite(V, &C, G, 4, D, 4, M, CLOS); return C;
        case MARCHE:
            C.y = y - K(PT(3.9)); C.rot = M->rot + W(TOUR(0.025)); jambe(G, -1, -W(PT(0.8)), maxi(0, W(PT(1)))); jambe(D, 1, W(PT(0.8)), maxi(0, -W(PT(1))));
            petite(V, &C, G, 4, D, 4, M, M->humeur); return C;
        default:
        {
            const int saut = M->pose == SAUTE ? K(absolu(W(PT(5)))) : 0; C.y = y - K(PT(3.9)) - saut; C.rot = M->rot;
            for (int s = -1; s <= 1; s += 2) jambe(s < 0 ? G : D, s, saut * 31 / 256, saut / 2);
            petite(V, &C, G, 4, D, 4, M, M->humeur); return C;
        }
    }
    #undef K
    #undef W
}
