// SON, LO-FI : une colline, un arbre dessus (`maquette/dessins-ds/colline.js`). Moins il reste de bits, plus les marches sont hautes ; moins
// il reste d'échantillons, plus elles sont larges : la colline devient un escalier, l'arbre un carré. Elle respire avec le son de la piste.
// v : les bits (1 à 16), la fréquence (en centaines de Hz : 480 au plus), -, la dose (0 à 127) ; plus : un son_t.
//
// Porté sans la gigue et sans la part de l'effet, que le jeu n'a pas, ni la cachette.
#include "son.h"

#define SOL PT(62)
#define CIME 66

// La hauteur de la colline à la place x (en points) : trois bosses.
static int colline(int x)
{
    static const struct { int16_t x, l2, h; } B[3] = { { CIME, 676, PT(24) }, { 122, 289, PT(11) }, { 6, 256, PT(7) } };
    int h = 0; for (int i = 0; i < 3; i++) { const int d = x - B[i].x; h += B[i].h * decroit(d * d * 256 / B[i].l2); }
    return h >> 8;
}

void dessin_colline(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const son_t *S = E->plus; const int bits = borne(E->v[0], 1, 16), freq = borne(E->v[1], 1, 480), son = S->place < 0 ? PART(0.946) : E->piste >= 0 && E->piste < 5 ? M->niveau[E->piste] : 0;
    const int marche = bits >= 15 ? 0 : PT(240) / (10 + (bits - 1) * 9), souffle = PART(0.84) + (PART(0.16) * son >> 8); pt_t *P = brouillon; int n = 0;
    // la largeur d'une marche : 1 à 48 kHz, 32 à 100 Hz ; entre les deux, au rapport des fréquences
    static const uint16_t SEUILS[8] = { 233, 94, 51, 33, 23, 17, 13, 11 };         // de 1 à 2 points, de 2 à 3…
    int large = 1; while (large < 9 && freq < SEUILS[large - 1]) large++;
    #define NIV(k) (marche ? (colline(CIME + (k) * large) * souffle / 256 + marche / 2) / marche * marche : colline(CIME + (k) * large) * souffle >> 8)
    // l'arbre, d'abord rond ; puis, derrière, la colline d'avant : ce qu'il y a perdu
    const int pied = SOL - NIV(0), c = PT(CIME); ligne(V, c, pied, c, pied - PT(5), GRIS(12)); cadre(V, c - PT(6), pied - PT(16), PT(12), PT(12), PT(1) + PT(5) * mini(bits - 1, 7) / 7, GRIS(15));
    if (marche || large > 2) { for (int x = 0; x <= 129; x += 3) P[n++] = pt(PT(x), SOL - (colline(x) * souffle >> 8)); trait(V, P, n, GRIS(4)); n = 0; }
    souffler();
    if (!marche && large == 1) { for (int x = -2; x <= 130; x += 3) P[n++] = pt(PT(x), SOL - (colline(x) * souffle >> 8)); trait(V, P, n, GRIS(15)); }
    else
    {   // les marches ; deux de la même hauteur n'en font qu'une
        const int n0 = CIME / large + 2, n1 = (128 - CIME) / large + 2; int avant = -1;
        for (int k = -n0; k <= n1; k++)
        {
            const int h = NIV(k), x = PT(CIME) + (2 * k - 1) * large * PT(1) / 2; if (h == avant) continue;
            if (n) P[n++] = pt(x, SOL - avant);
            P[n++] = pt(x, SOL - h); avant = h;
        }
        P[n++] = pt(PT(CIME) + (2 * n1 + 1) * large * PT(1) / 2, SOL - avant); trait(V, P, n, GRIS(15));
    }
    // le nom de l'effet est aussi celui de sa molette
    char t[8]; texte_ecart(V, 3, PT(1), PT(1), "LO-FI", GRIS(15), 2); texte(V, 3, PT(1), PT(18), dit(E, 3, t), GRIS(15));
}
