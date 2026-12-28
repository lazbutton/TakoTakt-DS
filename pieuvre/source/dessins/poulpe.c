// La pieuvre : voir poulpe.h.
//
// Dans la maquette, son trait est redécoupé tous les demi-points puis adouci ; ici chaque courbe a juste assez de points pour que l'œil
// n'y voie pas de facettes, et le crayon arrondit de l'un à l'autre. Il ne reste de l'adoucissage que ce qui se voit : un bras qui part
// à côté du cou y est ramené (`mener`).
#include <string.h>
#include "poulpe.h"

#define UN 11                                   // le rayon du logo
#define DEFAUT(v, d) ((v) ? (v) : (d))
static int fois(int v, int k) { return (v * k + 128) >> 8; }                                   // une part d'une longueur

// --- Les courbes ----------------------------------------------------------------------------------------------------------------------

// La suite d'une ligne, de son dernier point à d : le premier point n'est pas récrit.
static int suite(pt_t *P, pt_t b, pt_t c, pt_t d) { return bezier(P, *P, b, c, d, 0) - 1; }

int souple(pt_t *P, const pt_t *A, int n)
{
    pt_t *Q = P; *Q = A[0];
    for (int i = 0; i + 1 < n; i++)
    {
        pt_t a = A[i], b = A[i + 1], p = A[maxi(i - 1, 0)], q = A[mini(i + 2, n - 1)];
        Q += suite(Q, pt(a.x + (b.x - p.x) / 6, a.y + (b.y - p.y) / 6), pt(b.x - (q.x - a.x) / 6, b.y - (q.y - a.y) / 6), b);
    }
    return (int)(Q - P) + 1;
}
int onde(pt_t *P, const pt_t *A, int n)
{   // elle part droit du premier point, puis passe couchée à chacun
    pt_t *Q = P; *Q = A[0];
    for (int i = 0; i + 1 < n; i++)
    {
        pt_t a = A[i], b = A[i + 1]; int w = fois(b.x - a.x, PART(0.6));
        Q += suite(Q, i ? pt(a.x + w, a.y) : pt(a.x, mel(a.y, b.y, PART(0.6))), pt(b.x - w, b.y), b);
    }
    return (int)(Q - P) + 1;
}

// --- La tête --------------------------------------------------------------------------------------------------------------------------

// Sa taille, son étirement et sa pente, une fois pour toutes ses parties. `kx` : pour des places du logo en 1/256 de point.
typedef struct { int x, y, r, kx, ky, c, s; } repere_t;
static repere_t repere(const poulpe_t *C)
{
    const int r = DEFAUT(C->r, PT(UN));
    return (repere_t){ C->x, C->y, r, r * DEFAUT(C->ex, 256) / (4 * UN), r * DEFAUT(C->ey, 256) / (4 * UN), C->rot ? cosinus(C->rot) : 16384, C->rot ? sinus(C->rot) : 0 };
}
static inline pt_t la(const repere_t *R, int u, int v)                                         // u, v : en 1/256 de point
{
    const int U = (u * R->kx) >> 12, W = -((v * R->ky) >> 12);          // en 1/256 aussi ; tout tient en 32 bits jusqu'à cinq cents points du cou
    return pt(R->x + (int)((U * R->c - W * R->s + 32768) >> 16), R->y + (int)((U * R->s + W * R->c + 32768) >> 16));
}
pt_t place(const poulpe_t *C, int u, int v) { repere_t R = repere(C); return la(&R, u * 4, v * 4); }

int tete(pt_t *P, const poulpe_t *C)
{
    // la moitié gauche de son contour, du cou au sommet, à la taille du logo en 1/256 de point : deux courbes de 24 morceaux
    static pt_t DEMI[49];
    if (!DEMI[48].y)
    {
        #define P8(x, y) pt(ECHELLE(x, 256), ECHELLE(y, 256))
        bezier(DEMI, P8(-3, 0), P8(-3, 4.5), P8(-11, 8), P8(-11, 16), 24);
        bezier(DEMI + 24, P8(-11, 16), P8(-11, 22.0753), P8(-6.0753, 27), P8(0, 27), 24);
        #undef P8
    }
    const repere_t R = repere(C); const int saut = R.r <= PT(4.5) ? 4 : R.r <= PT(12) ? 3 : R.r <= PT(26) ? 2 : 1; int n = 0;
    for (int i = 0; i < 48; i += saut) P[n++] = la(&R, DEMI[i].x, DEMI[i].y);
    for (int i = 48; i >= 0; i -= saut) P[n++] = la(&R, -DEMI[i].x, DEMI[i].y);
    return n;
}

// Un bras qui part un peu à côté du cou y est ramené, de moins en moins loin de lui.
static void mener(pt_t *B, int n, int pas, pt_t cou, int r)
{
    const int u = cou.x - B->x, v = cou.y - B->y, loin = r * 7 / UN; int s = 0;
    if ((!u && !v) || loin <= 0) return;
    pt_t a = *B;
    for (int i = 0; i < n && s < loin; i++, B += pas)
    {
        if (i) { int x = absolu(B->x - a.x), y = absolu(B->y - a.y); s += maxi(x, y) + mini(x, y) * 3 / 8; a = *B; }
        const int q = 256 - lisse(s * 256 / loin); B->x = (int16_t)(B->x + fois(u, q)); B->y = (int16_t)(B->y + fois(v, q));
    }
}
int corps(pt_t *P, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd)
{
    const int r = DEFAUT(C->r, PT(UN));
    for (int i = 0; i < ng; i++) P[ng - 1 - i] = g[i];
    pt_t *T = P + ng; const int nt = tete(T, C), n = ng + nt;
    if (nd) memcpy(P + n, d, (size_t)nd * sizeof *d);
    if (ng) mener(P + ng - 1, ng, -1, T[0], r);
    if (nd) mener(P + n, nd, 1, T[nt - 1], r);
    return n + nd;
}

// --- Les yeux -------------------------------------------------------------------------------------------------------------------------

// Un œil : (x, y) son milieu, `l` son côté, `s` : -1 le gauche, 1 le droit ; il se penche avec elle.
static void oeil(const vue_t *V, pt_t O, int l, int humeur, int s, int gris, int rot)
{
    pt_t P[2 * COURBE_POINTS + 2]; int n = 0;
    #define Q(x, y) pt(PT(x), PT(y))
    switch (humeur)
    {
        case CLIN: if (s < 0) { carre(V, O.x, O.y, l, l, gris); return; } // fallthrough
        case CLOS: n = bezier(P, Q(-1.5, 0.1), Q(-0.7, 0.75), Q(0.7, 0.75), Q(1.5, 0.1), l < PT(2) ? 4 : 6); break;
        case RIRE: P[0] = Q(-1.35, 0.65); P[1] = Q(0, -0.75); P[2] = Q(1.35, 0.65); n = 3; break;
        case EFFORT: P[0] = pt(s * PT(1.1), PT(-1.15)); P[1] = pt(-s * PT(1.1), 0); P[2] = pt(s * PT(1.1), PT(1.15)); n = 3; break;
        case ETOURDI: P[0] = Q(-1.05, -1.05); P[1] = Q(1.05, 1.05); P[2] = Q(1.05, -1.05); P[3] = Q(-1.05, 1.05); n = 4; break;
        case SURPRIS: n = arc(P, 0, 0, PT(1.45), PT(1.55), 0, TOUR(1), 0); break;
        case AMOUR: n = bezier(P, Q(0, 1.7), Q(-2.1, 0.3), Q(-1.9, -1.6), Q(0, -0.5), 8); n += bezier(P + n, Q(0, -0.5), Q(1.9, -1.6), Q(2.1, 0.3), Q(0, 1.7), 8); break;
        case MEFIANT: carre(V, O.x, O.y, l, fois(l, PART(0.45)), gris); return;
        default: carre(V, O.x, O.y, l, l, gris); return;
    }
    #undef Q
    const int c = rot ? cosinus(rot) : 16384, d = rot ? sinus(rot) : 0, u = l / 2; int e = mini(PART(1.15), PART(0.72) + l * 36 / 64);
    for (int i = 0; i < n; i++) { int x = (P[i].x * u) >> 6, y = (P[i].y * u) >> 6; P[i] = pt(O.x + ((x * c - y * d) >> 14), O.y + ((x * d + y * c) >> 14)); }
    if (humeur == AMOUR) e = fois(e, PART(0.9));
    if (humeur == ETOURDI) { trait_epais(V, P, 2, gris, e); trait_epais(V, P + 2, 2, gris, e); } else trait_epais(V, P, n, gris, e);
}
void regard(const vue_t *V, const poulpe_t *C, int humeur, int du, int dv, int gris)
{
    if (humeur == VIDE) return;
    const repere_t R = repere(C); const int k = R.r * 256 / PT(UN), l = maxi(PT(1.15), mini(k, PART(2.6)) / 2), m = DEFAUT(C->ecart, PT(4.5)) * (k < PART(0.6) ? 282 : 256) / 64;
    const pt_t G = la(&R, du * 4 - m, PT(14.5) * 4 + dv * 4), D = la(&R, du * 4 + m, PT(14.5) * 4 + dv * 4);
    if (humeur == LUNETTES)
    {
        const int w = maxi(PT(1.9), k * 422 / 256), h = maxi(PT(1.5), k * 230 / 256), y = fois(h, PART(0.3));
        carre(V, G.x, G.y, w, h, gris); carre(V, D.x, D.y, w, h, gris); ligne(V, G.x, G.y - y, D.x, D.y - y, gris); return;
    }
    oeil(V, G, l, humeur, -1, gris, C->rot); oeil(V, D, l, humeur, 1, gris, C->rot);
}
void yeux(const vue_t *V, const poulpe_t *C, bool gauche, bool droit, int du, int dv, int l, int gris)
{
    const repere_t R = repere(C); const int m = DEFAUT(C->ecart, PT(4.5)), v = PT(14.5) + dv;
    oeil(V, la(&R, (du - m) * 4, v * 4), l, gauche ? OUVERTS : CLOS, -1, gris, C->rot); oeil(V, la(&R, (du + m) * 4, v * 4), l, droit ? OUVERTS : CLOS, 1, gris, C->rot);
}

// --- Debout ---------------------------------------------------------------------------------------------------------------------------

// De quoi tracer : deux bras, puis elle tout entière. Une pose à la fois.
static pt_t BG[BRAS_POINTS], BD[BRAS_POINTS], ELLE[2 * BRAS_POINTS + TETE_POINTS];

static void cacher_tete(const vue_t *V, const poulpe_t *C) { cacher(V, ELLE, tete(ELLE, C)); }
static void tracer(const vue_t *V, const poulpe_t *C, int ng, int nd, int gris) { trait(V, ELLE, corps(ELLE, C, BG, ng, BD, nd), gris); }

int bras(pt_t *P, const poulpe_t *C, int c, const cote_t *K)
{
    const int k = DEFAUT(C->r, PT(UN)) * 256 / PT(UN), y = C->y, s = DEFAUT(K->sol, y + 16 * k / 4), h = y + fois(DEFAUT(K->hanche, PT(5)), k);
    #define X(u) (C->x + c * fois(PT(u), k))
    const pt_t D = pt(C->x + c * fois(fois(PT(3), k), DEFAUT(C->ex, 256)), y), pied = pt(X(6) + K->pied, s);
    if (!K->main) return onde(P, (pt_t[]){ D, pied, pt(X(10), h), pt(X(14), s - fois(s - h, PART(0.12))), pt(X(18), mel(s, h, PART(0.55))) }, 5);
    const pt_t a = pt(X(10), h), b = pt(X(13.5), h + 3 * k / 4), m = *K->main; const int dx = m.x - b.x, dy = m.y - b.y, l = maxi(longueur(dx, dy), 1);
    const int coude = DEFAUT(K->coude, PT(5)), q = l < PT(14) ? coude * l / PT(14) : coude, sens = c * dx < 0 ? -c : c;
    int n = onde(P, (pt_t[]){ D, pied, a }, 3) - 1;
    return n + souple(P + n, (pt_t[]){ a, b, pt(b.x + dx / 2 - fois(dy * q / l, sens * PART(0.4)), b.y + fois(dy, PART(0.45)) + q), pt(m.x - fois(dx, PART(0.12)), m.y - fois(dy, PART(0.16)) + fois(q, PART(0.35))), m }, 5);
    #undef X
}
void pieuvre(const vue_t *V, const poulpe_t *C, const cote_t *g, const cote_t *d, const pose_t *Q)
{
    const int gris = GRIS(15) - Q->pale, ng = bras(BG, C, -1, g), nd = bras(BD, C, 1, d);
    if (Q->cache) cacher_tete(V, C);
    tracer(V, C, ng, nd, gris); regard(V, C, Q->humeur, Q->du, Q->dv, gris);
}

// --- Elle nage ------------------------------------------------------------------------------------------------------------------------

static int traine(pt_t *P, const repere_t *R, const nage_t *N, int u0, int sens, int ecarte, int q)
{
    const int n = R->r < PT(7) ? 8 : 12, ouvre = fois(ecarte, mel(PART(0.35), PART(1.6), N->elan)), longs = fois(DEFAUT(N->longs, PT(26)), mel(PART(1.1), PART(0.8), N->elan));
    for (int i = 0; i <= n; i++)
    {
        const int s = i * 256 / n, vague = (sinus(s * 282 - N->phase + q) * PT(1.8)) >> 14;     // 1,1 tour le long du bras
        P[i] = la(R, 4 * (u0 + sens * fois(ouvre, lisse(fois(s, PART(1.4)))) + fois(vague, s)), -4 * fois(longs, s));
    }
    return n + 1;
}
void nageuse(const vue_t *V, const poulpe_t *C, const nage_t *N)
{
    const repere_t R = repere(C); const int gris = GRIS(15) - N->pose.pale;
    if (N->pose.cache) cacher_tete(V, C);
    const int ng = traine(BG, &R, N, PT(-3), -1, PT(7), 0), nd = traine(BD, &R, N, PT(3), 1, PT(7), TOUR(0.1)); tracer(V, C, ng, nd, gris);
    trait(V, BG, traine(BG, &R, N, PT(-1.2), -1, PT(1.6), TOUR(0.35)), gris * 3 / 4); trait(V, BG, traine(BG, &R, N, PT(1.2), 1, PT(1.6), TOUR(0.6)), gris * 3 / 4);
    regard(V, C, N->pose.humeur, N->pose.du, N->pose.dv, gris);
}

int huit_bras(pt_t *P, const poulpe_t *C, int i, pt_t main, int coude)
{
    const int k = DEFAUT(C->r, PT(UN)) * 256 / PT(UN), c = i < 4 ? -1 : 1, q = i < 4 ? 3 - i : i - 4;
    const pt_t a = place(C, c * PT(3), 0), b = pt(C->x + c * fois(PT(4) + q * PT(4.2), k), C->y + fois(PT(9) - q * PT(1.6), k)); const int dx = main.x - b.x, dy = main.y - b.y;
    return souple(P, (pt_t[]){ a, b, pt(b.x + dx / 2, b.y + fois(dy, PART(0.4)) + fois(fois(DEFAUT(coude, PT(7)), k), mel(PART(0.4), 256, borne(-dy * 4 / 30, 0, 256)))), main }, 4);
}

// --- Minuscule ------------------------------------------------------------------------------------------------------------------------

// Un bras de la petite : au plus quatre points, autour du cou, à la taille d'une petite de 3,6.
typedef struct { pt_t p[4]; int n; } petit_bras_t;
#define BRAS(...) (petit_bras_t){ { __VA_ARGS__ }, sizeof((pt_t[]){ __VA_ARGS__ }) / sizeof(pt_t) }
#define Q(x, y) pt(PT(x), PT(y))
static petit_bras_t jambe(int c, int ouvre, int leve) { return BRAS(pt(c * PT(1), 0), pt(c * PT(1.2), PT(2.2)), pt(c * (PT(2.8) + ouvre), PT(3.9)), pt(c * (PT(4.8) + ouvre), PT(3) - leve)); }
static petit_bras_t miroir(petit_bras_t B) { for (int i = 0; i < B.n; i++) B.p[i].x = (int16_t)-B.p[i].x; return B; }
static int plier(pt_t *P, const poulpe_t *C, petit_bras_t B, int k) { for (int i = 0; i < B.n; i++) B.p[i] = pt(C->x + fois(B.p[i].x, k), C->y + fois(B.p[i].y, k)); return souple(P, B.p, B.n); }

poulpe_t mini_pieuvre(const vue_t *V, int x, int y, const mini_t *M)
{
    const int r = DEFAUT(M->r, PT(3.6)), k = r * 2560 / 2304, w = sinus(M->temps) >> 6, c = M->gauche ? -1 : 1, gris = GRIS(15) - M->pale; int humeur = M->humeur;      // k, w : 256 pour 1
    poulpe_t C = { .x = x, .y = y, .r = r }; petit_bras_t g, d;
    switch (M->pose)
    {
        case GUETTE:
        {   // ce qui dépasse de la ligne : coupé juste dessus
            C.y = y + r * 9 / UN; pt_t *P = ELLE, *Q0 = ELLE + TETE_POINTS; int n = tete(Q0, &C), m = 0;
            for (int i = 0; i < n; i++)
            {
                const pt_t a = Q0[maxi(i - 1, 0)], b = Q0[i];
                if ((a.y > y) != (b.y > y)) P[m++] = pt(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y), y);
                if (b.y <= y) P[m++] = b;
            }
            if (!M->transparente) cacher(V, P, m);
            trait(V, P, m, gris); regard(V, &C, humeur, M->du * 3, M->dv * 3, gris); return C;
        }
        case PEND:
            C.x = x - c * fois(PT(4), k) + fois(PT(1.6), w); C.y = y + fois(PT(15), k); C.rot = -c * w * TOUR(0.03) / 256;
            g = jambe(-1, fois(PT(0.4), w), 0); d = BRAS(Q(1, 0), Q(3.4, 0.6)); if (c < 0) { g = miroir(d); d = jambe(1, fois(PT(0.4), w), 0); }
            break;
        case MONTE:
            C.x = x - c * fois(PT(6.5), k); C.y = y - fois(PT(4), k) + fois(PT(1.5), w); C.rot = c * TOUR(0.02);
            g = jambe(-1, 0, 0); d = BRAS(Q(1, 0), Q(2.6, 1.6), pt(PT(4.4), PT(0.6) + w / 4), pt(PT(6.5), PT(-1) + w / 4)); if (c < 0) { g = miroir(d); d = jambe(1, 0, 0); }
            break;
        case ASSISE: C.y = y - fois(PT(0.5), k); C.rot = M->rot; g = BRAS(Q(-1, 0), Q(-1.6, 2), pt(PT(-2.2) + w / 8, PT(5))); d = BRAS(Q(1, 0), Q(1.6, 2), pt(PT(2.2) + w / 8, PT(5))); break;
        case DORT: C.y = y - fois(PT(2.4), k); C.rot = M->rot; C.ey = PART(0.74) + w / 20; C.ex = PART(1.2); d = BRAS(Q(1, 0), Q(1.6, 1.6), Q(3.4, 2.4), Q(6, 2.4)); g = miroir(d); humeur = CLOS; break;
        case MARCHE: C.y = y - fois(PT(3.9), k); C.rot = M->rot + w * TOUR(0.025) / 256; g = jambe(-1, -fois(PT(0.8), w), maxi(0, w) / 4); d = jambe(1, fois(PT(0.8), w), maxi(0, -w) / 4); break;
        default:
        {
            const int saut = M->pose == SAUTE ? fois(fois(PT(5), absolu(w)), k) : 0; C.y = y - saut - fois(PT(3.9), k); C.rot = M->rot;
            g = jambe(-1, fois(saut, PART(0.12)), saut / 2); d = jambe(1, fois(saut, PART(0.12)), saut / 2);
        }
    }
    const int ng = plier(BG, &C, g, k), nd = plier(BD, &C, d, k);
    if (!M->transparente) cacher_tete(V, &C);
    tracer(V, &C, ng, nd, gris); regard(V, &C, humeur, M->du * 3, M->dv * 3, gris);
    if (M->pose == PEND)                                                                       // le bras qui la tient, d'un seul trait
        trait(V, ELLE, souple(ELLE, (pt_t[]){ pt(C.x + c * fois(PT(3.4), k), C.y + fois(PT(0.6), k)), pt(C.x + c * fois(PT(6), k), C.y - fois(PT(2.5), k)), pt(C.x + c * fois(PT(5.6), k), C.y - fois(PT(8), k)), pt(x, y) }, 4), gris);
    return C;
}
