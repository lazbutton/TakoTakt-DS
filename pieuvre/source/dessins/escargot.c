// COMPO, PAS : LA PISTE ENTIÈRE, un escargot (`maquette/dessins/escargot.js`). Sa coquille est le motif : seize pas par tour, un tour par
// page, du cœur vers le bord ; le dernier pas coule dans le corps, d'un seul trait. LENGTH l'enroule, SWING le fait boiter (le sol et la
// coquille avancent par paires), OCTAVE lui fait monter ou descendre la pente. v : LENGTH (1 à 64), -, SWING (50 à 75), OCTAVE (-3 à 3) ;
// dits[2], dits[3] : leurs textes ; plus : un motif_pas_t, tous les coups du motif.
//
// Porté à la seule vitesse de la DS, un seizième par pas (écrite comme dans la maquette).
#include "pas.h"
#include "poulpe.h"

#define CX PT(64)
#define SOL PT(56)
#define DOS PT(52)

typedef struct { int c, s, longs, cy; } corps_t;        // la pente, et sa coquille
static pt_t sur_pente(const corps_t *K, int x, int y) { x -= CX; y -= SOL; return pt(CX + ((x * K->c - y * K->s) >> 14), SOL + ((x * K->s + y * K->c) >> 14)); }
// Le pas p (en 1/256) sur la spirale, avant la pente : le dernier est toujours en bas.
static pt_t au(const corps_t *K, int p) { return sur(CX, K->cy, PT(2) + p / 16, 32768 + (PAS(K->longs) - p) * 16); }
static int bout(pt_t *P, const corps_t *K, int a, int b)
{   // un point par demi-pas : trente-deux par tour
    const int n = borne((b - a + PAS(0.5) - 1) / PAS(0.5), 1, 136); for (int i = 0; i <= n; i++) { const pt_t p = au(K, a + (b - a) * i / n); P[i] = sur_pente(K, p.x, p.y); } return n + 1;
}
static int courbe(pt_t *P, const corps_t *K, pt_t a, pt_t b, pt_t c, pt_t d) { const int n = bezier(P, a, b, c, d, 0); for (int i = 0; i < n; i++) P[i] = sur_pente(K, P[i].x, P[i].y); return n; }

void dessin_escargot(const vue_t *V, const etat_t *E, const musique_t *M)
{
    pt_t *P = brouillon; const motif_pas_t *Q = E->plus; const int longs = borne(E->v[0], 1, 64), octave = E->v[3], actif = E->actif; const bool libre = actif < 0;
    const int pente = octave * 782, R = PT(2) + longs * PT(0.25), decale = (E->v[2] - 50) * 256 / 50;           // 0,075 radian par octave
    const corps_t K = { cosinus(pente), -sinus(pente), longs, DOS - R }; const int32_t avance = Q->place < 0 ? PAS(40.4) : Q->place, ici = avance % PAS(longs);

    // la coquille, puis ce qui y joue
    trait(V, P, bout(P, &K, 0, PAS(longs)), libre || !actif ? GRIS(4) : GRIS(3.2));
    souffler(); const int g = libre || actif == 0 || actif == 2 ? 256 : PART(0.42);
    for (int i = 0; i < Q->nb; i++)
    {
        if (i % 32 == 31) souffler();
        const coup_pas_t *q = &Q->coups[i]; if (q->p >= longs) continue;
        const int a = PAS(q->p) + (q->p & 1 ? decale : 0); int32_t age = ici - a; if (age < 0) age += PAS(longs);
        const int joue = !pas_entendu(Q, E, M, q->c, age) ? 0 : age < PAS(q->l) ? 256 : decroit((int)(age - PAS(q->l)) * 9 / 10);
        trait(V, P, bout(P, &K, a, mini(PAS(longs), a + PAS(q->l) - PAS(0.5))), mel(GRIS(8) + GRIS(4) * q->f / 127, GRIS(15), joue) * g >> 8);
    }
    pt_t p = au(&K, (int)ici); p = sur_pente(&K, p.x, p.y); trait_epais(V, &p, 1, GRIS(15), PART(2.6));

    // le corps : la semelle, la queue qui rejoint la coquille, le cou qui coule dans la tête, et ses cornes
    #define Q_(x, y) pt(PT(x), PT(y))
    const int n = libre ? GRIS(13) : actif == 3 ? GRIS(14.95) : GRIS(6.5); const pt_t j = longs > 5 ? au(&K, PAS(longs) - PAS(1.7)) : pt(CX, DOS);
    P[0] = sur_pente(&K, PT(39), SOL); P[1] = sur_pente(&K, PT(86), SOL); trait(V, P, 2, n);
    trait(V, P, courbe(P, &K, pt(PT(39), SOL), pt(PT(48), SOL - PT(1)), pt(j.x - PT(8), longs > 5 ? j.y + PT(1.4) : DOS), j), n);
    int k = courbe(P, &K, pt(CX, DOS), pt(PT(77), DOS), pt(PT(82.6), DOS - PT(0.2)), Q_(84, 47)) - 1; k += courbe(P + k, &K, Q_(84, 47), Q_(85, 43), Q_(92, 43), Q_(92, 48)) - 1; k += courbe(P + k, &K, Q_(92, 48), Q_(92, 52), Q_(90, 56), Q_(86, 56)); trait(V, P, k, n);
    for (int c = 0; c < 2; c++) { P[0] = sur_pente(&K, c ? PT(91) : PT(86), PT(44)); P[1] = sur_pente(&K, c ? PT(89.7) : PT(84.7), c ? PT(39) : PT(38)); trait(V, P, 2, n); trait_epais(V, P + 1, 1, n, PART(2)); }
    #undef Q_

    // le sol : un grain par pas, qui file sous lui ; deux par deux quand ça swingue. Puis la vitesse, derrière la coquille
    for (int i = -9; i <= 9; i++)
    {
        const int u = ((PAS(i) + (i & 1 ? decale : 0)) - (int)(avance % PAS(2))) * 5 / 4; if (absolu(u) > PT(33)) continue;
        p = sur_pente(&K, CX + u, SOL + PT(3)); grain(V, p.x, p.y, libre || actif == 2 ? GRIS(9) : GRIS(4));
    }
    for (int i = 0; i < 3; i++)
    {
        static const uint8_t LONGS[3] = { 10, 8, 11 }; const int y = PT(38) - i * PT(4), x = ((mini(PT(40), CX - R - PT(9)) + PT(0.5)) & ~63) - (i & 1) * PT(3) + (sinus((int)(avance * 32) + i * TOUR(0.31831)) >> 8), fort = libre ? 256 : PART(0.42);
        trait_degrade(V, (pt_t[2]){ pt(x - PT(LONGS[i]), y), pt(x, y) }, 2, GRIS(1) * fort >> 8, GRIS(11) * fort >> 8);
    }

    static const char *const NOMS[4] = { "LENGTH", "SPEED", "SWING", "OCTAVE" }; char t[8];
    for (int i = 0; i < 4; i++)
    {
        const int x = PT(16) + i * PT(32); const bool bas = i % 3 == 0; const char *s = i == 1 ? "1/16" : E->dits[i] ? E->dits[i] : nombre(t, E->v[i], i == 3);
        texte_au_centre(V, 0, x, bas ? PT(42) : PT(1), NOMS[i], gris_mot(actif, i)); texte_au_centre(V, bas ? 3 : 2, x, bas ? PT(49) : PT(8), s, gris_nombre(actif, i));
    }

    // La pieuvre cachée : une passagère, assise sur sa queue, accrochée à sa coquille.
    if (!E->cachette) return;
    const int u = mini(PT(52), CX - R - PT(6.5)), cahot = absolu(sinus((int)(avance * 64))) >> 8;
    p = sur_pente(&K, u, SOL - PT(2) - maxi(0, u - PT(45)) / 5);
    const poulpe_t C = { .x = p.x, .y = p.y - PT(4.5) - cahot, .r = PT(3.6), .rot = -TOUR(0.074) - pente }; const pt_t m = sur_pente(&K, CX - R * 47 / 50, DOS - R * 3 / 4), main = pt(m.x - PT(0.5), maxi(m.y, C.y - PT(8)));
    pt_t *T = P, A[4 * COURBE_POINTS + 1], B[5 * COURBE_POINTS + 1]; vue_t F = vue_fenetre(V, 33, 0, 127, 63); cacher(&F, T, tete(T, &C));
    const pt_t a = place(&C, PT(-3), 0), b = place(&C, PT(3), 0);
    const int na = souple(A, (pt_t[4]){ pt(C.x - PT(7.5), C.y + PT(0.8) + cahot), pt(C.x - PT(3.6), C.y + PT(3)), pt(C.x - PT(1.7), C.y + PT(2.6)), a }, 4), nb = souple(B, (pt_t[5]){ b, pt(b.x + PT(0.7), b.y + PT(2.4)), pt(b.x + PT(2), b.y + PT(2.3)), pt(b.x + PT(3.4), b.y - PT(1.4)), main }, 5);
    int nt = na - 1; for (int i = 0; i < nt; i++) T[i] = A[i];
    nt += tete(T + nt, &C) - 1; for (int i = 0; i < nb; i++) T[nt++] = B[i];
    F = vue_fenetre(V, 30, 0, 127, 63); trait(&F, T, nt, GRIS(15)); regard(&F, &C, OUVERTS, PT(2), 0, GRIS(15));
}
