// TakoTakt Lab : l'essai de la page push_chorus (fiche L17), sur la fausse DS.
//
// Planche : Push-Chorus. Les trois retards à un tiers de tour, les tours par
// boucle d'après RATE (effets_chorus_tours), le carré de DEPTH, le haut.

#include <math.h>

#include "moteur/effets.h"
#include "push_essai.h"

enum { C_TYPE, C_RATE, C_DEPTH };

static int amplitude(int p)
{
    return (int)lround(25 * sqrt(p / 100.0));
}

static int tours(void)
{
    uint32_t trames = TRAMES_MS(loi_boucle_ms(son_valeur(R_EXPORT_LOOP))) / BLOC * BLOC;
    int n = effets_chorus_tours(loi_chorus_chz(son_valeur(R_CHORUS_RATE)), trames);
    return n < 1 ? 1 : n;
}

// La ligne (à l'écran) du retard k à une colonne.
static int ligne_de_la_loi(int k, int colonne)
{
    double v = sin(2 * M_PI * (colonne * tours() / 240.0 + k / 3.0));
    return 28 + 34 - (int)lround(v * amplitude(son_valeur(R_CHORUS_DEPTH)));
}

// Les trois retards : le premier en trait plein blanc, les deux autres en
// tirets (deux colonnes sur cinq).
static void retards_justes(const char *ou)
{
    int x, y;
    if (!carre(0, &x, &y))
        return;
    for (int col = 60; col < 200; col += 5)
    {
        for (int k = 0; k < 3; k++)
        {
            int c = col + (k ? 0 : 2);
            int a = ligne_de_la_loi(k, c), b = ligne_de_la_loi(k, c + 1), haut = a < b ? a : b;
            if (abs(8 + c - x) < 12 || abs(a - b) > 3)
                continue;
            // Un autre retard, ou l'axe, peut passer au même point : un des
            // gris ou le blanc y est.
            bool vu = false;
            for (int l = haut - 1; l <= (a > b ? a : b) + 1; l++)
                vu |= point(8 + c, l) == (k ? SECOND_ : BLANC_) || (k && point(8 + c, l) == BLANC_);
            VERIFIER(vu, "%s : retard %d, colonne %d, ligne %d", ou, k, c, haut);
        }
    }
}

static void essai(void)
{
    banc_titre("push_chorus : la planche");
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    VERIFIER(banc_ouvrir("push_chorus"), "la page ne s'ouvre pas");
    banc_toucher(CIBLE_INTER, 2);
    VERIFIER(son_valeur(R_CHORUS_ON) == 1, "l'interrupteur au stylet");
    page_focus_poser(C_RATE);
    banc_attendre(30);
    banc_capture("Push-Chorus");
    VERIFIER(tours() == 2, "0.50 Hz sur 4 s : %d tours", tours());
    VERIFIER(!strcmp(ui_essai_lecture(0), "RATE") && !strcmp(ui_essai_lecture(1), "0.50") && !strcmp(ui_essai_lecture(2), "Hz"),
             "en haut : %s %s %s", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2));
    VERIFIER(!strcmp(ui_essai_lecture(3), "2 turns a loop"), "note : %s", ui_essai_lecture(3));
    VERIFIER(point_du_rail(0) && point_du_rail(2), "les points du rail");
    int x, y;
    if (!carre(0, &x, &y))
        return;
    VERIFIER(x == 8 + 30 && y == 28 + 34 - 16, "le carré au premier sommet : (%d, %d)", x, y);
    retards_justes("la planche");

    banc_titre("push_chorus : RATE, et le haut");
    page_focus_poser(C_DEPTH);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(0), "CHORUS DEPTH"), "ailleurs, le haut dit la case : %s", ui_essai_lecture(0));
    page_focus_poser(C_RATE);
    son_regler(R_CHORUS_RATE, 0);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(3), "1 turn a loop"), "au plus lent : %s", ui_essai_lecture(3));
    carre(0, &x, &y);
    VERIFIER(x == 8 + 60, "un tour : le carré à 60 (%d)", x - 8);
    retards_justes("un tour");
    son_regler(R_CHORUS_RATE, 70);
    banc_attendre(2);
    retards_justes("plus vite");
    son_regler(R_CHORUS_RATE, 100);
    banc_attendre(2);
    VERIFIER(tours() == 20, "5 Hz sur 4 s : %d tours", tours());
    pastille_libre(2, "au plus vite");
    son_regler(R_CHORUS_RATE, 50);
    // Au stylet, la case RATE montre la valeur d'avant.
    int cx, cy;
    VERIFIER(kit_centre(CIBLE_CASE, C_RATE, &cx, &cy), "la case RATE");
    banc_poser(cx, cy);
    banc_poser(cx + 20, cy);
    banc_poser(cx + 20, cy);
    VERIFIER(son_valeur(R_CHORUS_RATE) == 70 && !strncmp(ui_essai_lecture(3), "Was ", 4), "tenu : %d, « %s »",
             son_valeur(R_CHORUS_RATE), ui_essai_lecture(3));
    banc_lever();
    banc_attendre(2);
    VERIFIER(strstr(ui_essai_lecture(3), "a loop") != NULL, "levé : les tours reviennent (%s)", ui_essai_lecture(3));

    banc_titre("push_chorus : le carré au stylet et les touches");
    banc_demarrer();
    son_regler(R_CHORUS_ON, 1);
    banc_ouvrir("push_chorus");
    page_focus_poser(C_TYPE);
    carre(0, &x, &y);
    banc_poser(x - 3, y);
    banc_poser(x - 3, y);
    VERIFIER(son_valeur(R_CHORUS_DEPTH) == 40 && page_focus() == C_DEPTH, "posé : %d, croix %d", son_valeur(R_CHORUS_DEPTH),
             page_focus());
    banc_poser(x + 20, y - 4);
    banc_poser(x + 20, y - 4);
    VERIFIER(son_valeur(R_CHORUS_DEPTH) > 60 && son_valeur(R_CHORUS_RATE) == 50, "4 lignes en haut : DEPTH %d, RATE %d",
             son_valeur(R_CHORUS_DEPTH), son_valeur(R_CHORUS_RATE));
    banc_lever();
    banc_attendre(2);
    carre(0, &x, &y);
    banc_glisser(x, y, x, BARRE_Y - 2);
    VERIFIER(son_valeur(R_CHORUS_DEPTH) == 0, "tiré en bas : %d", son_valeur(R_CHORUS_DEPTH));
    carre(0, &x, &y);
    banc_glisser(x, y, x, PAGE_Y);
    VERIFIER(son_valeur(R_CHORUS_DEPTH) == 100, "tiré en haut : %d", son_valeur(R_CHORUS_DEPTH));
    retards_justes("au plus profond");
    pastille_libre(2, "au plus profond");
    page_focus_poser(C_DEPTH);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_DOWN, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_CHORUS_DEPTH) == 90, "A tenu, en bas : %d", son_valeur(R_CHORUS_DEPTH));
    page_focus_poser(C_TYPE);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_CHORUS_TYPE) == 2, "TYPE par A : %d", son_valeur(R_CHORUS_TYPE));
    page_focus_poser(C_DEPTH);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_CHORUS_ON) == 0, "A sur DEPTH bascule");
    son_regler(R_CHORUS_ON, 0);
    banc_attendre(2);
    VERIFIER(ligne_dessinee(8 + 100, 28, 95, BLANC_) < 0, "éteint : en gris");
}
ESSAI_PAGE("push_chorus", essai)
