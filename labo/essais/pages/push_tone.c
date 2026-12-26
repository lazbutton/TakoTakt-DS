// TakoTakt Lab : l'essai de la page push_tone (fiche L17), sur la fausse DS.
//
// Planche : Push-Tone. La courbe contre effets_tone_reponse, les trois carrés
// au stylet et aux touches, celui qu'on règle plein.

#include <math.h>

#include "moteur/effets.h"
#include "push_essai.h"

enum { C_LOW, C_MID, C_MID_AT, C_HIGH, C_DRIVE };
enum { LOW, MID, HIGH };

static int reponse(int hz)
{
    effets_reglages_t r = { 0 };
    r.tone.grave = (int8_t)son_valeur(R_TONE_LOW);
    r.tone.milieu = (int8_t)son_valeur(R_TONE_MID);
    r.tone.aigu = (int8_t)son_valeur(R_TONE_HIGH);
    r.tone.milieu_hz = (uint16_t)loi_milieu_hz(son_valeur(R_TONE_MID_AT));
    return effets_tone_reponse(&r, hz);
}

// La ligne (à l'écran) d'une fréquence : 2,75 lignes par dB autour de 62.
static int ligne_de_la_loi(int colonne)
{
    double y = 34 - reponse((int)(20 * pow(1000, colonne / 240.0))) / 10.0 * 2.75;
    return 28 + (int)lround(fmax(1, fmin(66, y)));
}

static void courbe_juste(const char *ou)
{
    static const int COLONNES[] = { 10, 30, 70, 90, 110, 150, 180, 186 };     // au-delà de 212, la pastille
    int x[3], y[3];
    for (int k = 0; k < 3; k++)
        if (!carre(k, &x[k], &y[k]))
            return;
    for (unsigned i = 0; i < sizeof(COLONNES) / sizeof(COLONNES[0]); i++)
    {
        int col = COLONNES[i];
        if (abs(8 + col - x[0]) < 10 || abs(8 + col - x[1]) < 10 || abs(8 + col - x[2]) < 10)
            continue;
        int a = ligne_de_la_loi(col), b = ligne_de_la_loi(col + 1), attendu = a < b ? a : b;
        int vu = ligne_dessinee(8 + col, 28, 95, BLANC_);
        VERIFIER(abs(vu - attendu) <= 2, "%s, colonne %d : ligne %d, la loi %d", ou, col, vu, attendu);
    }
}

static bool plein(int k)
{
    int x, y;
    return carre(k, &x, &y) && point(x, y) == BLANC_;
}

static void essai(void)
{
    banc_titre("push_tone : la planche");
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    VERIFIER(banc_ouvrir("push_tone"), "la page ne s'ouvre pas");
    banc_toucher(CIBLE_INTER, 4);
    VERIFIER(son_valeur(R_TONE_ON) == 1, "l'interrupteur au stylet");
    son_regler(R_TONE_LOW, 2);
    son_regler(R_TONE_MID, -3);
    son_regler(R_TONE_HIGH, 4);
    son_regler(R_TONE_DRIVE, 10);
    page_focus_poser(C_MID);
    banc_attendre(30);
    banc_capture("Push-Tone");
    VERIFIER(point_du_rail(0) && point_du_rail(3) && point_du_rail(4), "les points du rail");
    int x, y;
    if (!carre(MID, &x, &y))
        return;
    VERIFIER(x == 8 + 128, "MID à 800 Hz : colonne %d", x - 8);
    VERIFIER(abs(y - ligne_de_la_loi(128)) <= 1, "MID sur la courbe : %d, %d", y, ligne_de_la_loi(128));
    int lx, ly, hx, hy;
    carre(LOW, &lx, &ly);
    carre(HIGH, &hx, &hy);
    VERIFIER(lx == 8 + 44 && hx == 8 + 200, "LOW à %d, HIGH à %d", lx - 8, hx - 8);
    VERIFIER(plein(MID) && !plein(LOW) && !plein(HIGH), "le carré de MID plein, les autres creux");
    courbe_juste("la planche");

    banc_titre("push_tone : celui qu'on règle");
    page_focus_poser(C_LOW);
    banc_attendre(2);
    VERIFIER(plein(LOW) && !plein(MID), "la croix sur LOW");
    page_focus_poser(C_HIGH);
    banc_attendre(2);
    VERIFIER(plein(HIGH) && !plein(LOW), "la croix sur HIGH");
    page_focus_poser(C_MID_AT);
    banc_attendre(2);
    VERIFIER(plein(MID) && !plein(HIGH), "la croix sur MID AT");
    page_focus_poser(C_DRIVE);
    banc_attendre(2);
    VERIFIER(!plein(LOW) && !plein(MID) && !plein(HIGH), "sur DRIVE : aucun plein");

    banc_titre("push_tone : les carrés au stylet");
    banc_demarrer();
    son_regler(R_TONE_ON, 1);
    banc_ouvrir("push_tone");
    page_focus_poser(C_DRIVE);
    carre(LOW, &x, &y);
    banc_poser(x + 2, y + 1);
    banc_poser(x + 2, y + 1);
    VERIFIER(son_valeur(R_TONE_LOW) == 0 && page_focus() == C_LOW, "posé : LOW %d, croix %d", son_valeur(R_TONE_LOW),
             page_focus());
    banc_poser(x + 30, y + 1 - 11);
    banc_poser(x + 30, y + 1 - 11);
    VERIFIER(son_valeur(R_TONE_LOW) == 4 && son_valeur(R_TONE_MID) == 0, "11 lignes en haut : LOW %d", son_valeur(R_TONE_LOW));
    banc_lever();
    banc_attendre(2);
    carre(LOW, &x, &y);
    VERIFIER(y == ligne_de_la_loi(44) || abs(y - ligne_de_la_loi(44)) <= 1, "le carré sur la courbe");

    carre(MID, &x, &y);
    banc_poser(x, y);
    banc_poser(x + 30, y + 11);
    banc_poser(x + 30, y + 11);
    VERIFIER(son_valeur(R_TONE_MID) == -4 && son_valeur(R_TONE_MID_AT) == 67, "MID en travers et en bas : %d, MID AT %d",
             son_valeur(R_TONE_MID), son_valeur(R_TONE_MID_AT));
    VERIFIER(page_focus() == C_MID, "la croix sur MID : %d", page_focus());
    banc_lever();
    banc_attendre(2);
    courbe_juste("MID déplacé");
    page_focus_poser(C_MID_AT);
    carre(MID, &x, &y);
    banc_poser(x, y);
    banc_poser(x, y);
    VERIFIER(page_focus() == C_MID_AT, "la croix reste sur MID AT : %d", page_focus());
    banc_lever();

    carre(HIGH, &x, &y);
    banc_glisser(x, y, x, PAGE_Y);
    VERIFIER(son_valeur(R_TONE_HIGH) == 12, "HIGH tiré en haut : %d", son_valeur(R_TONE_HIGH));
    carre(HIGH, &x, &y);
    banc_glisser(x, y, x, BARRE_Y - 2);
    VERIFIER(son_valeur(R_TONE_HIGH) < -10, "HIGH tiré en bas : %d", son_valeur(R_TONE_HIGH));
    carre(MID, &x, &y);
    banc_glisser(x, y, 255, y);
    VERIFIER(son_valeur(R_TONE_MID_AT) == 100, "MID AT au plus : %d", son_valeur(R_TONE_MID_AT));

    banc_titre("push_tone : les extrêmes");
    for (int k = 0; k < 4; k++)
    {
        int g = k & 1 ? -12 : 12;
        son_regler(R_TONE_LOW, g);
        son_regler(R_TONE_MID, k & 2 ? -12 : g);
        son_regler(R_TONE_HIGH, g);
        son_regler(R_TONE_MID_AT, k & 2 ? 0 : 100);
        banc_attendre(2);
        courbe_juste("extrêmes");
        pastille_libre(4, "extrêmes");
    }

    banc_titre("push_tone : aux touches");
    son_regler(R_TONE_LOW, 0);
    page_focus_poser(C_LOW);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_DOWN, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_TONE_LOW) == -10, "A tenu, en bas : %d", son_valeur(R_TONE_LOW));
    page_focus_poser(C_LOW);
    bool avant = son_pousse(son(), 4);
    banc_touche(KEY_A);
    VERIFIER(son_pousse(son(), 4) != avant, "A sur LOW bascule");
    page_focus_poser(5);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_TONE_LEVEL) == 1, "LEVEL par A : %d", son_valeur(R_TONE_LEVEL));
    son_regler(R_TONE_ON, 0);
    banc_attendre(2);
    VERIFIER(ligne_dessinee(8 + 100, 28, 95, BLANC_) < 0, "éteint : la courbe en gris");
}
ESSAI_PAGE("push_tone", essai)
