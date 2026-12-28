// SON, ENV : L'ENVELOPPE, des montagnes russes en bois (`maquette/dessins-ds/montagnes.js`). Chaque réglage tient sa part de la voie,
// juste sous lui : la montée, la descente, le plat, la dernière pente. À chaque note, trois wagons la parcourent, au vrai temps de
// l'enveloppe. v : rien (tout est dans `plus`, un montagnes_t) ; dits : les quatre valeurs de la rangée où est la croix.
//
// Les pentes sont celles du synthé et non celles de la maquette, des S : la montée est droite, le déclin et le relâchement tombent d'un
// millième de leur hauteur en leur durée (T_COEF), et la courbe passe par-dessus comme dans `env_lue`. Le wagon attend la tenue.
// Porté sans la cachette : la page Son ne la demande jamais.
#include "env.h"

#define SOL PT(61)
#define CIME PT(26)
#define COL PT(32)
#define PLEIN 4096              // un niveau de 1

// La chute d'une exponentielle qui perd un millième en un tour : à quels instants (1/256), et ce qu'il en reste
#define CHUTES 11
static const uint16_t QUAND[CHUTES] = { 0, 6, 13, 21, 31, 43, 58, 78, 106, 150, 256 };
static const uint16_t RESTE[CHUTES] = { 4096, 3483, 2883, 2323, 1772, 1281, 853, 496, 231, 67, 0 };

// Le niveau qu'on entend (`env_lue`)
static int lue(int e, int courbe) { return e + ((((e * (PLEIN - e)) >> 12) * courbe) >> 6); }

// La durée d'un réglage, en ms : de 1 à 10 000, dix fois plus tous les 32 crans environ (`duree_env`) ; et la part de sa colonne qu'il prend
static int duree(int p)
{
    const int l = p * 3402 / 127, f = l & 255, m = 256 + f - ((88 * f * (256 - f)) >> 16);         // 2^(l / 256)
    return maxi(1, (m << (l >> 8)) >> 8);
}
static int part(int p) { return decroit((127 - p) * 802 / 127); }                                    // (durée / 10 s) ^ 0,34
static int large(int p) { return PT((PT(4) + ((PT(26) * part(p)) >> 8) + PT(0.5)) / PT(1)); }       // de 5 à 30 points

// La voie, d'un bout à l'autre ; le morceau i va du point debut[i] au point debut[i + 1]
typedef struct { pt_t P[40]; uint8_t debut[5]; int la, lt, ld, lr, plat; } voie_t;

static void tracer_voie(voie_t *W, const enveloppe_t *e)
{
    const int m = e->s * PLEIN / 127, c = e->courbe, mc = lue(m, c);
    W->la = large(e->a);
    W->lt = e->tenue ? PT(3) + ((PT(11) * part(e->tenue)) >> 8) : 0;
    W->ld = mini(large(e->d), COL - W->lt);
    W->lr = large(e->r);
    W->plat = mel(SOL - PT(2), CIME + PT(2), mc >> 4);
    pt_t *P = W->P;
    int n = 0;
    // la montée : droite, ou bombée par sa courbe
    P[n++] = pt(PT(1), SOL - PT(1));
    const int na = c ? 8 : 1;
    for (int i = 0; i <= na; i++)
        P[n++] = pt(COL - W->la + W->la * i / na, SOL - PT(1) - (((SOL - PT(1) - CIME) * lue(PLEIN * i / na, c)) >> 12));
    W->debut[0] = 0;
    W->debut[1] = (uint8_t)(n - 1);
    // la tenue, la descente jusqu'au plat
    if (W->lt)
        P[n++] = pt(COL + W->lt, CIME);
    for (int i = 1; i < CHUTES; i++)
    {
        const int k = mc < PLEIN - 8 ? (lue(m + (((PLEIN - m) * RESTE[i]) >> 12), c) - mc) * 256 / (PLEIN - mc) : RESTE[i] >> 4;
        P[n++] = pt(COL + W->lt + ((W->ld * QUAND[i]) >> 8), W->plat + (((CIME - W->plat) * k) >> 8));
    }
    if (P[n - 1].x < 2 * COL)
        P[n++] = pt(2 * COL, W->plat);
    W->debut[2] = (uint8_t)(n - 1);
    P[n++] = pt(3 * COL, W->plat);
    W->debut[3] = (uint8_t)(n - 1);
    // la dernière pente
    for (int i = 1; i < CHUTES; i++)
    {
        const int k = mc > 8 ? lue((m * RESTE[i]) >> 12, c) * 256 / mc : RESTE[i] >> 4;
        P[n++] = pt(3 * COL + ((W->lr * QUAND[i]) >> 8), SOL - PT(1) + (((W->plat - SOL + PT(1)) * k) >> 8));
    }
    P[n++] = pt(PT(126), SOL - PT(1));
    W->debut[4] = (uint8_t)(n - 1);
}

// La hauteur de la voie en x ; `i` : d'où chercher (on y va de gauche à droite)
static int haut_en(const voie_t *W, int x, int *i)
{
    const pt_t *P = W->P;
    while (*i < W->debut[4] && P[*i].x < x)
        (*i)++;
    if (!*i || P[*i].x <= x)
        return P[*i].y;
    const pt_t a = P[*i - 1], b = P[*i];
    return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
}

static int entre(int a, int b, int t, int duree_) { return a + (b - a) * borne(t, 0, duree_) / maxi(1, duree_); }

// Le premier wagon : où en est la note, `ms` après son début ; elle se lâche à `note`
static int train(const voie_t *W, const enveloppe_t *e, int ms, int note)
{
    const int a = duree(e->a), t = e->tenue ? duree(e->tenue) : 0, d = duree(e->d), xt = COL + W->lt, xm = xt + W->ld;
    if (ms >= note)
        return entre(3 * COL, 3 * COL + W->lr, ms - note, duree(e->r));
    if (ms < a)
        return entre(COL - W->la, COL, ms, a);
    if (ms < a + t)
        return entre(COL, xt, ms - a, t);
    if (ms < a + t + d)
        return entre(xt, xm, ms - a - t, d);
    return entre(xm, 3 * COL, ms - a - t - d, note - a - t - d);
}

void dessin_montagnes(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const montagnes_t *Q = E->plus;
    const int actif = E->actif;
    const bool libre = actif < 0;
    voie_t W;
    tracer_voie(&W, &Q->ici);

    // la forêt de poteaux, un tous les quatre points, et le sol
    for (int x = PT(4), i = 0; x < PT(127); x += PT(4))
    {
        const int y = ((haut_en(&W, x, &i) + 63) & ~63) + PT(2);
        if (y < SOL - PT(1))
            ligne(V, x, y, x, SOL, libre || actif == mini(3, x / COL) ? GRIS(5) : GRIS(3));
    }
    ligne(V, 0, SOL, PT(127), SOL, libre ? GRIS(5) : GRIS(3));
    // les autres enveloppes, derrière
    for (int k = 0; k < Q->nb && k < 2; k++)
    {
        voie_t A;
        tracer_voie(&A, &Q->autres[k]);
        for (int i = 0; i < 4; i++)
            trait_tirets(V, A.P + A.debut[i], A.debut[i + 1] - A.debut[i] + 1, GRIS(5), (tirets_t){ PT(1), PT(2), 0 });
    }
    souffler();
    // la voie
    if (libre || Q->tout)
        trait(V, W.P, W.debut[4] + 1, GRIS(14));
    else
        for (int i = 0; i < 4; i++)
            trait(V, W.P + W.debut[i], W.debut[i + 1] - W.debut[i] + 1, actif == i ? GRIS(15) : GRIS(6));

    // les wagons : où en est la dernière note. À l'arrêt, au milieu du plat
    int ms = 471, note = 643;
    if (!Q->arret && E->piste >= 0 && E->piste < 4)
    {
        const note_jouee_t *N = &M->note[E->piste];
        const int tempo = maxi(Q->tempo, 100) * 16;
        const int32_t fin = Q->lachee >= 0 ? Q->lachee : N->tenue ? maxi(N->age + 1, PAS(N->longueur)) : mini(N->age, PAS(N->longueur));
        ms = N->age * 9375 / tempo;
        note = N->age >= JAMAIS ? -20000 : (int)mini(fin, JAMAIS) * 9375 / tempo;
    }
    const int x = train(&W, &Q->ici, ms, note);
    for (int k = 2; k >= 0; k--)
    {
        const int wx = (x - k * PT(5) + PT(0.5)) & ~63;
        if (wx < PT(2))
            continue;
        int i = 0;
        const int wy = haut_en(&W, wx, &i) - PT(3);
        cacher(V, (pt_t[4]){ pt(wx - PT(2), wy - PT(2)), pt(wx + PT(3), wy - PT(2)), pt(wx + PT(3), wy + PT(1)), pt(wx - PT(2), wy + PT(1)) }, 4);
        trait(V, (pt_t[5]){ pt(wx - PT(1), wy - PT(1)), pt(wx + PT(2), wy - PT(1)), pt(wx + PT(2), wy + PT(1)), pt(wx - PT(1), wy + PT(1)), pt(wx - PT(1), wy - PT(1)) }, 5,
              GRIS(15) - k * GRIS(2));
    }

    static const uint8_t OU[4] = { 16, 48, 79, 112 };
    char t[8];
    for (int i = 0; i < 4; i++)
    {
        texte_au_centre(V, 0, PT(OU[i]), 0, Q->noms[i], gris_mot(actif, i));
        texte_au_centre(V, 3, PT(OU[i]), PT(7), dit(E, i, t), gris_nombre(actif, i));
    }
}
