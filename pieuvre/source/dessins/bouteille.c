// PENDANT QU'ON ENVOIE LE MORCEAU : une bouteille à la mer, un message dedans (`maquette/dessins/bouteille.js`). Elle part du bord, tout
// près, et s'éloigne avec ce qui est fait ; à 100 elle passe l'horizon, et il n'y reste qu'un éclat.
// Porté et non cuit : il dépend de deux choses, le temps et ce qui est fait. v[0] : de 0 à 100 ; `nom` : le morceau. Il vit d'`horloge`.
// v[1] : c'est le Mac qui envoie (S652, pas dans la maquette) : la même bouteille, qui vient de l'horizon jusqu'à nous, sans sillage.
#include "dessins.h"

#define MER PT(9)
#define BOUCLE PAS(64)
static int fois(int v, int k) { return (v * k + 128) >> 8; }
// x puissance n / 4 d'une part : par des racines
static int racine_p(int k) { return (int)racine((uint32_t)k << 8); }

// Sa route, du bord jusqu'à l'horizon ; f : une part. La hauteur va comme (1 - f) puissance 1,3.
static pt_t route(int f)
{
    static uint16_t LOIN[17] = { 0, 1783, 4390, 7437, 10809, 14447, 18311, 22374, 26616, 31020, 35574, 40265, 45087, 50030, 55089, 60258, 65535 };
    const int g = 256 - f, i = mini(g >> 4, 15), h = LOIN[i] + (LOIN[i + 1] - LOIN[i]) * (g - i * 16) / 16;
    return pt(mel(PT(23), PT(40), f), PT(56) - (((PT(56) - MER) * (65535 - h)) >> 16));
}

// Un repère penché, à sa taille : (x, y), là où l'eau la coupe.
typedef struct { int x, y, c, s; } penche_t;
static pt_t la(const penche_t *R, int u, int v) { return pt(R->x + ((u * R->c - v * R->s + 8192) >> 14), R->y + ((u * R->s + v * R->c + 8192) >> 14)); }
static void suivre(const vue_t *V, const penche_t *R, pt_t *P, int n, int gris) { for (int i = 0; i < n; i++) P[i] = la(R, P[i].x, P[i].y); trait(V, P, n, gris); }

static void bouteille(const vue_t *V, int x, int y, int k, int a, int flot)
{
    static pt_t P[40]; const penche_t R = { x, y, (cosinus(a) * k) >> 8, (sinus(a) * k) >> 8 }; int n = 0;
    #define Q(u, v) pt(PT(u), PT(v))
    P[n++] = Q(6.6, 6); n += bezier(P + n, Q(6.6, -9), Q(6.6, -14), Q(2.6, -13), Q(2.6, -17), k > PART(0.8) ? 6 : 4); P[n++] = Q(2.6, -22);
    for (int i = 0; i < n; i++) P[2 * n - 1 - i] = pt(-P[i].x, P[i].y);
    n *= 2; for (int i = 0; i < n; i++) P[i] = la(&R, P[i].x, P[i].y);
    cacher(V, P, n); trait(V, P, n, GRIS(15));
    #define DROITE_(u0, v0, u1, v1, n) do { P[0] = Q(u0, v0); P[1] = Q(u1, v1); suivre(V, &R, P, 2, n); } while (0)
    if (k > PART(0.5)) { DROITE_(-4, -22, 4, -22, GRIS(15)); P[0] = Q(-2, -22); P[1] = Q(-2, -26); P[2] = Q(2, -26); P[3] = Q(2, -22); suivre(V, &R, P, 4, GRIS(10)); }
    else DROITE_(0, -21, 0, -25, GRIS(9));
    if (k > PART(0.4))
    {   // le message : une feuille roulée, son bord qui dépasse, un ruban
        const int f = GRIS(9) * borne((k - PART(0.4)) * 5, 0, 256) >> 8;
        DROITE_(-2.8, -11, -2.8, -3, f); DROITE_(2.6, -11, 2.6, -3, f); suivre(V, &R, P, arc(P, PT(-0.1), PT(-11), PT(2.7), PT(0.9), 0, TOUR(1), 0), f); suivre(V, &R, P, arc(P, PT(-0.1), PT(-3), PT(2.7), PT(0.9), TOUR(0.25), TOUR(0.75), 0), f);
        suivre(V, &R, P, arc(P, PT(0.3), PT(-11), PT(1.2), PT(0.4), 0, TOUR(1), 0), f * 179 >> 8);
        suivre(V, &R, P, arc(P, PT(-0.1), PT(-7.4), PT(2.7), PT(0.9), TOUR(0.25), TOUR(0.75), 0), f); suivre(V, &R, P, arc(P, PT(-0.1), PT(-6.2), PT(2.7), PT(0.9), TOUR(0.25), TOUR(0.75), 0), f);
    }
    // l'eau passe devant elle, et fait deux rides
    const int l = PT(13) * k >> 8, ondes = k > PART(0.6) ? 16 : 10; n = 0;
    for (int i = 0; i <= ondes; i++) P[n++] = pt(x - l + 2 * l * i / ondes, y + ((sinus(i * 131072 / ondes + flot) * (PT(0.8) * k >> 8)) >> 14));
    P[n] = pt(x + l, y + (PT(12) * k >> 8)); P[n + 1] = pt(x - l, P[n].y); cacher(V, P, n + 2); trait(V, P, n, GRIS(11));
    if (k > PART(0.4)) ligne(V, x - fois(l, PART(0.6)), y + 5 * k / 4, x + l / 2, y + 5 * k / 4, GRIS(6));
    #undef Q
    #undef DROITE_
}

// Des vagues, de plus en plus grandes vers nous ; elles s'éteignent avant les mots.
static void vagues(const vue_t *V, int p)
{
    static const struct { uint8_t y, l, e, fois; } R[6] = { { 4, 3, 17, 2 }, { 9, 5, 24, 2 }, { 16, 8, 31, 1 }, { 25, 11, 40, 1 }, { 36, 15, 52, 1 }, { 49, 20, 70, 1 } };
    static uint16_t H[6]; static bool pret; if (!pret) { pret = true; for (int r = 0; r < 6; r++) H[r] = (uint16_t)hasard(r, 3); }
    for (int r = 0; r < 6; r++)
    {
        const int e = PT(R[r].e), y = MER + PT(R[r].y), l = PT(R[r].l), h = PT(1.6) * r / 5, n = 2 + r / 2, g = GRIS(3) + GRIS(3) * r / 5, d = (int)(((int64_t)p * e * R[r].fois / BOUCLE) % e);
        for (int x = -e + ((H[r] * e) >> 16) + d; x < PT(55); x += e)
        {
            pt_t P[6]; uint8_t G[6]; if (x + l < 0) continue;
            for (int i = 0; i <= n; i++) { P[i] = pt(x + l * i / n, y - ((sinus(i * 32768 / n) * h) >> 14)); G[i] = (uint8_t)(g * borne((PT(55) - P[i].x) / 2, 0, 256) >> 8); }
            if (x + l < PT(47)) trait(V, P, n + 1, g); else trait_gris(V, P, n + 1, G);
        }
    }
}

void dessin_bouteille(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const int fait = borne(E->v[0], 0, 100), vient = E->v[1], f = ((vient ? 100 - fait : fait) * 256 + 50) / 100, p = (int)(M->horloge % (uint32_t)BOUCLE), demi = racine_p(f), loin = racine_p(f * demi >> 8), k = mel(PART(1.5), PART(0.16), loin); char t[48];      // f puissance 3/4
    const pt_t ici = route(f);
    ligne(V, 0, MER, PT(127), MER, GRIS(6)); vagues(V, p);
    // son sillage : là d'où elle vient
    for (int i = 0, u; !vient && (u = i * 1475 / 128) < f - fois(k, PART(0.12)) - PART(0.03); i++) { const pt_t q = route(u); grain(V, q.x, q.y, GRIS(11)); }
    if (fait < 100 || vient) bouteille(V, ici.x, ici.y + (((sinus(p * 32) * PT(1.2)) >> 14) * k >> 8), k, TOUR(0.03) + ((sinus(p * 16) * TOUR(0.025)) >> 14), p * 16);
    else
    {   // passée : un éclat, là où on l'a perdue de vue
        const pt_t O = route(256); const int n = PART(0.6) + ((cosinus(p * 64) * PART(0.4)) >> 14); grain(V, O.x, O.y, GRIS(15));
        static const int8_t B[4][3] = { { 1, 0, 8 }, { -1, 0, 8 }, { 0, -1, 7 }, { 0, 1, 7 } };
        for (int i = 0; i < 4; i++) { const int l = mel(PT(4), PT(B[i][2]), n), a = B[i][0], b = B[i][1]; ligne(V, O.x + a * PT(3), O.y + b * PT(3), O.x + a * l, O.y + b * l, GRIS(15)); grain(V, O.x + (i & 1 ? -PT(3) : PT(3)), O.y + (i & 2 ? PT(3) : -PT(3)), GRIS(9)); }
    }
    texte(V, 3, PT(62), PT(18), vient ? "IMPORT" : "EXPORT", GRIS(15)); if (E->nom) { bref(t, sizeof t, E->nom, 62); texte(V, 0, PT(63), PT(35), t, GRIS(8)); }
    texte(V, 4, PT(62), PT(45), nombre(t, fait, false), GRIS(15));
}
