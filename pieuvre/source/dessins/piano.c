// SON, LE PIANO : la pieuvre assise à un clavier qui prend toute la largeur (`maquette/dessins/joue-piano.js`). Ses bras vont sur les
// notes qui sonnent ; le nom de la piste est en grand, son son dessous. dits[0] : la piste ; nom : le son ; piste : qui la fait
// hocher la tête ; plus : un piano_t.
//
// L'écart avec la maquette : un morceau écrit d'avance dit la note qui vient, le jeu ne la connaît pas. Ses mains ne glissent donc
// pas vers la suivante : elles sont sur celle qui sonne, puis attendent au-dessus de la dernière.
#include "dessins.h"
#include "poulpe.h"
#include "piano.h"
#include "../trait/tampon.h"

#define CLE 45
#define BAS_ 63
#define LARGE 8
#define GRAVE 60

// Le milieu d'une touche, en points, et si elle est noire.
static int touche(int n, bool *noire)
{
    static const int8_t BLANCHE[12] = { 0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6 };       // son rang parmi les blanches ; -1 : une noire
    static const uint8_t AVANT[12] = { 0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6 };             // les blanches qui la précèdent
    const int d = n - GRAVE, o = (d >= 0 ? d : d - 11) / 12, c = d - o * 12;
    *noire = BLANCHE[c] < 0;
    return BLANCHE[c] < 0 ? (o * 7 + AVANT[c]) * LARGE : (o * 7 + BLANCHE[c]) * LARGE + 4;
}
// À l'octave près : la main gauche dans la première, la droite dans la dernière.
static int au_clavier(int n, bool droite)
{
    const int de = GRAVE + (droite ? 15 : 0);
    return de + ((n - de) % 12 + 12) % 12;
}

// Une touche noire, au tampon : il y en a dix-neuf. Enfoncée (`on`), elle descend plus bas. Rien à cacher : ce qui passerait dedans
// s'arrête à son bas (`bas`, ci-dessous).
static void noire_(const vue_t *V, int x, int y, int gris, int on)
{
    const int h = y + PT(on ? 11 : 9);
    const pt_t F[5] = { pt(x - PT(2), y), pt(x + PT(2), y), pt(x + PT(2), h), pt(x - PT(2), h), pt(x - PT(2), y) };
    trait(V, F, 5, gris);
}

void dessin_piano(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const piano_t *K = E->plus;
    const int nb = mini(K->nb, PIANO_NOTES), moitie = (nb + 1) / 2;
    int N[PIANO_NOTES];
    for (int i = 0; i < nb; i++)
        N[i] = au_clavier(K->n[i], i * 2 >= nb);

    // le coup de tête : chaque note neuve la fait plonger un peu
    int coup = 0;                                                       // 256 pour 1
    if (E->piste >= 0 && E->piste < 4 && M->note[E->piste].age < PAS(16))
    {
        const note_jouee_t *q = &M->note[E->piste];
        coup = (q->force * 256 / 127 * decroit((q->age * 282) >> 8)) >> 8;
    }
    const int balance = sinus((int)(M->position * 32u & 0xFFFF));       // un aller et retour en huit pas
    const poulpe_t C = { .x = PT(92), .y = PT(41) - ((coup * PT(1.5)) >> 8), .r = PT(11), .rot = (balance * TOUR(0.012)) >> 14 };

    // elle, derrière le clavier : ses yeux vont vers la première note tenue
    int vue_ = 0;
    for (int i = nb - 1; i >= 0; i--)
        if (K->tenues >> i & 1)
            vue_ = i;
    bool noire;
    const int du = nb ? (touche(N[vue_], &noire) - 92) * PT(0.03) : 0;
    regard(V, &C, coup > 141 ? CLOS : OUVERTS, du, PT(-2.5), GRIS(15));

    // le clavier : les noires d'abord, chacune dit où reprend le trait entre les deux blanches qu'elle couvre
    int bas[128 / LARGE + 1];                       // le haut du trait de chaque joint, en points
    for (int i = 0; i <= 128 / LARGE; i++)
        bas[i] = CLE;
    bool basse[27] = { false };
    for (int i = 0; i < nb; i++)
        if (K->tenues >> i & 1 && N[i] >= GRAVE && N[i] < GRAVE + 27)
            basse[N[i] - GRAVE] = true;
    ligne(V, 0, PT(CLE), PT(127), PT(CLE), GRIS(9));
    for (int k = 0; k < 27; k++)
    {
        const int x = touche(GRAVE + k, &noire);
        if (!noire)
            continue;
        const bool on = basse[k];
        if (x > 0 && x < 128)
            bas[x / LARGE] = CLE + (on ? 11 : 9);
        tampon(V, noire_, on, PT(x), PT(CLE), on ? GRIS(15) : GRIS(8), (boite_t){ PT(-3), PT(-1), PT(3), PT(12) });
    }
    for (int x = LARGE; x < 128; x += LARGE)
        ligne(V, PT(x), PT(bas[x / LARGE]), PT(x), PT(BAS_), GRIS(5));
    // les blanches enfoncées : leur tour. Comme dans la maquette, son bord droit passe sous la noire suivante, le gauche non.
    for (int k = 0; k < 27; k++)
    {
        const int x = touche(GRAVE + k, &noire);
        if (noire || !basse[k])
            continue;
        const int d = x / LARGE + 1;                    // son joint de droite
        const pt_t F[4] = { pt(PT(x - 4), PT(CLE)), pt(PT(x - 4), PT(BAS_)), pt(PT(x + 4), PT(BAS_)), pt(PT(x + 4), PT(d <= 128 / LARGE ? bas[d] : CLE)) };
        trait(V, F, 4, GRIS(15));
    }
    souffler();

    // un bras par moitié du clavier : sur sa note si elle sonne, sinon juste au-dessus
    for (int i = 0; i < 2; i++)
    {
        const int de = i ? moitie : 0, a = i ? nb : moitie;
        if (de >= a)
            continue;
        int j = de;
        while (j < a - 1 && !(K->tenues >> j & 1))
            j++;
        if (!(K->tenues >> j & 1))
            j = de;
        const int X = PT(touche(N[j], &noire)), leve = K->tenues >> j & 1 ? 0 : PT(5), Y = PT(noire ? 53 : 58) - leve, c = i ? 1 : -1;
        const pt_t D = pt(C.x + c * PT(3), C.y), Q = pt(C.x + c * PT(10), C.y + PT(1));
        const pt_t m = pt(mel(Q.x, X, PART(0.55)), mini(Q.y, Y) - PT(11) - absolu(X - Q.x) * 6 / 100);
        const pt_t A[6] = { D, pt(C.x + c * PT(5), C.y + PT(3)), Q, m, pt(X - (X - m.x) * 12 / 100, Y - PT(6)), pt(X, Y) };
        trait(V, brouillon, souple(brouillon, A, 6), GRIS(15));
    }
    trait(V, brouillon, tete(brouillon, &C), GRIS(15));

    // le nom de la piste en grand, son son dessous
    const char *piste = E->dits[0] ? E->dits[0] : "", *son = E->nom ? E->nom : "";
    int r = 4;
    if (largeur_texte(4, piste) <= 72)
        texte(V, 4, PT(1), PT(1), piste, GRIS(15));
    else
        r = texte_au_plus_grand(V, PT(1), PT(1), piste, 72, GRIS(15), 3);
    char t[40];
    bref(t, sizeof(t), son, 99);
    texte(V, 0, PT(1), PT(1 + (r ? 4 * r + 1 : 13) + 4), t, GRIS(8));
}
