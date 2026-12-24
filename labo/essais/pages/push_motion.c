// TakoTakt Lab : l'essai de la page push_motion (fiche L17), sur la fausse DS.
//
// Planche : Push-Motion. Les courbes contre mouvement_valeur, le carré de la
// première au stylet et aux touches, les quatre formes.

#include <math.h>

#include "moteur/mouvement.h"
#include "push_essai.h"

enum { C_TO, C_SHAPE, C_TURNS, C_DEPTH };

static int amplitude(int p)
{
    return (int)lround(26 * sqrt(p / 100.0));
}

// La ligne que mouvement_valeur donne à une colonne de la première courbe.
static int ligne_de_la_loi(int colonne)
{
    mouvement_t m = { .vers = (uint8_t)son_valeur(R_MOTION_1_TO), .allure = (uint8_t)son_valeur(R_MOTION_1_SHAPE),
                      .tours = (uint8_t)son_valeur(R_MOTION_1_TURNS) };
    int blocs = (int)(TRAMES_MS(loi_boucle_ms(son_valeur(R_EXPORT_LOOP))) / BLOC);
    int32_t v = mouvement_valeur(&m, colonne * blocs / 240, blocs);
    return 28 + 38 - (int)lround(v / 32768.0 * amplitude(son_valeur(R_MOTION_1_DEPTH)));
}

static void courbe_juste(const char *ou)
{
    static const int COLONNES[] = { 7, 33, 90, 101, 140, 171, 200, 227 };
    int x, y;
    if (!carre(0, &x, &y))
        return;
    for (unsigned i = 0; i < sizeof(COLONNES) / sizeof(COLONNES[0]); i++)
    {
        int col = COLONNES[i];
        // La carré la couvre, ou la pastille (colonne 212 et au-delà).
        if (abs(8 + col - x) < 12 || col >= 212)
            continue;
        int a = ligne_de_la_loi(col), b = ligne_de_la_loi(col + 1), attendu = a < b ? a : b;
        if (abs(a - b) > 4)
            continue;               // un saut (scie, carré)
        int vu = ligne_dessinee(8 + col, 28, 95, BLANC_);
        VERIFIER(abs(vu - attendu) <= 2, "%s, colonne %d : ligne %d, la loi %d", ou, col, vu, attendu);
    }
}

// Les points gris de la seconde courbe, hors des lignes verticales et de l'axe.
static int gris_de_la_seconde(void)
{
    int n = 0;
    for (int x = 10; x < 210; x++)
        for (int y = 40; y < 95; y++)
            n += y != 66 && point(x, y) == SECOND_;
    return n;
}

static void essai(void)
{
    banc_titre("push_motion : la planche");
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    VERIFIER(banc_ouvrir("push_motion"), "la page ne s'ouvre pas");
    banc_toucher(CIBLE_INTER, 1);
    VERIFIER(son_valeur(R_MOTION_ON) == 1, "l'interrupteur au stylet");
    page_focus_poser(C_TURNS);
    banc_attendre(30);
    banc_capture("Push-Motion");
    VERIFIER(point_du_rail(0) && point_du_rail(1) && !point_du_rail(2), "les points du rail : STACK et MOTION");
    int x, y;
    if (!carre(0, &x, &y))
        return;
    VERIFIER(x == 8 + 60 && y == 28 + 38 - amplitude(30), "le carré au sommet du premier sinus : (%d, %d)", x, y);
    courbe_juste("la planche");
    VERIFIER(gris_de_la_seconde() > 60, "la seconde en tirets (%d points)", gris_de_la_seconde());

    banc_titre("push_motion : les formes, les tours, la boucle");
    for (int forme = 0; forme < NB_ALLURES; forme++)
    {
        son_regler(R_MOTION_1_SHAPE, forme);
        for (int tours = 0; tours < NB_TOURS; tours += 2)
        {
            son_regler(R_MOTION_1_TURNS, tours);
            banc_attendre(2);
            courbe_juste("forme et tours");
            int n = MOUVEMENT_TOURS[tours];
            int col = (forme == ALLURE_TRIANGLE ? 2 : forme == ALLURE_SCIE ? 3 : 1) * 240 / (4 * n);
            carre(0, &x, &y);
            VERIFIER(x == 8 + col, "forme %d, %d tours : le carré à la colonne %d, pas %d", forme, n, x - 8, col);
            VERIFIER(y == ligne_de_la_loi(col), "forme %d, %d tours : le carré en %d, la loi %d", forme, n, y, ligne_de_la_loi(col));
        }
    }
    son_regler(R_MOTION_1_SHAPE, ALLURE_SINUS);
    son_regler(R_MOTION_1_TURNS, 0);
    son_regler(R_EXPORT_LOOP, 3);       // 8 s : les tours restent entiers, le dessin le même
    banc_attendre(2);
    courbe_juste("boucle de 8 s");
    son_regler(R_EXPORT_LOOP, 2);
    son_regler(R_MOTION_2_DEPTH, 0);
    banc_attendre(2);
    VERIFIER(!gris_de_la_seconde(), "2 DEPTH à 0 : plus de seconde courbe (%d)", gris_de_la_seconde());

    banc_titre("push_motion : le carré au stylet");
    banc_demarrer();
    son_regler(R_MOTION_ON, 1);
    banc_ouvrir("push_motion");
    page_focus_poser(C_TO);
    carre(0, &x, &y);
    banc_poser(x + 2, y + 2);
    banc_poser(x + 2, y + 2);
    VERIFIER(son_valeur(R_MOTION_1_DEPTH) == 30 && page_focus() == C_DEPTH, "posé : %d, croix %d", son_valeur(R_MOTION_1_DEPTH),
             page_focus());
    banc_poser(x + 2, y + 2 - 8);
    banc_poser(x + 2, y + 2 - 8);
    VERIFIER(son_valeur(R_MOTION_1_DEPTH) > 60, "8 lignes en haut : %d", son_valeur(R_MOTION_1_DEPTH));
    banc_lever();
    banc_attendre(2);
    carre(0, &x, &y);
    banc_glisser(x, y, x, BARRE_Y - 2);
    VERIFIER(son_valeur(R_MOTION_1_DEPTH) == 0, "tiré en bas : %d", son_valeur(R_MOTION_1_DEPTH));
    carre(0, &x, &y);
    banc_glisser(x, y, x, PAGE_Y);
    VERIFIER(son_valeur(R_MOTION_1_DEPTH) == 100, "tiré en haut : %d", son_valeur(R_MOTION_1_DEPTH));
    courbe_juste("au plus");
    son_regler(R_MOTION_1_SHAPE, ALLURE_SCIE);
    son_regler(R_MOTION_1_DEPTH, 30);
    banc_attendre(2);
    carre(0, &x, &y);
    banc_glisser(x, y, x, y - 3);
    VERIFIER(son_valeur(R_MOTION_1_DEPTH) > 50, "la scie, à mi-hauteur, va deux fois plus vite : %d", son_valeur(R_MOTION_1_DEPTH));

    banc_titre("push_motion : aux touches, et la pastille");
    page_focus_poser(C_DEPTH);
    int d = son_valeur(R_MOTION_1_DEPTH);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_DOWN, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_MOTION_1_DEPTH) == d - 10, "A tenu, en bas : %d", son_valeur(R_MOTION_1_DEPTH));
    page_focus_poser(C_TO);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_MOTION_1_TO) == 1, "TO par A : %d", son_valeur(R_MOTION_1_TO));
    page_focus_poser(C_DEPTH);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_MOTION_ON) == 0, "A sur DEPTH bascule");
    banc_touche(KEY_A);
    pastille_libre(1, "allumée");
    for (int forme = 0; forme < NB_ALLURES; forme++)
    {
        son_regler(R_MOTION_1_SHAPE, forme);
        son_regler(R_MOTION_1_DEPTH, 100);
        son_regler(R_MOTION_1_TURNS, forme);
        banc_attendre(2);
        pastille_libre(1, "au plus");
    }
    son_regler(R_MOTION_ON, 0);
    banc_attendre(2);
    VERIFIER(ligne_dessinee(8 + 100, 28, 95, BLANC_) < 0, "éteint : la courbe en gris");
    VERIFIER(ligne_dessinee(8 + 100, 28, 95, MARQUE_) >= 0, "et bien là");
}
ESSAI_PAGE("push_motion", essai)
