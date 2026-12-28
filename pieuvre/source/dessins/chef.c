// RÉGLAGES, PISTES : la pieuvre chef d'orchestre, vue de dos (`maquette/dessins/vue-chef.js`). Un pupitre par piste, un musicien
// derrière chacun : il se lève et sa page s'éclaire quand sa piste joue ; coupée, il dort. La baguette bat une vraie mesure à quatre
// temps et laisse sa trace ; le chef hoche la tête sur la caisse, le charley fait briller le bout de la baguette.
// Tout est dans `plus` (lecture_t : les pistes coupées) ; la musique donne leurs niveaux et les coups des fûts.
//
// La version haute définition de la maquette. Deux écarts, pour ce que la DS peut dire et payer : en lecture, un pupitre a toujours
// cinq notes aux mêmes places, leur éclat le niveau de la piste (non chacune son pas), et la trace a 24 morceaux. À l'arrêt,
// l'orchestre est à l'instant que montre la maquette (secondes(10,2)), ses notes à elle.
#include "lecture.h"
#include "poulpe.h"
#include "../trait/tampon.h"

#define NB 5
#define R PT(4.6)
#define W PT(6.21)                              // la demi-largeur d'un pupitre : 1,35 R

#define Q(a, b) pt(PT(a), PT(b))

// La place des pupitres : en demi-cercle
static const int16_t PX_[NB] = { PT(12.8), PT(38.4), PT(64), PT(89.6), PT(115.2) };
static const int16_t PY_[NB] = { PT(27.52), PT(21.88), PT(20), PT(21.88), PT(27.52) };

// Le musicien, en tampon : debout, qui regarde sa page (quoi : 1) ou qui dort
static void un_musicien(const vue_t *V, int x, int y, int gris, int quoi)
{
    mini_pieuvre(V, x, y, &(mini_t){ .pose = DEBOUT, .r = R, .pale = GRIS(15) - gris, .humeur = quoi ? OUVERTS : CLOS, .dv = quoi ? PT(-0.4) : 0 });
}

// Son pupitre : le plateau, le pied, le trépied ; s'il joue (quoi : 1), la portée
static void un_pupitre(const vue_t *V, int x, int y, int gris, int quoi)
{
    pt_t P[5];
    P[0] = pt(x - W - PT(1), y); P[1] = pt(x + W + PT(1), y); P[2] = pt(x + W - PT(1), y + PT(6)); P[3] = pt(x - W + PT(1), y + PT(6));
    cacher(V, P, 4);
    P[2] = pt(x + W, y + PT(6)); P[3] = pt(x - W, y + PT(6)); P[4] = P[0];
    trait(V, P, 5, gris);
    P[0] = pt(x, y + PT(7)); P[1] = pt(x, y + PT(9));
    trait(V, P, 2, gris * 154 >> 8);
    for (int c = -1; c <= 1; c += 2)
    {
        P[0] = pt(x, y + PT(8)); P[1] = pt(x + c * PT(2), y + PT(10));
        trait_epais(V, P, 2, gris * 154 >> 8, PART(0.8));
    }
    static const int16_t PORTEE[3] = { PT(1.9), PT(3.3), PT(4.7) };
    for (int i = 0; quoi && i < 3; i++)
    {
        P[0] = pt(x - W + PT(1.4), y + PORTEE[i]); P[1] = pt(x + W - PT(1.4), y + PORTEE[i]);
        trait_epais(V, P, 2, gris * 140 >> 8, PART(0.65));
    }
}

// Le bout de la baguette à la place q (1/256 de pas), à l'ampleur `amp` (256 : entière) : en bas, à gauche, à droite, en haut ; il
// arrive vite, et rebondit
static pt_t battue(int32_t q, int amp)
{
    static const int8_t TEMPS[4][2] = { { 0, 10 }, { -13, 3 }, { 14, 3 }, { 1, -13 } };
    static const int16_t CREUX[4] = { PT(-3.5), PT(5), 0, 0 }, LARGE[4] = { 0, 0, PT(5), PT(-3) };
    q += PAS(64);                                                               // jamais négatif (la mesure : 16 pas)
    const int b = (int)(q / PAS(4)) & 3, u = (int)(q % PAS(4));
    const int quart = (int)racine(racine((uint32_t)u << 10) << 10), k = lisse((u * quart >> 10) >> 2);
    const int s = sinus(k * 128), rebond = sinus(mini(u * 10 / 3, 1024) * 32);
    const int x = mel(PT(TEMPS[b][0]), PT(TEMPS[(b + 1) & 3][0]), k) + ((LARGE[b] * s) >> 14);
    const int y = mel(PT(TEMPS[b][1]), PT(TEMPS[(b + 1) & 3][1]), k) + ((CREUX[b] * s) >> 14);
    return pt(PT(100) + x * amp / 256, PT(45) + y * amp / 256 - ((PT(2.5) * rebond >> 14) * amp >> 8));
}

// Une étoile à quatre branches fines, son cœur
static void etoile(const vue_t *V, int x, int y, int r, int gris)
{
    pt_t *P = brouillon;
    int n = 0;
    for (int k = 0; k < 4; k++)
    {
        const int a = k * 16384, b = a + 16384, sa = sinus(a), ca = cosinus(a), sb = sinus(b), cb = cosinus(b);
        for (int j = 0; j < 8; j++)
        {   // entre deux pointes, une courbe qui rentre vers le cœur : les poids, sur 1024
            const int u = j * 128, v = 1024 - u, c = 92 * (2 * u * v >> 10) >> 10, pa = v * v >> 10, pb = u * u >> 10;
            const int X = (pa * sa + pb * sb + c * (sa + sb)) >> 10, Y = (pa * ca + pb * cb + c * (ca + cb)) >> 10;
            P[n++] = pt(x + (int)((int64_t)r * X >> 14), y - (int)((int64_t)r * Y >> 14));
        }
    }
    P[n++] = P[0];
    trait_epais(V, P, n, gris, PART(0.6));
    grain_gros(V, x, y, gris, maxi(PT(0.35), r * 33 >> 8) * 256 / PT(0.52));
}

void dessin_chef(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const lecture_t *L = E->plus;
    const bool joue = L && L->joue, kit = !(L && (L->muets >> 4 & 1));
    const int32_t p = joue ? (int32_t)(M->position % PAS(32)) : PAS(10.2);
    pt_t *P = brouillon;

    // l'orchestre : les musiciens, puis leurs pupitres
    static const uint8_t REPOS_E[NB] = { 233, 95, 233, 61, 95 };                // à l'arrêt, les âges de la maquette
    static const int16_t REPOS_L[NB] = { PT(1.6), PT(1.09), PT(1.6), PT(0.6), PT(1.09) };
    static const uint8_t REPOS_NB[NB] = { 3, 5, 5, 4, 4 };                      // et ses notes, une par une
    static const uint8_t REPOS_N[NB][5] = { { GRIS(5.06), GRIS(6.22), GRIS(14.05) },
        { GRIS(5.06), GRIS(5.27), GRIS(6.22), GRIS(8.33), GRIS(5.01) }, { GRIS(5.06), GRIS(5.17), GRIS(5.45), GRIS(6.22), GRIS(8.33) },
        { GRIS(5.06), GRIS(5.45), GRIS(7.02), GRIS(5.01) }, { GRIS(5.06), GRIS(5.45), GRIS(8.33), GRIS(5.01) } };
    for (int i = 0; i < NB; i++)
    {
        const int x = PX_[i], y = PY_[i];
        const bool la = !(L && (L->muets >> i & 1));
        const int e = !la ? 0 : joue ? M->niveau[i] * 257 >> 8 : REPOS_E[i];
        const int leve = !la ? -(R * 230 >> 8) : joue ? PT(3.2) * e >> 8 : REPOS_L[i];
        const int g = la ? mel(GRIS(7), GRIS(14), e) : GRIS(4);
        const vue_t F = vue_fenetre(V, 0, 0, 127, (y - PT(1)) / PT(1));
        tampon(&F, un_musicien, la, x, y + (R * 205 >> 8) - leve, g, (boite_t){ PT(-7), PT(-16.8), PT(7), PT(-1.2) });
        tampon(V, un_pupitre, la, x, y, g, (boite_t){ PT(-8.2), PT(-1), PT(8.2), PT(11) });
        const int nb = joue ? 5 : REPOS_NB[i];
        for (int k = 0; la && k < nb; k++)
        {
            const int a = x - PT(3.81) + (2 * k + 1) * PT(3.81) / nb, part = (97 * k + 69 * i) % 256, b = y + PT(2.2) + PT(2.4) * part / 256;
            const int q = joue ? mel(GRIS(5), GRIS(15), e) : REPOS_N[i][k];
            grain_gros(V, a, b, q, 305);
            grain_gros(V, a + PT(0.55), b - PT(0.9), q, 166);                   // la hampe, en deux grains : un trait coûte trois fois plus
            grain_gros(V, a + PT(0.55), b - PT(1.9), q, 166);
        }
        if (i & 1)
            souffler();
    }
    souffler();

    // les coups : le charley, la caisse, la grosse caisse (à l'arrêt, ceux de la maquette)
    const int32_t a_kick = !kit ? JAMAIS : joue ? M->coup[0].age : PAS(2.2), a_clair = !kit ? JAMAIS : joue ? M->coup[1].age : PAS(6.2);
    const int32_t a_char = !kit ? JAMAIS : joue ? M->coup[2].age : PAS(0.2);
    const int f_kick = joue ? M->coup[0].force : 127, f_clair = joue ? M->coup[1].force : 127;
    // le chef, de dos : il plie sous la grosse caisse, hoche sur la claire
    const int plie = f_kick * decroit((int)(a_kick * 230 >> 8)) / 127 * 11 >> 8;
    const int hoche = f_clair * decroit((int)(a_clair * 154 >> 8)) / 127 * sinus((int)(a_clair * 82)) >> 8;   // ×64
    const int rot = (sinus((int)(p * 16)) * TOUR(0.012) >> 14) + (hoche * 393 >> 14);
    const poulpe_t C = { .x = PT(60), .y = PT(58) + PT(15) * plie / 256, .r = PT(12.3), .rot = rot, .ex = 256 + plie, .ey = 256 - plie };

    // la baguette et sa trace
    const int amp = kit ? 177 : 106;
    const pt_t ici = battue(p, amp);
    static const uint8_t TRACE[17] = { GRIS(11), GRIS(9.8), GRIS(8.92), GRIS(8.12), GRIS(7.37), GRIS(6.66), GRIS(5.98), GRIS(5.33), GRIS(4.68),
        GRIS(4.06), GRIS(3.45), GRIS(2.85), GRIS(2.26), GRIS(1.68), GRIS(1.11), GRIS(0.55), 0 };
    for (int i = 0; i <= 16; i++)
        P[i] = battue(p - PAS(6.2) * i / 16, amp);
    trait_gris(V, P, 17, TRACE);
    for (int b = 0; b < 4; b++)
    {
        const pt_t t = battue(PAS(4) * b, amp);
        const int a = (int)((p - PAS(4) * b + PAS(16)) % PAS(16)), e = decroit(a >> 1);
        grain_gros(V, t.x, t.y, mel(GRIS(4), GRIS(15), e), mel(197, 394, e));
        if (kit && a < PAS(3))
        {
            const int l = lisse(a / 3);
            const int n = arc(P, t.x, t.y, PT(1.5) + PT(5) * l / 256, PT(1.5) + PT(5) * l / 256, 0, TOUR(1), 0);
            trait(V, P, n, GRIS(15) * (PAS(3) - a) / PAS(3));
        }
    }
    const pt_t main = pt(mel(PT(87), ici.x - PT(8), 154), mel(PT(55), ici.y + PT(9), 154));
    {
        const int dx = ici.x - main.x, dy = ici.y - main.y, l = maxi(1, longueur(dx, dy));
        #define B_(s, c) pt(main.x + (dx * (s) - dy * (c)) / l, main.y + (dy * (s) + dx * (c)) / l)
        P[0] = B_(0, 0); P[1] = ici;
        trait_epais(V, P, 2, GRIS(15), PART(0.8));
        int n = bezier(P, B_(PT(-2.2), 0), B_(PT(-1.8), PT(1.4)), B_(PT(1.2), PT(1)), B_(PT(2.2), 0), 8);
        n += bezier(P + n, B_(PT(2.2), 0), B_(PT(1.2), PT(-1)), B_(PT(-1.8), PT(-1.4)), B_(PT(-2.2), 0), 8);
        cacher(V, P, n);
        trait_epais(V, P, n, GRIS(15), PART(0.9));
        #undef B_
    }
    if (a_char < PAS(4))
        etoile(V, ici.x, ici.y, PT(1) + PT(4.5) * decroit((int)(a_char * 205 >> 8)) / 256, GRIS(15) * decroit((int)(a_char * 115 >> 8)) / 256);
    souffler();

    // ses bras : le droit tient la baguette, le gauche dit combien
    #define X_(u) (C.x + PT(u) * 286 / 256)
    const int monte = PT(46.8) - ((PT(0.6) * f_kick / 127 * decroit((int)(a_kick * 154 >> 8))) >> 8);
    const pt_t ga = pt(PT(24.2), monte);
    const pt_t droite[5] = { { X_(3), C.y }, { X_(6.5), C.y + PT(4) }, { X_(13), C.y + PT(1) },
                             { (int16_t)mel(X_(15), main.x, 141), (int16_t)mel(C.y + PT(1), main.y + PT(5), 154) }, main };
    const pt_t gauche[6] = { { X_(-3), C.y }, { X_(-6.5), C.y + PT(4) }, { X_(-14), C.y + PT(1) },
                             { ga.x + PT(3), (int16_t)mel(C.y, ga.y, 115) }, ga, { ga.x - PT(4), ga.y - PT(1.5) } };
    pt_t *g = brouillon + 150, *d = brouillon + 200;
    const int ng = lisser(g, gauche, 6, 4), nd = lisser(d, droite, 5, 4);
    const int n = corps(P, &C, g, ng, d, nd);
    cacher(V, P + ng, n - ng - nd);                                           // sa tête
    trait(V, P, n, GRIS(15));
    }
