// RÉGLAGES, LECTURE : L'HORLOGE, une pendule à coucou (`maquette/dessins/coucou.js`). À l'heure de la DS (INT), son balancier bat ;
// à celle du Mac (EXT), il pend, et le temps lui arrive par le fil de gauche, une perle par croche quand il arrive vraiment. Ce qu'elle
// envoie part à droite, vers la prise MIDI. L'oiseau sort au premier temps.
// v : CLOCK (0 INT, 1 EXT), SEND (0, 1), OFFSET (le jeu n'en a pas : 0), OUT (0, 1 : il suit SEND) ; dits : leurs textes ;
// plus : un lecture_t.
//
// La version haute définition de la maquette, sans la cachette : la page n'en demande pas.
#include "lecture.h"

#define X PT(64)
#define FIL PT(24)

static const pt_t TOIT[3] = { { PT(42), PT(15) }, { PT(64), PT(1) }, { PT(86), PT(15) } };
static const pt_t AUVENTS[2][2] = { { { PT(45), PT(17) }, { PT(42), PT(15) } }, { { PT(83), PT(17) }, { PT(86), PT(15) } } };

#define TRAIT(n, ...) do { const pt_t Q_[] = { __VA_ARGS__ }; trait(V, Q_, (int)(sizeof Q_ / sizeof *Q_), (n)); } while (0)
#define Q(a, b) pt(PT(a), PT(b))

// L'oiseau : son ventre en (x, y), à l'échelle k (256 : entier). Il ouvre le bec quand il chante. Ses places, en dixièmes de point : les
// quatre courbes de son corps (leurs quatre points), puis son bec, ouvert (cinq points) ou fermé (trois).
static const int8_t CORPS[16][2] = { { -30, -40 }, { -30, -90 }, { 40, -90 }, { 40, -40 }, { 40, -40 }, { 50, -10 }, { 80, -10 }, { 120, -50 },
    { 120, -50 }, { 120, 20 }, { 80, 50 }, { 30, 50 }, { 30, 50 }, { -30, 50 }, { -40, 10 }, { -30, -20 } };
static const int8_t BEC[8][2] = { { -28, -52 }, { -76, -66 }, { -34, -40 }, { -76, -12 }, { -30, -24 }, { -29, -52 }, { -74, -30 }, { -30, -24 } };

static pt_t place_oiseau(int x, int y, int k, const int8_t q[2]) { return pt(x + PT(q[0]) / 10 * k / 256, y + PT(q[1]) / 10 * k / 256); }

static void oiseau(const vue_t *V, int x, int y, int k, int gris, bool chante)
{
    pt_t *P = brouillon;
    int n = 0;
    P[n++] = place_oiseau(x, y, k, (const int8_t[2]){ -30, -20 });
    P[n++] = place_oiseau(x, y, k, (const int8_t[2]){ -30, -30 });
    for (int c = 0; c < 4; c++)
        n += bezier(P + n, place_oiseau(x, y, k, CORPS[4 * c]), place_oiseau(x, y, k, CORPS[4 * c + 1]), place_oiseau(x, y, k, CORPS[4 * c + 2]),
                    place_oiseau(x, y, k, CORPS[4 * c + 3]), c == 1 ? 5 : 6);
    cacher(V, P, n);
    trait(V, P, n, gris);
    grain(V, x, y - PT(4.5) * k / 256, gris);
    const int de = chante ? 0 : 5, nb = chante ? 5 : 3;
    for (int i = 0; i < nb; i++)
        P[i] = place_oiseau(x, y, k, BEC[de + i]);
    trait(V, P, nb, gris);
}

void dessin_coucou(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const lecture_t *L = E->plus;
    const int actif = E->actif;
    const bool ext = E->v[0] != 0, envoie = E->v[1] != 0, midi = E->v[3] != 0, libre = actif < 0, joue = L && L->joue;
    const int32_t p = joue ? (int32_t)M->position : PAS(17.4), age = p % PAS(16);
    #define PART_(i, a, b) (libre || actif == (i) ? GRIS(a) : GRIS(b))
    const int maison = libre ? GRIS(15) : GRIS(8);
    pt_t *P = brouillon;

    // le fil de gauche : l'heure qui arrive, une perle par croche
    if (ext)
    {
        TRAIT(PART_(0, 7, 4), Q(0, 24), Q(47, 24));
        if (L && L->recue)
            for (int k = -1; k < 4; k++)
            {
                const int x = k * PT(14) + (int)(p % PAS(2)) * PT(14) / PAS(2);
                if (x >= 0 && x < PT(45)) { const pt_t b = pt(x, FIL); trait_epais(V, &b, 1, PART_(0, 15, 6), PART(2.6)); }
            }
    }
    else
    {
        P[0] = Q(0, 24);
        const int n = 1 + bezier(P + 1, Q(14, 24), Q(20, 24), Q(22, 25), Q(23, 29), 0);
        trait(V, P, n, PART_(0, 4, 3));
    }
    // celui de droite, et la prise au bout
    const int bout = midi ? 103 : 96, gd = envoie ? PART_(1, 7, 4) : PART_(1, 4, 4);
    if (midi)
        TRAIT(gd, Q(81, 24), Q(104, 24));
    else
    {
        P[0] = Q(81, 24);
        const int n = 1 + bezier(P + 1, pt(PT(bout), FIL), Q(101, 24), Q(103, 25), Q(104, 29), 0);
        trait(V, P, n, gd);
    }
    if (envoie)
        for (int k = 0; k < 3; k++)
        {
            const int x = (83 * PAS(1) + (int)(p % PAS(2)) * 7 + k * PAS(14) + PAS(0.5)) / PAS(1);
            if (x < bout) { const pt_t b = pt(PT(x), FIL); trait_epais(V, &b, 1, PART_(1, 15, 6), PART(2.6)); }
        }
    rond(V, PT(112), FIL, PT(8), midi ? PART_(3, 14, 7) : PART_(3, 5, 4));
    if (midi)
        for (int a = -2; a <= 2; a++)
        {
            const pt_t c = sur(PT(112), FIL + PT(1), PT(4.6), a * TOUR(0.125));
            grain(V, c.x, c.y, PART_(3, 15, 6));
        }

    // le balancier
    const int b = ext ? 0 : (sinus((int)(p * 32)) * TOUR(0.075)) >> 14;
    const int bx = X + ((sinus(b) * PT(13)) >> 14), by = PT(28) + ((cosinus(b) * PT(13)) >> 14);
    TRAIT(PART_(0, 11, 6), pt(X + (bx - X) * 118 / 256, PT(34)), pt(X + (bx - X) * 220 / 256, PT(28) + (by - PT(28)) * 220 / 256));
    rond(V, bx, by, PT(2), PART_(0, 15, 6));

    // la maison : les murs, puis le toit qui déborde
    static const pt_t MURS[4] = { { PT(47), PT(11.8) }, { PT(47), PT(34) }, { PT(81), PT(34) }, { PT(81), PT(11.8) } };
    cacher(V, MURS, 4);
    trait(V, MURS, 4, maison);
    trait(V, TOIT, 3, maison);
    for (int i = 0; i < 2; i++)
        trait(V, AUVENTS[i], 2, maison);
    souffler();

    // le cadran, son repère à midi, l'aiguille (le jeu n'a pas d'avance : à midi)
    rond(V, X, PT(26), PT(6), PART_(2, 9, 5));
    TRAIT(PART_(2, 15, 6), Q(64, 26), pt(X, PT(26) - PT(4.4)));
    grain(V, X, PT(26), PART_(2, 15, 6));
    for (int u = -1; u <= 1; u += 2)
        grain(V, X + u * PT(8), PT(26), PART_(2, 9, 5));

    // la porte ; au premier temps elle s'ouvre, l'oiseau sort et chante deux fois
    const int dehors = lisse((int)(age * 5 / 4)) * (256 - lisse((int)(age - PAS(5)))) >> 8;
    if (dehors < PART(0.3))
    {
        int n = 0;
        P[n++] = Q(60, 16);
        P[n++] = Q(60, 11);
        n += arc(P + n, X, PT(11), PT(4), PT(4), TOUR(0.75), TOUR(1.25), 0);
        P[n++] = Q(68, 16);
        P[n++] = Q(60, 16);
        trait(V, P, n, maison * (dehors ? PART(0.6) : PART(0.8)) >> 8);
    }
    if (!dehors)
        TRAIT(maison * PART(0.4) >> 8, Q(64, 8), Q(64, 15));
    else
    {
        const int k = mel(PART(0.35), PART(0.85), dehors);
        oiseau(V, X + PT(1) - PT(4) * dehors / 256, PT(12) + PT(1) * dehors / 256, k, PART_(2, 15, 8), age % PAS(2) < PAS(1) && age < PAS(4));
    }

    static const char *const NOMS[4] = { "CLOCK", "SEND", "OFFSET", "OUT" };
    static const uint8_t PLACE[4] = { 16, 46, 82, 112 }, HAUT_[4] = { 40, 46, 46, 40 };
    char t[8];
    for (int i = 0; i < 4; i++)
    {
        texte_au_centre(V, 0, PT(PLACE[i]), PT(HAUT_[i]), NOMS[i], gris_mot(actif, i));
        texte_au_centre(V, i == 1 || i == 2 ? 2 : 3, PT(PLACE[i]), PT(HAUT_[i] + 6), dit(E, i, t), gris_nombre(actif, i));
    }
    #undef PART_
}
