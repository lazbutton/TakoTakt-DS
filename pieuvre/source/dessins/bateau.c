// SON, LFO : un bateau en papier sur les vagues (`maquette/dessins-ds/bateau.js`). Elles ont la forme du LFO, sa vitesse et sa hauteur ;
// le bateau monte, descend et s'incline avec elles. Sur un créneau, il saute. En grand : ce qu'il emmène. L'autre LFO, s'il mène
// quelque chose, passe derrière en pointillé. v : rien (tout est dans `plus`, un bateau_t) ; dits : SHAPE, RATE, DEPTH.
//
// Les huit formes sont celles de `lfo_suivant` (le triangle part d'en haut, la scie descend) ; le bateau est à la vraie place du LFO, ce
// qui est devant lui est ce qui vient, ses valeurs au hasard comprises. La maquette n'a que neuf vitesses ; ici, la longueur des vagues
// suit la vitesse entre elles aussi. Porté sans la cachette : la page Son ne la demande jamais.
#include "env.h"

#define MER PT(33)
#define BATEAU PT(30)
#define TOUR_ENTIER 65536

int rang_lfo(uint32_t tours)
{
    tours = tours ? tours : 1;
    const int n = 31 - __builtin_clz(tours), m = (int)(tours << (31 - n) >> 23 & 255);
    return borne((7 - 16 + n) * 256 + m + ((89 * m * (256 - m)) >> 16), 0, 8 * 256);       // 7 + log2 des tours par pas
}

uint32_t tours_lfo(int rang)
{
    const int f = rang & 255, m = 256 + f - ((88 * f * (256 - f)) >> 16);
    return (uint32_t)m << (rang >> 8) << 1;                                               // au rang 7, un tour par pas
}

static int longueur_onde(int rang)
{
    static const uint8_t LONG[10] = { 120, 106, 94, 82, 70, 58, 48, 40, 34, 34 };
    return mel(PT(LONG[rang >> 8]), PT(LONG[(rang >> 8) + 1]), rang & 255);
}

// La hauteur des vagues, d'après la dose : jusqu'à 70, celle de la maquette, qui compte de 0 à 100 ; à 127, tout
static int hauteur(const onde_lfo_t *O)
{
    const int d = O->dose <= 70 ? O->dose : 70 + (O->dose - 70) * 30 / 57;
    return PT(11) * d / 100 * O->fondu >> 8;
}

// L'onde au tour `k` (celui de la phase : 0) et à la place `q` de ce tour, de 0 à 65536 compris. 16384 pour 1
static int onde(const onde_lfo_t *O, int k, int q)
{
    const int j = borne(k + 1, 0, TIRAGES - 2);
    switch (O->forme)
    {
        case ONDE_TRI: return q < 32768 ? 16384 - q : q - 49152;
        case ONDE_CARRE: return q < 32768 ? 16384 : -16384;
        case ONDE_SCIE: return 16384 - q / 2;
        case ONDE_RAMPE: return q / 2 - 16384;
        case ONDE_HASARD: return O->tirages[j];
        case ONDE_DERIVE: return mel(O->tirages[j], O->tirages[j + 1], lisse(q >> 8));
        case ONDE_POMPE:
        {
            const int r = (TOUR_ENTIER - q) >> 4;           // ce qui reste du tour : au cube
            return 16384 - ((((r * r) >> 12) * r) >> 9);
        }
        default: return sinus(q);
    }
}

typedef struct { const onde_lfo_t *O; int h, l; } mer_t;

static int eau(const mer_t *W, int x)
{
    const int p = (W->O->phase & 65535) + (x - BATEAU) * (TOUR_ENTIER / 64) / W->l * 64;
    return MER - ((W->h * onde(W->O, p >> 16, p & 65535)) >> 14);
}

// La surface, d'un bord à l'autre : les seuls points qu'il faut à sa forme. Une vague au plus : 24 morceaux, et il n'en tient pas cinq
typedef struct { pt_t *P, avant; int n; bool un; } bord_t;
static bool suivre(bord_t *S, pt_t p)                           // faux : l'autre bord est atteint
{
    const pt_t a = S->avant;
    const bool un = S->un;
    S->avant = p;
    S->un = true;
    if (p.x < 0)
        return true;
    if (un && a.x < 0)
        S->P[S->n++] = pt(0, a.y + (p.y - a.y) * -a.x / (p.x - a.x));
    if (p.x <= PT(127))
    {
        S->P[S->n++] = p;
        return true;
    }
    if (un && a.x < PT(127))
        S->P[S->n++] = pt(PT(127), a.y + (p.y - a.y) * (PT(127) - a.x) / (p.x - a.x));
    return false;
}

static int vague(pt_t *P, const mer_t *W)
{
    const int phase = W->O->phase & 65535, forme = W->O->forme, h = W->h / 64 + 1;
    const int n = forme == ONDE_TRI || forme == ONDE_CARRE ? 2 : forme == ONDE_SINUS ? borne((int)racine((uint32_t)h * 50), 8, 24)
                  : forme == ONDE_DERIVE || forme == ONDE_POMPE ? borne((int)racine((uint32_t)h * 15), 6, 13) : 1;
    bord_t S = { .P = P };
    for (int k = -2; k < 6; k++)
        for (int i = 0; i <= n; i++)
        {
            const int q = i * TOUR_ENTIER / n, x = BATEAU + (((k * TOUR_ENTIER + q - phase) >> 6) * W->l >> 10);
            // un créneau tombe au milieu de son tour : deux points l'un sous l'autre
            for (int bout = forme == ONDE_CARRE && i == 1 ? 1 : 0; bout >= 0; bout--)
                if (!suivre(&S, pt(x, MER - ((W->h * onde(W->O, k, bout ? 0 : q)) >> 14))))
                    return S.n;
        }
    return S.n;
}

// Un point du bateau, penché : (u, w) dans son repère
typedef struct { int y, c, s; } pose_bateau_t;
static pt_t du_bateau(const pose_bateau_t *B, int u, int w)
{
    return pt(BATEAU + ((u * B->c - w * B->s) >> 14), B->y + ((u * B->s + w * B->c) >> 14));
}

void dessin_bateau(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const bateau_t *Q = E->plus;
    const int actif = E->actif;
    const bool libre = actif < 0;
    const uint32_t position = Q->arret ? PAS(1.1) : M->position;
    const mer_t W = { &Q->ici, hauteur(&Q->ici), longueur_onde(Q->ici.rang) };
    pt_t *P = brouillon;

    if (!Q->deux)
    {   // une ligne d'eau plus profonde, qui bouge moins
        int n = 0;
        for (int i = 0; i <= 21; i++)
        {
            const int x = PT(126) * i / 21;
            P[n++] = pt(x, MER + PT(11) - ((W.h * sinus((Q->ici.phase & 65535) + (x - BATEAU) * 1024 / W.l * 64)) >> 16));
        }
        trait_tirets(V, P, n, libre ? GRIS(5) : GRIS(3), (tirets_t){ PT(9), PT(6), (int16_t)(position / 2 % PT(15)) });
    }
    else
    {   // l'autre LFO
        const mer_t A = { &Q->autre, hauteur(&Q->autre), longueur_onde(Q->autre.rang) };
        trait_tirets(V, P, vague(P, &A), GRIS(5), (tirets_t){ PT(1), PT(2), 0 });
    }
    trait(V, P, vague(P, &W), actif >= 0 && actif != 3 ? GRIS(15) : libre ? GRIS(14) : GRIS(7));

    souffler();
    // le bateau : la coque et la voile, un pli, posé sur la vague et penché avec elle ; sur un saut, il tangue
    pose_bateau_t B;
    int pente;                                                              // en 1/1024
    if (Q->ici.forme == ONDE_CARRE || Q->ici.forme == ONDE_HASARD)
    {
        B.y = eau(&W, BATEAU);
        pente = 123 * sinus((int)(position * 65u)) >> 14;
    }
    else
    {
        B.y = (eau(&W, BATEAU - PT(4)) + eau(&W, BATEAU) + eau(&W, BATEAU + PT(4))) / 3;
        pente = borne((eau(&W, BATEAU + PT(6)) - eau(&W, BATEAU - PT(6))) * 1024 / PT(12), -614, 614);
    }
    B.y -= PT(1);
    B.c = 16384 * 1024 / longueur(1024, pente);
    B.s = B.c * pente / 1024;
    const pt_t coque[5] = { du_bateau(&B, PT(-11), PT(-5)), du_bateau(&B, PT(11), PT(-5)), du_bateau(&B, PT(7), PT(1.5)), du_bateau(&B, PT(-7), PT(1.5)), du_bateau(&B, PT(-11), PT(-5)) };
    const pt_t voile[3] = { du_bateau(&B, PT(-5), PT(-5)), du_bateau(&B, 0, PT(-14)), du_bateau(&B, PT(5), PT(-5)) };
    const int clair = libre || actif == 3 ? GRIS(15) : GRIS(7);
    cacher(V, coque, 5);
    cacher(V, voile, 3);
    trait(V, coque, 5, clair);
    trait(V, voile, 3, clair);
    trait(V, (pt_t[2]){ voile[1], du_bateau(&B, 0, PT(-5)) }, 2, libre ? GRIS(6) : GRIS(4));

    // les mots : sous l'eau les trois premiers, dans le ciel ce qu'il emmène
    static const char *const NOMS[3] = { "SHAPE", "RATE", "DEPTH" };
    char t[8];
    texte_a_droite(V, 0, PT(126), PT(1), Q->numero == 2 ? "LFO 2 TO" : "LFO 1 TO", gris_mot(actif, 3));
    texte_a_droite(V, 3, PT(126), PT(8), Q->vers, gris_nombre(actif, 3));
    for (int i = 0; i < 3; i++)
    {
        texte_au_centre(V, 0, PT(16 + i * 32), PT(50), NOMS[i], gris_mot(actif, i));
        texte_au_centre(V, 0, PT(16 + i * 32), PT(58), dit(E, i, t), gris_nombre(actif, i));
    }
}
