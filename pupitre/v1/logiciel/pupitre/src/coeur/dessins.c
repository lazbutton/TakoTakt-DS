#include "dessins.h"
#include <math.h>
#include <string.h>

const int8_t PAGES_DS[NB_PAGES_DS][4] = {
    [DS_IRIS] = { S_COUPURE, S_RESO, -1, -1 },
    [DS_DIAPASON] = { S_VIBRATO, S_DECLIN, -1, S_ECHO },
    [DS_MONTAGNES] = { S_ATTAQUE, S_DECLIN, -1, S_RELACHE },
    [DS_PHARE] = { S_PAN, -1, S_ECHO, S_VOLUME },
};

// --- La toile (ecrans-trait/toile.js), et la marge du prototype (page/marge.js) ------------------------------------------------
// Les places se calculent en `double`, comme là-bas : un point posé sur un entier y reste, et 24,9999999 n'en est pas un.

#define TOUR (2 * M_PI)
typedef struct { double x, y; } pt_t;
#define GRIS 4096.0f                            // un gris : 15 tient juste sous 65 536
static uint16_t T[ECRAN_POINTS];
static void eclairer(int x, int y, float n)     // jamais assombri
{
    const uint16_t g = (uint16_t)(n * GRIS + 0.5f);
    uint16_t *la = &T[y * ECRAN_L + x];
    *la = g > *la ? g : *la;
}
#define X0 MARGE
#define Y0 MARGE
#define X1 (ECRAN_L - 1 - MARGE)
#define Y1 (ECRAN_H_ - 1 - MARGE)

static double borne(double x, double a, double b) { return fmin(b, fmax(a, x)); }
static double part(double x) { return borne(x, 0, 1); }
static double mel(double a, double b, double k) { return a + (b - a) * k; }
static double grille(double x) { return floor(x + 0.5); }

// Un mot s'écrit d'un bloc : sa largeur ne change pas, toute sa ligne se décale d'autant.
static bool ancree;
static double ancre;
static double en_x(double x) { return ancree ? x + ancre : MARGE + x * (ECRAN_L - 1 - 2 * MARGE) / (ECRAN_L - 1); }
static double en_y(double y) { return MARGE + y * (ECRAN_H_ - 1 - 2 * MARGE) / (ECRAN_H_ - 1); }
static pt_t place(pt_t q)
{
    const double x = en_x(q.x), y = en_y(q.y);
    return (pt_t) { q.x == floor(q.x) ? grille(x) : x, q.y == floor(q.y) ? grille(y) : y };
}

// c ^ 0,8, pour une couverture de 0 à 1 : un point à demi couvert vaut un peu plus que sa part, sinon les obliques paraissent maigres.
static float DOUX[258];
static float doux(float c)
{
    const float k = c * 256;
    const int i = (int)k;
    return c >= 1 ? 1 : DOUX[i] + (DOUX[i + 1] - DOUX[i]) * (k - (float)i);
}

static void point(double x, double y, double n)
{
    const int i = (int)grille(en_x(grille(x))), j = (int)grille(en_y(grille(y)));
    if (i < X0 || j < Y0 || i > X1 || j > Y1)
        return;
    eclairer(i, j, (float)n);
}

// Suivre une ligne, du gris `n` au début au gris `n2` au bout ; `pointille` : un point sur deux.
static void ligne(const pt_t *P, int nb, double n, double n2, bool pointille)
{
    float longue = 0, s = 0;
    if (nb < 1)
        return;
    pt_t a = place(P[0]), b = a;
    if (n != n2)
        for (int i = 1; i < nb; i++)
        {
            b = place(P[i]);
            longue += (float)hypot(b.x - a.x, b.y - a.y);
            a = b;
        }
    a = place(P[0]);
    for (int i = nb > 1 ? 1 : 0; i < nb; i++)
    {
        b = place(P[i]);
        const int g = (int)fmax(X0, ceil(fmin(a.x, b.x) - 1)), d = (int)fmin(X1, floor(fmax(a.x, b.x) + 1));
        const int h = (int)fmax(Y0, ceil(fmin(a.y, b.y) - 1)), f = (int)fmin(Y1, floor(fmax(a.y, b.y) + 1));
        const float ax = (float)a.x, ay = (float)a.y, dx = (float)(b.x - a.x), dy = (float)(b.y - a.y), d2 = dx * dx + dy * dy, l = sqrtf(d2);
        for (int y = h; y <= f; y++)
            for (int x = g; x <= d; x++)
            {
                const float u = (float)x - ax, v = (float)y - ay, t0 = d2 > 0 ? (u * dx + v * dy) / d2 : 0, t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0;
                const float p = u - t * dx, q = v - t * dy, e2 = p * p + q * q;
                if (e2 >= 1)
                    continue;
                float c = 1 - sqrtf(e2);
                if (pointille)
                {
                    const float z = fmodf(s + t * l, 2);
                    c *= fmaxf(0, fminf(1, fminf(z + 0.5f, 1 - z + 0.5f)));
                    if (c <= 0)
                        continue;
                }
                eclairer(x, y, ((float)n + (float)(n2 - n) * (longue > 0 ? (s + t * l) / longue : 0)) * doux(c));
            }
        s += l;
        a = b;
    }
}
static void trait(const pt_t *P, int nb, double n) { ligne(P, nb, n, n, false); }
static void droite(double ax, double ay, double bx, double by, double n) { trait((pt_t[2]) { { ax, ay }, { bx, by } }, 2, n); }

// Vider une forme, avant d'en tracer le bord : ce qui passe devant.
#define POINTS 270                              // la plus longue : la bague de l'iris, 237
static pt_t A[POINTS];                          // la ligne qu'on prépare
static void cacher(pt_t *P, int nb)
{
    double haut = 1e9, bas = -1e9;
    for (int i = 0; i < nb; i++)
    {
        P[i] = place(P[i]);
        haut = fmin(haut, P[i].y);
        bas = fmax(bas, P[i].y);
    }
    for (int y = (int)fmax(0, floor(haut)); y <= (int)fmin(ECRAN_H_ - 1, ceil(bas)); y++)
    {
        float c[ECRAN_L] = { 0 };
        for (int k = 0; k < 4; k++)             // quatre lignes par point ; entre deux bords, c'est dedans
        {
            const double Y = y - 0.375 + 0.25 * k;
            double X[16];
            int n = 0;
            for (int i = 0, j = nb - 1; i < nb; j = i++)
                if ((P[i].y > Y) != (P[j].y > Y) && n < 16)
                {
                    const double x = (P[j].x - P[i].x) * (Y - P[i].y) / (P[j].y - P[i].y) + P[i].x;
                    int q = n++;
                    for (; q > 0 && X[q - 1] > x; q--)
                        X[q] = X[q - 1];
                    X[q] = x;
                }
            for (int i = 0; i + 1 < n; i += 2)
                for (int x = (int)fmax(0, grille(X[i])); x <= (int)fmin(ECRAN_L - 1, grille(X[i + 1])); x++)
                    c[x] += 0.25f * (float)part(fmin(x + 0.5, X[i + 1]) - fmax(x - 0.5, X[i]));
        }
        for (int x = 0; x < ECRAN_L; x++)
            if (c[x] > 0)
                T[y * ECRAN_L + x] = (uint16_t)((float)T[y * ECRAN_L + x] * (1 - fminf(1, c[x])) + 0.5f);
    }
}

// Un arc d'ellipse, à la suite de `n` points ; les angles en tours, 0 en haut, dans le sens de la montre. Rend combien il y en a.
static int arc(pt_t *P, int n, double cx, double cy, double rx, double ry, double de, double a)
{
    const int k = (int)fmax(6, ceil(fabs(a - de) * TOUR * fmax(rx, ry) * 1.5));
    const double pas = (a - de) / k * TOUR, cp = cos(pas), sp = sin(pas);
    double x = sin(de * TOUR), y = cos(de * TOUR);
    for (int i = 0; i <= k && n < POINTS; i++)
    {
        const double z = x * cp + y * sp;
        P[n++] = (pt_t) { cx + x * rx, cy - y * ry };
        y = y * cp - x * sp;
        x = z;
    }
    return n;
}
static pt_t sur(double cx, double cy, double r, double t) { return (pt_t) { cx + sin(t * TOUR) * r, cy - cos(t * TOUR) * r }; }

// --- Les grandes lettres (ecrans-trait/lettres.js) : un trait d'un point, deux cercles l'un sur l'autre. Celles qu'il faut ici. ------

// `r`, le rayon : 2r + 1 de large, 4r + 1 de haut ; 3 pour les nombres, 2 pour un nom trop long.
#define GRAND 3
#define ECART 3
typedef struct { pt_t P[64]; int n, r; } boucle_t;
static void un_arc(boucle_t *b, double cy, double de, double a) { b->n = arc(b->P, b->n, b->r, cy, b->r, b->r, de, a); }
static void un_point(boucle_t *b, double x, double y) { b->P[b->n++] = (pt_t) { x, y }; }
static void venu(boucle_t *b, double y0, double y1)         // la panse d'un B, d'un P, d'un R
{
    un_point(b, 0, y0);
    un_point(b, b->r, y0);
    b->n = arc(b->P, b->n, b->r, (y0 + y1) / 2, b->r, (y1 - y0) / 2, 0, 0.5);
    un_point(b, 0, y1);
}

static int large_signe(char c, int r)
{
    return c == '1' ? (int)fmax(2, grille(r * 0.75)) + 1 : c == '.' ? 1 : c == 'L' || c == 'E' ? 2 * r : c == 'M' ? 2 * r + 3 : 2 * r + 1;
}
static int large_fin(const char *s, int r, int ecart)
{
    int l = -ecart;
    for (; *s; s++)
        l += large_signe(*s, r) + ecart;
    return l;
}

// Les traits d'un signe, dans sa case : la ligne `k` ; faux : il n'y en a plus.
static bool signe(char c, int k, boucle_t *b)
{
    const double R = b->r, X = 2 * R, Y = 4 * R, m = 2 * R, B = 3 * R, q = asin(1.0 / R) / TOUR;
    b->n = 0;
    switch (c)
    {
        case '0': case 'O':
            if (k)
                return false;
            un_arc(b, R, 0.75, 1.25);
            un_arc(b, B, 0.25, 0.75);
            un_point(b, 0, R);
            return true;
        case '1':
        {
            const double h = fmax(2, grille(R * 0.75));
            un_point(b, 0, h);
            un_point(b, h, 0);
            un_point(b, h, Y);
            return !k;
        }
        case '2':
        {
            double a = atan2(-R, -B) / TOUR + 1;
            a = a - floor(a) - acos(R / hypot(R, B)) / TOUR;
            un_arc(b, R, 0.75, 1 + a);
            un_point(b, 0, Y);
            un_point(b, X, Y);
            return !k;
        }
        case '3':
            un_point(b, 0, 0);
            un_point(b, X, 0);
            un_point(b, R, m);
            un_arc(b, B, 0, 0.75 - q);
            return !k;
        case '4':
        {
            const double s = grille(1.45 * R);
            un_point(b, s, Y);
            un_point(b, s, 0);
            un_point(b, 0, 2 * s);
            un_point(b, X, 2 * s);
            return !k;
        }
        case '5':
            un_point(b, X - (R > 2 ? 1 : 0), 0);
            un_point(b, 0, 0);
            un_point(b, 0, m);
            un_point(b, R, m);
            un_arc(b, B, 0, 0.75 - q);
            return !k;
        case '6':
            if (k)
                un_arc(b, B, 0, 1);
            else
            {
                un_arc(b, R, 1.25 - q, 0.75);
                un_point(b, 0, B);
            }
            return k < 2;
        case '7':
            un_point(b, 0, 0);
            un_point(b, X, 0);
            un_point(b, grille(R / 2), Y);
            return !k;
        case '8':
            un_arc(b, k ? B : R, 0, 1);
            return k < 2;
        case '9':
            if (k)
            {
                un_point(b, X, R);
                un_arc(b, B, 0.25, 0.75 - q);
            }
            else
                un_arc(b, R, 0, 1);
            return k < 2;
        case '.':
            un_point(b, 0, Y);
            return !k;
        case 'A':
            if (k)
            {
                un_point(b, 0, m + 1);
                un_point(b, X, m + 1);
            }
            else
            {
                un_point(b, 0, Y);
                un_point(b, 0, R);
                un_arc(b, R, 0.75, 1.25);
                un_point(b, X, Y);
            }
            return k < 2;
        case 'C':
            un_arc(b, R, 1.25 - q, 0.75);
            un_arc(b, B, 0.75, 0.25 + q);
            return !k;
        case 'D':
            un_point(b, 0, 0);
            un_point(b, R, 0);
            un_arc(b, R, 0, 0.25);
            un_arc(b, B, 0.25, 0.5);
            un_point(b, 0, Y);
            un_point(b, 0, 0);
            return !k;
        case 'E':
            if (k)
            {
                un_point(b, 0, m);
                un_point(b, X - 2, m);
            }
            else
            {
                un_point(b, X - 1, 0);
                un_point(b, 0, 0);
                un_point(b, 0, Y);
                un_point(b, X - 1, Y);
            }
            return k < 2;
        case 'H':
            un_point(b, k == 1 ? X : 0, k == 2 ? m : 0);
            un_point(b, k ? X : 0, k == 2 ? m : Y);
            return k < 3;
        case 'L':
            un_point(b, 0, 0);
            un_point(b, 0, Y);
            un_point(b, X - 1, Y);
            return !k;
        case 'M':
            un_point(b, 0, Y);
            un_point(b, 0, 0);
            un_point(b, R + 1, m);
            un_point(b, X + 2, 0);
            un_point(b, X + 2, Y);
            return !k;
        case 'S':
            un_arc(b, R, 1.25 - q, 0.5);
            un_arc(b, B, 0, 0.75 - q);
            return !k;
        case 'U':
            un_point(b, 0, 0);
            un_point(b, 0, B);
            un_arc(b, B, 0.75, 0.25);
            un_point(b, X, 0);
            return !k;
        case 'Y':
            un_point(b, k ? R : 0, k ? m : 0);
            un_point(b, R, k ? Y : m);
            if (!k)
                un_point(b, X, 0);
            return k < 2;
        case 'B': case 'P': case 'R':
            if (!k)
            {
                un_point(b, 0, 0);
                un_point(b, 0, Y);
            }
            else if (k == 1)
                venu(b, 0, c == 'P' ? m + 1 : m);
            else if (c == 'B')
                venu(b, m, Y);
            else
            {
                un_point(b, R, m);
                un_point(b, X, Y);
            }
            return k < (c == 'P' ? 2 : 3);
        default: return false;
    }
}

static void fin(double x, double y, const char *s, int r, double n, int ecart)
{
    static boucle_t b;
    const int l = large_fin(s, r, ecart);
    b.r = r;
    if (MARGE)
    {
        const double milieu = x + (l - 1) / 2.0, d = grille(en_x(milieu) - milieu);
        ancre = fmax(MARGE - x, fmin(ECRAN_L - 1 - MARGE - (x + l - 1), d));
        ancree = true;
    }
    for (; *s; s++)
    {
        for (int k = 0; signe(*s, k, &b); k++)
        {
            for (int i = 0; i < b.n; i++)
                b.P[i] = (pt_t) { b.P[i].x + x, b.P[i].y + y };
            trait(b.P, b.n, n);
        }
        x += large_signe(*s, r) + ecart;
    }
    ancree = false;
}

// --- Les quatre dessins -----------------------------------------------------------------------------------------------------

typedef struct { const page_ds_t *d; bool libre; double v[4]; char dit[4][8], unite[4]; } etat_t;

static double gris_mot(const etat_t *E, int i) { return E->libre ? 7 : E->d->actif == i ? 15 : 3; }
// Un nombre que la DS n'a pas entendu n'est qu'une supposition : en gris.
static double gris_nombre(const etat_t *E, int i)
{
    const bool su = E->d->su >> PAGES_DS[E->d->page][i] & 1;
    return E->libre ? (su ? 15 : 6) : E->d->actif == i ? (su ? 15 : 9) : su ? 6 : 4;
}
static bool sert(const etat_t *E, int i) { return PAGES_DS[E->d->page][i] >= 0 && E->d->bras != BRAS_BATTERIE; }
// Le nombre d'une molette, au-dessus d'elle, et son unité en petit : les deux ensemble, au milieu (comme les secondes de montagnes.js).
static int debut(const etat_t *E, int i, int x) { return (int)grille(x - (large_fin(E->dit[i], GRAND, ECART) + (E->unite[i] ? 6 : 0) - 1) / 2.0); }
static void nombre(const etat_t *E, int i, int x, int y) { fin(debut(E, i, x), y, E->dit[i], GRAND, gris_nombre(E, i), ECART); }

static int cadre(pt_t *P, double x, double y, double l, double h)
{
    const double X = x + l - 1, Y = y + h - 1;
    P[0] = P[4] = (pt_t) { x, y };
    P[1] = (pt_t) { X, y };
    P[2] = (pt_t) { X, Y };
    P[3] = (pt_t) { x, Y };
    return 5;
}
// En haut de l'iris et du diapason : la DS, et le bras dans son cadre (son nom s'écrit à la fin, avec les petits mots).
static int cartouche(const etat_t *E) { return E->d->bras == BRAS_INCONNU ? 0 : texte_large(PETIT, BRAS[E->d->bras]) + 6; }
static void entete(const etat_t *E)
{
    const int l = cartouche(E);
    fin(1, 1, "DS", GRAND, E->libre ? 15 : 8, 2);
    if (l)
        trait(A, cadre(A, 127 - l, 1, l, 9), 7);
}

// SOUND · TONE : l'iris d'un objectif. La coupure l'ouvre, la résonance fait sonner son bord.
static void iris(const etat_t *E)
{
    enum { LAMES = 7 };
    const double cx = 64, cy = 25, r = 25, coupure = E->v[0] / 100, reso = E->v[1] / 100, n = E->libre ? 1 : 0.62, q = mel(2, r * 0.86, coupure), t0 = 0.012 + coupure * 0.1;
    trait(A, arc(A, 0, cx, cy, r, r, 0, 1), 9 * n);
    const double fort = E->d->actif == 0 ? 1 : n, sonne = E->d->actif == 1 ? 1 : n;
    for (int k = 0; k < LAMES; k++)
    {
        const pt_t a = sur(cx, cy, q, (double)k / LAMES + t0), z = sur(cx, cy, q, (double)(k + 1) / LAMES + t0);
        const double l = hypot(z.x - a.x, z.y - a.y), ux = (z.x - a.x) / l, uy = (z.y - a.y) / l;
        int nb = 0;
        for (double s = 0; s < 3 * r; s += 0.5)
        {
            const pt_t p = { a.x + ux * s, a.y + uy * s };
            if (s > l * 0.6 && hypot(p.x - cx, p.y - cy) > r)
                break;
            A[nb++] = p;
        }
        ligne(A, nb, 15 * fort, 6 * fort, false);
    }
    const double m = reso * 4;
    for (int j = 1; j <= (int)ceil(m); j++)
    {
        const double g = 12 * pow(0.64, j - 1) * part(m - j + 1) * sonne;
        if (q - j * 3 < 1.2 || g < 3.4)
            break;
        for (int k = 0; k <= LAMES; k++)
            A[k] = sur(cx, cy, q - j * 3, (double)k / LAMES + t0);
        trait(A, LAMES + 1, g);
    }
    static const uint8_t OU[4][2] = { { 16, 24 }, { 43, 44 }, { 85, 44 }, { 112, 24 } };
    for (int i = 0; i < 4; i++)
    {
        if (!sert(E, i))
            continue;
        nombre(E, i, OU[i][0], OU[i][1] + 7);
        if (OU[i][1] < 40)
        {
            const double g = E->libre ? 5 : E->d->actif == i ? 15 : 3;
            ligne((pt_t[2]) { { OU[i][0], OU[i][1] + 23 }, { OU[i][0], 63 } }, 2, g, g, E->d->actif != i);
        }
    }
    entete(E);
}

// SOUND · BODY : un diapason couché, juste frappé. Le vibrato au bout des branches, la durée dans leur longueur, l'écho au pied.
enum { COUDE = 75, PIED = 94, AXE = 36 };
static double branche_w, branche_bout;
static double haut(double x, double d)
{
    const double h = branche_w + d * pow((COUDE - x) / (COUDE - branche_bout), 1.4), e = floor(h);
    return e + part((h - e - 0.5) * 4 + 0.5);
}
static void branche(double d, const double *vus, int nb, double n, double n2, double vite)
{
    for (double x = branche_bout; x < COUDE; x++)
    {
        const double h = haut(x, d), e = floor(h), g = mel(n, n2, part((x - branche_bout) / (COUDE - branche_bout) * vite));
        for (int i = 0; i < nb; i++)            // deux traits qui se rejoignent s'arrêtent avant
            if (vus[i] != d && fabs(haut(x, vus[i]) - h) < 1.9)
                return;
        for (int s = -1; s <= 1; s += 2)
        {
            point(x, AXE + s * e, g * pow(1 - h + e, 0.8));
            point(x, AXE + s * (e + 1), g * pow(h - e, 0.8));
        }
    }
}
static void diapason(const etat_t *E)
{
    const double vib = E->v[0] / 100, duree = E->v[1] / 100, large = E->v[2] / 100, espace = E->v[3] / 100;
    const double AGE = 0.45, FORCE = 1;         // la note qui vient de le frapper : l'instant choisi par son dessin (FICHE.repos)
    #define CLAIR(i) (E->libre || E->d->actif == (i) ? 15 : 6)
    branche_w = grille(mel(2, 6, large));
    branche_bout = grille(mel(57, 3, duree));
    const double a = vib * 6 * (0.7 + 0.3 * FORCE * exp(-AGE * mel(0.7, 0.1, duree)));
    #define ECARTE(age) fmax(1 - branche_w, a * cos((age) / 4 * 2 * M_PI))
    double vus[6];
    int nb = 0, gr = 0;
    const double vif = ECARTE(AGE);
    vus[nb++] = vif;
    static const uint8_t G[4] = { 10, 7, 5, 4 };
    for (int k = 1; k <= 16 && gr < 4; k++)     // là où elles viennent de passer, de plus en plus sombre
    {
        const double d = ECARTE(AGE - k * 0.25);
        bool pres = false;
        for (int i = 0; i < nb; i++)
            pres = pres || fabs(haut(branche_bout, vus[i]) - haut(branche_bout, d)) < 2.9;
        if (pres)
            continue;
        vus[nb++] = d;
        branche(d, vus, nb, G[gr++] * (E->d->actif == 0 ? 1.3 : E->libre ? 1 : 0.5), 3, 1.6);
    }
    branche(vif, NULL, 0, E->d->actif == 0 ? 15 : CLAIR(1), E->d->actif == 0 ? 6 : CLAIR(1), 1.6);
    trait(A, arc(A, 0, COUDE, AXE, branche_w, branche_w, 0, 0.5), E->d->actif == 1 ? 15 : CLAIR(2));
    droite(COUDE + branche_w, AXE, PIED - 2, AXE, CLAIR(3));
    trait(A, arc(A, 0, PIED, AXE, 2, 2, 0, 1), CLAIR(3));
    const double m = espace * 5;
    for (int k = 1; k <= (int)ceil(m); k++)     // les ondes quittent le pied
    {
        const double r = 2 + k * 6, t = fmin(0.1, asin(fmin(1, 11 / r)) / 2 / M_PI), loin = AGE * 1.3 - k + 0.6, passe = FORCE * exp(-loin * loin);
        const double n = part(m - k + 1) * borne(11 - 1.5 * k + 7 * passe, 0, 15) * (E->libre ? 1 : E->d->actif == 3 ? 1.5 : 0.5);
        if (n > 2.5)
            trait(A, arc(A, 0, PIED, AXE, r, r, 0.25 - t, 0.25 + t), fmin(15, n));
    }
    for (int i = 0; i < 4; i++)
        if (sert(E, i))
            nombre(E, i, 16 + 32 * i, 51);
    entete(E);
    #undef CLAIR
    #undef ECARTE
}

// SOUND · ENV : des montagnes russes en bois. La montée, la descente, le plat, la dernière pente ; trois wagons.
enum { SOL = 61, CIME = 26, COL = 32 };
typedef struct { pt_t P[4][23]; int n[4]; } voie_t;
static int pente(pt_t *P, int n, double xa, double ya, double xb, double yb)
{
    const double m = (xb - xa) * 0.5;
    for (int i = 0; i <= 20; i++)
    {
        const double t = i / 20.0, u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t;
        P[n++] = (pt_t) { p * xa + q * (xa + m) + r * (xb - m) + s * xb, p * ya + q * ya + r * yb + s * yb };
    }
    return n;
}
static double hauteur(const voie_t *W, double x)
{
    for (int k = 0; k < 4; k++)
        for (int i = 1; i < W->n[k]; i++)
        {
            const pt_t a = W->P[k][i - 1], b = W->P[k][i];
            if (x >= a.x && x <= b.x)
                return a.x == b.x ? fmin(a.y, b.y) : mel(a.y, b.y, (x - a.x) / (b.x - a.x));
        }
    return SOL;
}
static double large_pente(double ms) { return grille(mel(4, 30, pow(part(ms / 10000), 0.34))); }
static void montagnes(const etat_t *E)
{
    static voie_t W;
    const double a = E->v[0], d = E->v[1], s = E->v[2], r = E->v[3], plat = grille(mel(SOL - 2, CIME + 2, s / 100));
    const double la = large_pente(a), ld = large_pente(d), lr = large_pente(r), xs = COL, xp = 2 * COL, xr = 3 * COL;
    W.P[0][0] = (pt_t) { 1, SOL - 1 };
    W.n[0] = pente(W.P[0], 1, xs - la, SOL - 1, xs, CIME);
    W.n[1] = pente(W.P[1], 0, xs, CIME, xs + ld, plat);
    W.P[1][W.n[1]++] = (pt_t) { xp, plat };
    W.P[2][0] = (pt_t) { xp, plat };
    W.P[2][1] = (pt_t) { xr, plat };
    W.n[2] = 2;
    W.n[3] = pente(W.P[3], 0, xr, plat, xr + lr, SOL - 1);
    W.P[3][W.n[3]++] = (pt_t) { 126, SOL - 1 };
    for (int x = 4; x < 127; x += 4)            // la forêt de poteaux, et le sol
    {
        const double y = ceil(hauteur(&W, x)) + 2;
        if (y < SOL - 1)
            droite(x, y, x, SOL, E->libre || E->d->actif == (x / COL < 3 ? x / COL : 3) ? 5 : 3);
    }
    droite(0, SOL, 127, SOL, E->libre ? 5 : 3);
    for (int i = 0; i < 4; i++)
        trait(W.P[i], W.n[i], E->libre ? 14 : E->d->actif == i ? 15 : 6);
    // les wagons : 471 ms après le début d'une note qui en dure 643, l'instant choisi par son dessin
    const double PAS = 15000.0 / 140, ms = 4.4 * PAS, tenue = 6 * PAS;
    const double x = ms < a ? mel(xs - la, xs, ms / a) : ms < a + d ? mel(xs, xs + ld, (ms - a) / d) : mel(xs + ld, xr, part((ms - a - d) / fmax(1, tenue - a - d)));
    for (int k = 2; k >= 0; k--)
    {
        const double wx = grille(x - k * 5), wy = grille(hauteur(&W, fmax(1, wx))) - 3;
        if (wx < 2)
            continue;
        cacher(A, cadre(A, wx - 2, wy - 2, 6, 4));
        trait(A, cadre(A, wx - 1, wy - 1, 4, 3), 15 - k * 2);
    }
    static const uint8_t OU[4] = { 16, 48, 79, 112 };
    for (int i = 0; i < 4; i++)
        if (sert(E, i))
            nombre(E, i, OU[i], 7);
}

// MIX · SPACE : un phare, la nuit. Son faisceau se pose là où est le son ; l'écho le prolonge en éclats ; le volume est le halo de la
// lanterne, comme sur la DS (là-bas, dans l'app : la réverbe).
static void tour(double n, double fut)
{
    enum { X = 64, PIED_ = 29 };
    droite(X - 5, 19, X + 5, 19, n);
    trait((pt_t[4]) { { X - 3, 21 }, { X - 3, PIED_ }, { X + 3, PIED_ }, { X + 3, 21 } }, 4, fut);
}
static void phare(const etat_t *E)
{
    enum { X = 64, Y = 14, PIED_ = 29, HORIZON = 25 };
    #define PART(i) (E->libre || E->d->actif == (i) ? 1 : 0.42)
    const double pan = E->v[0], large = E->v[1], echo = E->v[2], halo = E->v[3], feu = 0.67;
    const double a = pan / 100 * 0.235 * TOUR, sx = sin(a), sy = cos(a), r = 19 * pow(large / 200, 0.8), pres = pow(sy, 6);
    const double cx = X + 29 * sx, cy = grille(PIED_ + 3 + 8 * sy + pres), rx = fmax(0.01, r * (1 + 0.45 * pres)), ry = fmax(0.01, fmin(grille(6 - pres), grille(r * (1 + 0.45 * pres) * 0.3)));
    const double m = halo / 100 * 4;
    for (int k = 0; k < (int)ceil(m); k++)
        trait(A, arc(A, 0, X, Y, 10 + k * 3, 10 + k * 3, -0.32, 0.32), mel(9, 4, k / 3.0) * part(m - k) * PART(3));
    droite(0, HORIZON, 127, HORIZON, E->libre ? 5 : 3);
    // la lumière vient vers nous : elle passe devant la tour, qui s'efface derrière elle
    const double bois = E->libre ? 12 : 6, fut = fmax(3, bois * mel(1, 0.35, part(sy * sy * 1.15)));
    cacher((pt_t[4]) { { X - 5, 19 }, { X + 5, 19 }, { X + 4, PIED_ }, { X - 4, PIED_ } }, 4);
    tour(bois, fut);
    const double n = E->d->actif == 0 || E->d->actif == 1 ? 15 : mel(10, 15, feu) * PART(0);
    const double p = (X - cx) / rx, q = (Y - cy) / ry, vers = atan2(q, p), o = acos(fmin(1, 1 / hypot(p, q)));
    const pt_t B[2] = { { cx + rx * cos(vers - o), cy + ry * sin(vers - o) }, { cx + rx * cos(vers + o), cy + ry * sin(vers + o) } };
    cacher((pt_t[3]) { { X, Y }, B[0], B[1] }, 3);
    cacher(A, arc(A, 0, cx, cy, rx, ry, 0, 1));
    tour(bois * 0.35, fut);
    for (int k = 0; k < 2; k++)
        ligne((pt_t[2]) { { X, Y }, B[k] }, 2, n * mel(1, 0.3, pres), n * mel(1, 0.9, pres), false);
    trait(A, arc(A, 0, cx, cy, rx, ry, 0, 1), n);
    // l'écho : des éclats sur l'eau, au-delà ; de face, ils se décalent d'un côté puis de l'autre, comme un reflet
    static const int8_t COTE[5] = { -4, 5, -3, 4, -1 };
    const double e = echo / 100, court = 0.7 / 4 * 6, dessous = cy + ry + 3, pas = fmin(3, floor((57 - dessous) / 4));
    for (int k = 0; k < (int)ceil(e * 5); k++)
    {
        const double l = fmax(0.5, mel(fmin(r * 0.6, 8), rx * 0.56, pres) * pow(0.78, k)), x = cx + sx * (r * 0.55 + 2 + k * 5) + pres * fmin(1, r / 8) * COTE[k], y = dessous + k * pas;
        droite(x - l, y, x + l, y, 14 * pow(mel(0.62, 0.86, e), k) * part(e * 5 - k) * mel(0.6, 1.1, exp(-(court - k) * (court - k))) * PART(2));
    }
    cacher((pt_t[5]) { { X - 3, 18 }, { X - 4, 10 }, { X, 6 }, { X + 4, 10 }, { X + 3, 18 } }, 5);
    for (int c = -1; c <= 1; c += 2)
        droite(X + c * 3, 11, X + c * 3, 18, bois);
    trait((pt_t[4]) { { X - 4, 10 }, { X, 6 }, { X + 4, 10 }, { X - 4, 10 } }, 4, bois);
    droite(X, 13, X, 15, mel(7, 15, feu));
    const char *nom = E->d->bras == BRAS_INCONNU ? "DS" : BRAS[E->d->bras];
    fin(1, 1, nom, large_fin(nom, GRAND, 2) <= 44 ? GRAND : 2, E->libre ? 15 : 6, 2);      // aussi grand qu'il tient dans le ciel
    if (!E->libre && sert(E, E->d->actif))      // un seul nombre, celui qu'on tourne
        fin(126 - large_fin(E->dit[E->d->actif], GRAND, ECART) + 1, 1, E->dit[E->d->actif], GRAND, gris_nombre(E, E->d->actif), ECART);
    #undef PART
}

void dessiner_ds(const page_ds_t *d, uint8_t *vue)
{
    // Ce que montrent les molettes sans réglage : le repos de chaque dessin ; pour l'iris, ni mordant ni bruit.
    static const double REPOS[NB_PAGES_DS][4] = { [DS_IRIS] = { 0 }, [DS_DIAPASON] = { 0, 0, 55 }, [DS_MONTAGNES] = { 0, 0, 55 }, [DS_PHARE] = { 0, 100 } };
    static const uint8_t Y[NB_PAGES_DS] = { 24, 18, 0, 59 }, Y_NOMBRE[NB_PAGES_DS] = { 31, 51, 7 }, X_ENV[4] = { 16, 48, 79, 112 };
    if (DOUX[256] == 0)
        for (int i = 0; i < 258; i++)
            DOUX[i] = powf((float)i / 256, 0.8f);
    etat_t E = { .d = d, .libre = d->actif < 0 };
    for (int i = 0; i < 4; i++)
    {
        const int k = PAGES_DS[d->page][i];
        E.v[i] = REPOS[d->page][i];
        if (!sert(&E, i))
            continue;
        E.v[i] = k == S_PAN ? (d->v[k] - 64) * 100 / 64.0 : d->page == DS_MONTAGNES ? son_duree(d->v[k]) : d->v[k] * 100 / 127.0;
        son_texte(k, d->v[k], E.dit[i], &E.unite[i]);
    }
    memset(T, 0, sizeof(T));
    static void (*const DESSINS[NB_PAGES_DS])(const etat_t *) = { iris, diapason, montagnes, phare };
    DESSINS[d->page](&E);
    for (int i = 0; i < ECRAN_POINTS; i++)
        vue[i] = (uint8_t)((T[i] + 2048) >> 12);
    // leurs noms et leurs unités, en petites capitales
    for (int i = 0; i < 4; i++)
    {
        if (!sert(&E, i))
            continue;
        const int x = d->page == DS_MONTAGNES ? X_ENV[i] : d->page == DS_IRIS && i ? 36 : 16 + 32 * i, y = d->page == DS_IRIS && i ? 44 : Y[d->page];
        texte_centre(vue, PETIT, x, y, SONS[PAGES_DS[d->page][i]].nom, (int)gris_mot(&E, i));
        if (E.unite[i])
            texte(vue, PETIT, debut(&E, i, x) + large_fin(E.dit[i], GRAND, ECART) + 2, Y_NOMBRE[d->page] + 8, (char[2]) { E.unite[i], 0 }, (int)gris_mot(&E, i));
    }
    if (d->page <= DS_DIAPASON && cartouche(&E))
        texte(vue, PETIT, 130 - cartouche(&E), 3, BRAS[d->bras], 7);
}
