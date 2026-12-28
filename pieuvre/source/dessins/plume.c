// LE CLAVIER, ÉCRIRE UN NOM : une plume et son encrier (`maquette/dessins-ds/plume.js`). Douze places ; la pointe est à celle qu'on
// écrit, et la suit ; la plume se balance au tempo. v : -, -, -, ce qu'on nomme (0 le morceau, 1 la scène, 2 la piste, 3 le son) ;
// nom : ce qu'on écrit, tel quel. La pieuvre cachée : l'encre, c'est elle ; elle sort de l'encrier.
//
// L'écart avec la maquette : un nom plus long que les douze places montre ses douze derniers signes, et le compte est celui du nom sur 23.
#include <string.h>
#include "plume.h"
#include "poulpe.h"
#include "../trait/tampon.h"

#define PLACES 12
#define LIGNE PT(37)

static const char SIGNES[] = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
static const char LATINES[] = "AAAAAAACEEEEIIIIDNOOOOOxOUUUUYPsaaaaaaaceeeeiiiidnooooo/ouuuuypy";     // U+00C0 à U+00FF

// Le nom sans ses accents, la casse comme elle est (les lettres de cette page ont des minuscules) ; rend le nombre de signes
static int sans_accent(const char *s, char v[32])
{
    int n = 0;
    while (*s && n < 31)
    {
        const uint8_t c = (uint8_t)*s++;
        if (c < 0x80)
            v[n++] = (char)c;
        else if (c == 0xC3 && *s)
            v[n++] = LATINES[(uint8_t)*s++ & 0x3F];
        else
        {
            while (((uint8_t)*s & 0xC0) == 0x80)
                s++;
            if (c != 0xCC && c != 0xCD)         // un accent posé à part : rien
                v[n++] = '?';
        }
    }
    v[n] = 0;
    return n;
}

// --- Les lettres ----------------------------------------------------------------------------------------------------------------
// Les minuscules, au trait, dans la case des capitales de 13 points de haut, à partir de (x, y) ; les capitales, les chiffres et les
// signes sont les lettres fines du crayon.

// Les lettres sont une table de gestes (une branche de code par lettre pèserait le triple) : des places en dixièmes de point, plus dix.
enum { FIN, TRAIT, PANSE, PAR, COURBE, ARC, FAIT, POINT };
#define N(v) ((uint8_t)((v) * 10 + 10.5))
#define L(a, b, c, d) TRAIT, N(a), N(b), N(c), N(d)
#define O() PANSE
#define S(u, v) PAR, N(u), N(v)
#define B(a0, b0, a1, b1, a2, b2, a3, b3) COURBE, N(a0), N(b0), N(a1), N(b1), N(a2), N(b2), N(a3), N(b3)
#define R(u, v, r, de, a) ARC, N(u), N(v), N(r), de, a
#define T() FAIT
#define G(u, v) POINT, N(u), N(v)
#define F(...) (const uint8_t[]){ __VA_ARGS__, FIN }
enum { HAUT_, GAUCHE_, C_DE, C_A, BAS_, R_A };          // les angles des arcs
#define Q TOUR(0.0541)          // asin(1/3) en tours : là où s'arrêtent la panse du c et du e
static const int32_t ANGLES[] = { TOUR(0.25), TOUR(-0.25), TOUR(0.25) - Q, TOUR(-0.75) + Q, TOUR(-0.75), TOUR(0.1) };
#define ARCHE S(0, 9), R(3, 9, 3, GAUCHE_, HAUT_), S(6, 12), T()      // du h et du n : la hampe de l'une monte

static const uint8_t *const MINUSCULES[26] = {
    F(O(), L(6, 6, 6, 12)),
    F(L(0, 0, 0, 12), O()),
    F(R(3, 9, 3, C_DE, C_A), T()),
    F(O(), L(6, 0, 6, 12)),
    F(S(0, 9), S(6, 9), R(3, 9, 3, HAUT_, C_A), T()),
    F(B(5, 0.4, 3.2, -0.5, 2, 0.6, 2, 3), S(2, 12), T(), L(0, 6, 4, 6)),
    F(O(), S(6, 6), B(6, 13, 6, 16.6, 2.4, 16.9, 0.6, 15.2), T()),
    F(L(0, 0, 0, 12), ARCHE),
    F(L(0, 6, 0, 12), G(0, 3)),
    F(S(3, 6), B(3, 13.4, 3, 15.6, 1.6, 16.2, 0, 15.8), T(), G(3, 3)),
    F(L(0, 0, 0, 12), L(5, 6, 0, 10), L(2, 9, 5, 12)),
    F(S(0, 0), B(0, 10, 0, 11.5, 0.7, 12, 2, 12), T()),
    F(L(0, 6, 0, 12), S(0, 8), R(2, 8, 2, GAUCHE_, HAUT_), S(4, 12), T(), S(4, 8), R(6, 8, 2, GAUCHE_, HAUT_), S(8, 12), T()),
    F(L(0, 6, 0, 12), ARCHE),
    F(O()),
    F(L(0, 6, 0, 16), O()),
    F(O(), L(6, 6, 6, 16)),
    F(L(0, 6, 0, 12), R(3, 9, 3, GAUCHE_, R_A), T()),
    F(B(4.8, 7.4, 4.2, 5.5, 0.5, 5.5, 0.5, 7.6), B(0.5, 7.6, 0.5, 9.4, 5, 8.6, 5, 10.4), B(5, 10.4, 5, 12.5, 0.8, 12.6, 0.2, 10.7), T()),
    F(S(2, 2), B(2, 9.6, 2, 11.6, 3, 12.3, 5, 11.8), T(), L(0, 6, 4, 6)),
    F(S(0, 6), R(3, 9, 3, GAUCHE_, BAS_), S(6, 6), T(), L(6, 6, 6, 12)),
    F(S(0, 6), S(3, 12), S(6, 6), T()),
    F(S(0, 6), S(2, 12), S(4, 7), S(6, 12), S(8, 6), T()),
    F(L(0, 6, 6, 12), L(6, 6, 0, 12)),
    F(L(0, 6, 3, 12), S(6, 6), B(3, 13, 2.2, 15.2, 1.4, 16.2, 0, 15.8), T()),
    F(S(0, 6), S(6, 6), S(0, 12), S(6, 12), T()),
};
#undef N
#undef L
#undef O
#undef S
#undef B
#undef R
#undef T
#undef G
#undef F
#undef Q
#undef ARCHE

// La panse d'une lettre : le rond qui coûte, gardé en tampon
static void forme_panse(const vue_t *V, int x, int y, int gris, int rayon) { rond(V, x, y, rayon, gris); }
static void panse(const vue_t *V, int x, int y, int rayon, int gris)
{
    const int r = rayon + PT(1);
    tampon(V, forme_panse, rayon, x, y, gris, (boite_t){ (int16_t)-r, (int16_t)-r, (int16_t)r, (int16_t)r });
}

static int place_lettre(int v) { v -= 10; return (v * 64 + (v < 0 ? -5 : 5)) / 10; }

static void minuscule(const vue_t *V, char c, int X, int Y, int gris)
{
    pt_t *P = brouillon;
    int n = 0;
    for (const uint8_t *g = MINUSCULES[c - 'a']; *g != FIN;)
    {
        const int geste = *g++;
        int u[8];
        const int nb = geste == TRAIT ? 4 : geste == COURBE ? 8 : geste == PAR || geste == POINT ? 2 : geste == ARC ? 3 : 0;
        for (int k = 0; k < nb; k++)
            u[k] = place_lettre(*g++) + (k & 1 ? Y : X);
        if (geste == ARC)
            u[2] -= X;                  // le rayon n'est pas une place
        switch (geste)
        {
        case TRAIT: ligne(V, u[0], u[1], u[2], u[3], gris); break;
        case PANSE: panse(V, X + PT(3), Y + PT(9), PT(3), gris); break;
        case PAR: P[n++] = pt(u[0], u[1]); break;
        case COURBE: n += bezier(P + n, pt(u[0], u[1]), pt(u[2], u[3]), pt(u[4], u[5]), pt(u[6], u[7]), 0); break;
        case ARC: n += arc(P + n, u[0], u[1], u[2], u[2], ANGLES[g[0]], ANGLES[g[1]], 0); g += 2; break;
        case FAIT: trait(V, P, n, gris); n = 0; break;
        case POINT: grain(V, u[0], u[1], gris); break;
        }
    }
}

// Un signe, son milieu en (x, y le haut des capitales)
static void lettre(const vue_t *V, int x, int y, char c, int gris)
{
    static const uint8_t LARGE[26] = { 7, 7, 7, 7, 7, 6, 7, 7, 1, 4, 6, 3, 9, 7, 7, 7, 7, 6, 6, 6, 7, 7, 9, 7, 7, 7 };
    if (c == ' ')
        return;
    if (c >= 'a' && c <= 'z')
    {
        minuscule(V, c, x - PT((LARGE[c - 'a'] - 1) >> 1), y, gris);
        return;
    }
    const char s[2] = { c, 0 };
    texte_au_centre(V, 3, x, y, s, gris);
    if (c == '0')
        ligne(V, x, y + PT(5), x, y + PT(7), gris);     // le zéro porte un trait : ce n'est pas un O
}

// Les signes que les lettres fines n'ont pas, et la virgule, qu'elles écrivent comme un point
static int signe_a_part(const vue_t *V, int x, int y, uint32_t c, int gris)
{
    #define L(u0, v0, u1, v1) ligne(V, x + PT(u0), y + PT(v0), x + PT(u1), y + PT(v1), gris)
    switch (c)
    {
    case '_': L(-3, 12, 3, 12); return 1;
    case '=': L(-3, 4, 3, 4); L(-3, 8, 3, 8); return 1;
    case ',': grain(V, x, y + PT(11), gris); L(0, 11, -1, 14); return 1;
    case '@': rond(V, x, y + PT(13) / 2, PT(11) / 2, gris); rond(V, x, y + PT(13) / 2, PT(2), gris); return 1;
    default: return 0;
    }
    #undef L
}

// Un caractère tel qu'on le tape, son accent compris : au-dessus d'une minuscule, ou plus haut que la capitale
void signe_clavier(const vue_t *V, int x, int y, uint32_t u, int gris)
{
    static const char ACCENTS[] = "`'^ :  ,`'^:`'^:  `'^ :  `'^:'  ";     // U+00C0 à U+00DF, les minuscules de même
    char accent = ' ';
    if (u >= 0xC0 && u <= 0xFF)
    {
        accent = ACCENTS[(u - 0xC0) & 31];
        u = (uint8_t)LATINES[u - 0xC0];
    }
    else if (u > 0x7F)
        u = '?';
    if (signe_a_part(V, x, y, u, gris))
        return;
    lettre(V, x, y, (char)u, gris);

    const int h = y + (u >= 'a' && u <= 'z' ? PT(3) : PT(-3)), a = PT(5) / 2;       // le pied de l'accent, et sa hauteur
    if (accent == '\'')
        ligne(V, x - PT(1), h, x + PT(3) / 2, h - a, gris);
    if (accent == '`')
        ligne(V, x + PT(1), h, x - PT(3) / 2, h - a, gris);
    if (accent == '^')
    {
        const pt_t P[] = { pt(x - PT(2), h), pt(x, h - a), pt(x + PT(2), h) };
        trait(V, P, 3, gris);
    }
    if (accent == ':')
    {
        grain(V, x - PT(2), h - PT(1), gris);
        grain(V, x + PT(2), h - PT(1), gris);
    }
    if (accent == ',')
    {
        const pt_t P[] = { pt(x, y + PT(12)), pt(x + PT(1), y + PT(14)), pt(x - PT(1), y + PT(15)) };
        trait(V, P, 3, gris);
    }
}

// --- La plume -------------------------------------------------------------------------------------------------------------------
// Sa hampe est une courbe de (0, 0) à (26 + le balancement, -31) ; on la compte en quarantièmes. Les barbes s'en écartent d'un
// profil en amande, de la part 13 à la part 40.

typedef struct { int x, y, dx, dy; } point_t;       // un point de la hampe (PT) et sa pente

static point_t hampe(int i, int pe)
{
    const int u = 40 - i, x1 = PT(5), y1 = PT(-11), x2 = PT(12), y2 = PT(-20), x3 = PT(26) + pe, y3 = PT(-31);
    const int a = 3 * u * u * i, b = 3 * u * i * i, c = i * i * i;
    const int dx = u * u * x1 + 2 * u * i * (x2 - x1) + i * i * (x3 - x2), dy = u * u * y1 + 2 * u * i * (y2 - y1) + i * i * (y3 - y2);
    return (point_t){ (a * x1 + b * x2 + c * x3) / 64000, (a * y1 + b * y2 + c * y3) / 64000, dx >> 7, dy >> 7 };
}

// Le point de la plume : retourné quand l'encrier la gêne (s = -1), posé à sa place
typedef struct { int x, y, s; } pose_plume_t;
static pt_t la(const pose_plume_t *R, int a, int b) { return pt(R->x + R->s * a, R->y + b); }

// Un des deux bords d'une barbe, à `ecart` de la hampe (négatif : de l'autre côté)
static pt_t bord(const pose_plume_t *R, const point_t *h, int d, int ecart)
{
    return d ? la(R, h->x - h->dy * ecart / d, h->y + h->dx * ecart / d) : la(R, h->x, h->y);
}

static void plume(const vue_t *V, const pose_plume_t *R, int pe)
{
    static const uint8_t OU[11] = { 13, 14, 16, 18, 22, 26, 30, 34, 38, 39, 40 };
    static const uint16_t PROFIL[11] = { 0, 100, 172, 214, 253, 251, 218, 161, 76, 47, 0 };      // sin(pi u^0,75)^0,7, pour 256
    pt_t *P = brouillon;
    point_t H[11];
    int D[11];
    for (int i = 0; i < 11; i++)
    {
        H[i] = hampe(OU[i], pe);
        D[i] = longueur(H[i].dx, H[i].dy);
    }
    pt_t A[11], B[11];
    for (int i = 0; i < 11; i++)
    {
        A[i] = bord(R, &H[i], D[i], -(PROFIL[i] * PT(4.6) >> 8));
        B[i] = bord(R, &H[i], D[i], PROFIL[i] * PT(5.6) >> 8);
    }
    for (int i = 0; i < 11; i++)
    {
        P[i] = A[i];
        P[21 - i] = B[i];
    }
    if (R->s < 0)       // (de l'autre côté seulement, l'encrier est derrière)
        cacher(V, P, 22);

    static const uint8_t TIGE[9] = { 11, 14, 17, 20, 24, 28, 32, 36, 40 };
    for (int i = 0; i < 9; i++)
    {
        const point_t q = hampe(TIGE[i], pe);
        P[i] = la(R, q.x, q.y);
    }
    trait(V, P, 9, GRIS(10.5));
    trait(V, A, 11, GRIS(15));
    trait(V, B, 11, GRIS(15));
    static const uint8_t NERVURES[6] = { 3, 4, 5, 6, 7, 8 };        // les rangs de 18, 22, 26, 30, 34 et 38 dans OU
    for (int k = 0; k < 6; k++)
    {
        const point_t q = hampe(15 + 4 * k, pe);
        const pt_t a = la(R, q.x, q.y), b = B[NERVURES[k]];
        ligne(V, a.x, a.y, b.x, b.y, GRIS(6));
    }

    // Le bec : deux courbes qui rejoignent la hampe, et sa fente
    const pt_t o = la(R, 0, 0), h = la(R, H[0].x, H[0].y);
    int n = bezier(P, o, la(R, PT(-0.4), PT(-3.4)), la(R, PT(1.4), PT(-6.6)), h, 8);
    trait(V, P, n, GRIS(15));
    n = bezier(P, o, la(R, PT(2.8), PT(-2)), la(R, PT(4.6), PT(-4.6)), h, 8);
    trait(V, P, n, GRIS(15));
    const pt_t f = la(R, PT(0.5), PT(-0.8)), g = la(R, PT(2.3), PT(-4));
    ligne(V, f.x, f.y, g.x, g.y, GRIS(9));
}

static void encrier(const vue_t *V)
{
    pt_t *P = brouillon;
    P[0] = pt(PT(109), PT(9)); P[1] = pt(PT(117), PT(9)); P[2] = pt(PT(117), PT(12)); P[3] = pt(PT(109), PT(12)); P[4] = P[0];
    trait(V, P, 5, GRIS(9));
    int n = bezier(P, pt(PT(110), PT(12)), pt(PT(110), PT(14.6)), pt(PT(105), PT(14.4)), pt(PT(105), PT(18.4)), 0);
    P[n++] = pt(PT(105), PT(26.6));
    n += bezier(P + n, pt(PT(105), PT(26.6)), pt(PT(105), PT(28.4)), pt(PT(105.8), PT(29)), pt(PT(107.4), PT(29)), 0);
    P[n++] = pt(PT(113.5), PT(29));
    for (int i = n - 2; i >= 0; i--, n++)
        P[n] = pt(PT(227) - P[i].x, P[i].y);
    trait(V, P, n, GRIS(9));
    n = bezier(P, pt(PT(106.4), PT(21)), pt(PT(110), PT(22.2)), pt(PT(116), PT(19.8)), pt(PT(120.6), PT(21)), 0);
    trait(V, P, n, GRIS(6.3));
}

// « ab » : la casse écrite avec des lettres
static void petit_ab(const vue_t *V, int x, int y, int gris)
{
    panse(V, x + PT(1.4), y + PT(2.6), PT(1.4), gris);
    ligne(V, x + PT(2.8), y + PT(1.2), x + PT(2.8), y + PT(4), gris);
    ligne(V, x + PT(5.2), y, x + PT(5.2), y + PT(4), gris);
    panse(V, x + PT(6.6), y + PT(2.6), PT(1.4), gris);
}

void dessin_plume(const vue_t *V, const etat_t *E, const musique_t *M)
{
    static const char *const QUOI[4] = { "SONG", "SCENE", "TRACK", "SOUND" };
    char s[32], t[12];
    const int len = sans_accent(E->nom ? E->nom : "", s), place = borne(len, 1, PLACES), debut = len > PLACES ? len - PLACES : 0;
    const char dernier = len ? s[len - 1] : ' ';
    int rang = 0;
    for (int i = 1; i < 37; i++)
        if (SIGNES[i] == (dernier >= 'a' && dernier <= 'z' ? dernier - 32 : dernier))
            rang = i;
    const int minuscules = !(dernier >= 'A' && dernier <= 'Z');

    // le nom, et la ligne où il s'écrit
    for (int i = 0; i < PLACES; i++)
    {
        const int x = PT(9 + i * 10), ici = i == place - 1;
        if (debut + i < len)
            lettre(V, x, LIGNE, s[debut + i], ici ? GRIS(15) : GRIS(10));
        if (ici)
            ligne(V, x - PT(4), PT(55), x + PT(4), PT(55), GRIS(15));
        else
            grain(V, x, PT(55), GRIS(5));
    }
    souffler();
    encrier(V);

    // la plume : elle penche à droite, puis à gauche quand l'encrier la gêne
    const int bat = sinus((int)(M->position * 32u)), pe = (PT(1.5) * bat) >> 14;
    const int haut = PT(1) + ((PT(1) * (16384 - absolu(bat))) >> 14);
    const pose_plume_t R = { PT(9 + (place - 1) * 10), LIGNE - PT(2) - haut, place > 7 ? -1 : 1 };
    plume(V, &R, pe);

    // en bas : la place, le signe entre ses voisins, la casse, ce qu'on nomme
    char *q = nombre(t, len > PLACES ? len : place, false);
    q += strlen(q);
    *q++ = '/';
    nombre(q, len > PLACES ? 23 : PLACES, false);
    texte_au_centre(V, 0, PT(16), PT(59), t, GRIS(15));
    for (int k = -2; k <= 2; k++)
    {
        const char c = SIGNES[(rang + k + 37) % 37];
        const char u[2] = { c == ' ' ? '-' : c, 0 };
        texte_au_centre(V, 0, PT(48 + k * 7), PT(59), u, k ? GRIS(5) : GRIS(15));
    }
    texte(V, 0, PT(70), PT(59), "AB", minuscules ? GRIS(5) : GRIS(15));
    petit_ab(V, PT(83), PT(59), minuscules ? GRIS(15) : GRIS(5));
    texte_au_centre(V, 0, PT(112), PT(59), QUOI[borne(E->v[3], 0, 3)], GRIS(15));

    if (E->cachette)
    {
        const vue_t F = vue_fenetre(V, 0, 0, 127, 8);
        mini_pieuvre(&F, PT(113), PT(8) + (255 - E->cachette) * PT(9) / 255 + (bat > 9830 ? PT(1) : 0),
                     &(mini_t){ .pose = GUETTE, .r = PT(3.7), .du = place > 11 ? 0 : PT(-0.35), .dv = PT(0.25), .transparente = true });
    }
}
