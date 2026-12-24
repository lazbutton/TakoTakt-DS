// TakoTakt Lab : l'essai de la page synth_filter (fiche L11), sur la fausse DS.
//
// Planches : Synth-Filter, Synth-Filter-Held, Synth-Compare. La courbe contre
// les lois du filtre refaites ici en flottants, le carré au stylet, les cases
// aux touches, le pointillé de l'enveloppe.

#include <math.h>
#include <stdlib.h>

#include "banc.h"

enum { C_TYPE, C_COUPURE, C_RESO, C_ENV };
#define ZERO 26

// La couleur d'un point de l'écran du bas.
static couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

static bool centre(int *x, int *y)
{
    bool la = kit_centre(CIBLE_POIGNEE, 0, x, y);
    VERIFIER(la, "le carré n'est pas là");
    return la;
}

// La ligne (depuis le haut du graphe) que les lois du filtre à état donnent à
// une colonne : r = tan(π f / Fe) / tan(π fc / Fe), D = (1 − r²)² + k² r².
static int ligne_de_la_loi(int colonne)
{
    double note = 20 + son_valeur(P_COUPURE) * 112.0 / 127;
    double fc = 440 * pow(2, (fmin(note, 130) - 69) / 12);
    fc = fmin(fc, 0.45 * FREQ_ECH);
    double f = fmin(20 * pow(1000, colonne / 240.0), 0.4999 * FREQ_ECH);
    double r = tan(M_PI * f / FREQ_ECH) / tan(M_PI * fc / FREQ_ECH);
    double k = 2 - son_valeur(P_RESO) * (2 - 5243 / 65536.0) / 127;
    double d = (1 - r * r) * (1 - r * r) + k * k * r * r;
    int type = son_valeur(P_FILTRE);
    double h = (type == 0 ? 1 : type == 1 ? r * r : r * r * r * r) / d;
    double y = ZERO - 10 * log10(h) * 1.05;
    return (int)lround(fmax(3, fmin(GRAPHE_H - 14, y)));
}

// La ligne la plus haute de la courbe à une colonne (ce que le trait blanc y
// touche), ou −1.
static int ligne_dessinee(int colonne)
{
    for (int y = 0; y < GRAPHE_H - 10; y++)
        if (point(GRAPHE_X + colonne, GRAPHE_Y + y) == (K_BLANC | 0x8000))
            return y;
    return -1;
}

static void courbe_juste(const char *ou)
{
    static const int COLONNES[] = { 3, 30, 66, 100, 150, 180, 200, 225 };
    int x, y;
    if (!centre(&x, &y))
        return;
    for (unsigned i = 0; i < sizeof(COLONNES) / sizeof(COLONNES[0]); i++)
    {
        int col = COLONNES[i];
        if (abs(GRAPHE_X + col - x) < 12)
            continue;               // le carré la couvre
        int a = ligne_de_la_loi(col), b = ligne_de_la_loi(col + 1), attendu = a < b ? a : b;
        int vu = ligne_dessinee(col);
        VERIFIER(abs(vu - attendu) <= 2, "%s, type %d, coupure %d, réso %d, colonne %d : ligne %d, la loi %d", ou,
                 son_valeur(P_FILTRE), son_valeur(P_COUPURE), son_valeur(P_RESO), col, vu, attendu);
    }
}

// Les points du pointillé (et du trait au bout) à la ligne du carré.
static int traits_a(int ligne, int de, int a)
{
    int n = 0;
    for (int x = de; x <= a; x++)
        n += point(x, ligne) == (K_SECOND | 0x8000);
    return n;
}

static void essai(void)
{
    banc_titre("synth_filter : la planche, la courbe d'après les lois");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_filter"), "la page ne s'ouvre pas");
    page_focus_poser(C_COUPURE);
    banc_attendre(30);          // le temps que la vue « spectre » trace sa courbe
    banc_capture("Synth-Filter");
    int x, y, x2, y2;
    if (!centre(&x, &y))
        return;
    VERIFIER(abs(x - (GRAPHE_X + 115)) <= 1 && abs(y - (GRAPHE_Y + 31)) <= 1, "Pad chaud : le carré en (%d, %d)", x, y);
    VERIFIER(point(x, y) == (K_BLANC | 0x8000), "le carré est plein");
    courbe_juste("Pad chaud");
    int env = son_valeur(P_ENV_FILTRE);
    VERIFIER(env == 80, "Pad chaud : ENV +16, vu %d", env - 64);
    // ENV +16 : un pointillé jusqu'à 18 demi-tons plus haut, et son trait.
    int xe = GRAPHE_X + 115 + 36;
    VERIFIER(traits_a(y, x + 4, xe + 2) >= 12 && point(xe, y - 3) == (K_SECOND | 0x8000),
             "le pointillé de l'enveloppe jusqu'à %d", xe);

    banc_titre("synth_filter : le carré au stylet");
    int c0 = son_valeur(P_COUPURE), r0 = son_valeur(P_RESO);
    page_focus_poser(C_TYPE);
    // Le toucher à côté de son centre ne le déplace pas, et la croix vient.
    banc_poser(x + 4, y + 3);
    banc_poser(x + 4, y + 3);
    VERIFIER(son_valeur(P_COUPURE) == c0 && son_valeur(P_RESO) == r0, "touché : coupure %d, réso %d", son_valeur(P_COUPURE),
             son_valeur(P_RESO));
    VERIFIER(page_focus() == C_COUPURE && k_tenu(CIBLE_POIGNEE, 0), "la croix sur %d", page_focus());
    for (int k = 1; k <= 8; k++)
        banc_poser(x + 4 + 12 * k / 8, y + 3 - 10 * k / 8);
    VERIFIER(son_valeur(P_COUPURE) == c0 + 7, "12 colonnes à droite : coupure %d, était %d", son_valeur(P_COUPURE), c0);
    VERIFIER(son_valeur(P_RESO) == r0 + 20, "10 lignes en haut : réso %d, était %d", son_valeur(P_RESO), r0);
    VERIFIER(!strncmp(ui_essai_lecture(3), "Was ", 4), "en haut, la valeur d'avant : %s", ui_essai_lecture(3));
    banc_lever();
    banc_attendre(2);
    VERIFIER(centre(&x2, &y2) && abs(x2 - (x + 12)) <= 1, "le carré suit en travers : %d, attendu %d", x2, x + 12);
    VERIFIER(y2 < y, "la résonance le monte : %d, était %d", y2, y);
    VERIFIER(strncmp(ui_essai_lecture(3), "Was ", 4), "levé, plus de valeur d'avant");
    // Et la résonance au plus, au moins ; la coupure aux deux bouts.
    banc_glisser(x2, y2, x2, PAGE_Y);
    VERIFIER(son_valeur(P_RESO) > r0 + 20, "tiré en haut : réso %d", son_valeur(P_RESO));
    son_regler(P_RESO, 127);
    banc_attendre(2);
    centre(&x, &y);
    VERIFIER(y == GRAPHE_Y + 3, "réso au plus : le carré en haut (%d)", y);
    courbe_juste("réso au plus");
    banc_glisser(x, y, 0, BARRE_Y - 2);
    VERIFIER(son_valeur(P_COUPURE) == 0 && son_valeur(P_RESO) == 0, "tiré au coin : coupure %d, réso %d",
             son_valeur(P_COUPURE), son_valeur(P_RESO));
    centre(&x, &y);
    banc_glisser(x, y, 255, y);
    VERIFIER(son_valeur(P_COUPURE) == 127, "tiré à droite : coupure %d", son_valeur(P_COUPURE));
    courbe_juste("coupure au plus");
    // La croix déjà sur RESO y reste.
    page_focus_poser(C_RESO);
    centre(&x, &y);
    banc_stylet(x, y);
    VERIFIER(page_focus() == C_RESO, "la croix reste sur RESO : %d", page_focus());

    // La planche tenue : 552 Hz devient 788 Hz, la phrase qui joue.
    banc_demarrer();
    banc_ouvrir("synth_filter");
    banc_touche(KEY_START);
    banc_attendre(10);
    centre(&x, &y);
    banc_poser(x, y);
    banc_poser(x + 12, y);
    banc_poser(x + 12, y);
    VERIFIER(son_valeur(P_COUPURE) == c0 + 7 && !strcmp(ui_essai_lecture(3), "Was 552 Hz."), "tenu : %d, « %s »",
             son_valeur(P_COUPURE), ui_essai_lecture(3));
    banc_capture("Synth-Filter-Held");
    banc_lever();
    banc_attendre(2);

    banc_titre("synth_filter : les cases aux touches et au stylet, les trois types");
    page_focus_poser(C_COUPURE);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_DOWN, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(P_COUPURE) == c0 + 7 - 11, "A tenu, à gauche puis en bas : coupure %d", son_valeur(P_COUPURE));
    courbe_juste("aux touches");
    page_focus_poser(C_RESO);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_UP, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(P_RESO) == r0 + 10, "A tenu, en haut : réso %d", son_valeur(P_RESO));
    courbe_juste("réso aux touches");
    page_focus_poser(C_TYPE);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(P_FILTRE) == 1, "TYPE par A : %d", son_valeur(P_FILTRE));
    banc_attendre(2);
    courbe_juste("bande");
    banc_capture("Synth-Filter-Band");
    banc_toucher(CIBLE_CASE, C_TYPE);
    VERIFIER(son_valeur(P_FILTRE) == 2, "TYPE au stylet : %d", son_valeur(P_FILTRE));
    courbe_juste("haut");
    son_regler(P_RESO, 90);
    for (int p = 20; p <= 110; p += 45)
    {
        son_regler(P_COUPURE, p);
        for (int t = 0; t < 3; t++)
        {
            son_regler(P_FILTRE, t);
            banc_attendre(2);
            courbe_juste("tous les types");
        }
    }

    banc_titre("synth_filter : le pointillé de l'enveloppe");
    son_regler(P_FILTRE, 0);
    son_regler(P_COUPURE, 64);
    son_regler(P_RESO, 20);
    son_regler(P_ENV_FILTRE, 64);
    banc_attendre(2);
    centre(&x, &y);
    VERIFIER(traits_a(y, GRAPHE_X, GRAPHE_X + GRAPHE_L - 1) == 0, "ENV à 0 : pas de pointillé");
    son_regler(P_ENV_FILTRE, 40);
    banc_attendre(2);
    centre(&x, &y);
    // −24 crans : −27 demi-tons, 54 colonnes à gauche.
    VERIFIER(traits_a(y, x - 56, x - 5) >= 20 && point(x - 54, y - 3) == (K_SECOND | 0x8000),
             "ENV −24 : le pointillé à gauche");
    VERIFIER(traits_a(y, x + 5, GRAPHE_X + GRAPHE_L - 1) == 0, "rien à droite");
    son_regler(P_ENV_FILTRE, 127);
    banc_attendre(2);
    centre(&x, &y);
    VERIFIER(point(GRAPHE_X + GRAPHE_L - 1, y - 3) == (K_SECOND | 0x8000)
                 || point(x + 126, y - 3) == (K_SECOND | 0x8000),
             "ENV au plus : le trait au bout, ou à la marge");

    banc_titre("synth_filter : X tenu");
    banc_demarrer();
    banc_ouvrir("synth_filter");
    banc_touche(KEY_START);
    page_focus_poser(C_COUPURE);
    banc_tenir(KEY_A, 2);
    for (int k = 0; k < 7; k++)
    {
        banc_image(KEY_A | KEY_RIGHT, false, 0, 0);
        banc_image(KEY_A, false, 0, 0);
    }
    banc_attendre(20);
    VERIFIER(son_valeur(P_COUPURE) == c0 + 7, "coupure %d", son_valeur(P_COUPURE));
    banc_tenir(KEY_X, 8);
    VERIFIER(son_valeur(P_COUPURE) == c0 + 7, "X tenu : la case garde sa valeur (%d)", son_valeur(P_COUPURE));
    banc_capture("Synth-Compare");
    banc_attendre(2);
}
ESSAI_PAGE("synth_filter", essai)
