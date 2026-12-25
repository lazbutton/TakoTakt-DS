// TakoTakt Lab : l'essai de la page push_accueil (fiche L17), sur la fausse DS.
//
// Planche : Push-Off. Les six interrupteurs au stylet et aux touches, chacun
// ouvrant sa page ; un son déjà poussé ne passe pas par l'accueil ; une prise
// se dit sample.

#include "push_essai.h"

static const char *const PAGES[NB_MODULES_PUSH] = { "push_stack", "push_motion", "push_chorus", "push_space", "push_tone",
                                                    "push_grain" };

static void essai(void)
{
    banc_titre("push_accueil : la planche");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_accueil"), "la page ne s'ouvre pas");
    banc_attendre(30);
    banc_capture("Push-Off");
    VERIFIER(!strcmp(ui_essai_page(), "push_accueil"), "page %s", ui_essai_page());
    VERIFIER(!strcmp(ui_essai_lecture(0), "FORM") && !strcmp(ui_essai_lecture(1), "Patch"), "en haut : %s %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(!strcmp(ui_essai_lecture(3), "40 settings, 64 bytes."), "note : %s", ui_essai_lecture(3));
    int x, y;
    // Six boutons de gauche à droite, chacun à la largeur de son mot, sur la largeur utile.
    int centres[NB_MODULES_PUSH];
    for (int i = 0; i < NB_MODULES_PUSH; i++)
    {
        VERIFIER(kit_centre(CIBLE_INTER, i, &x, &y) && y == 128 + 15 && x > (i ? centres[i - 1] + 28 : 8 + 14) && x < 248 - 14,
                 "l'interrupteur %d en (%d, %d)", i, x, y);
        centres[i] = x;
    }
    // Six pastilles en contour, de 28, au milieu de leur bouton.
    for (int i = 0; i < NB_MODULES_PUSH; i++)
        VERIFIER(point(centres[i] - 14, 148) == MARQUE_ && point(centres[i], 148) == NOIR_ && point(centres[i] + 13, 148) == MARQUE_,
                 "la pastille %d", i);

    banc_titre("push_accueil : au stylet");
    for (int i = 0; i < NB_MODULES_PUSH; i++)
    {
        banc_demarrer();
        banc_ouvrir("push_accueil");
        banc_toucher(CIBLE_INTER, i);
        banc_attendre(2);
        VERIFIER(son_pousse(son(), i) && son_nb_pousses(son()) == 1, "%d : le module allumé", i);
        VERIFIER(!strcmp(ui_essai_page(), PAGES[i]), "%d : page %s", i, ui_essai_page());
        VERIFIER(son_forme(son()) == FORME_SAMPLE, "%d : le son est un sample", i);
        VERIFIER(point_du_rail(i), "%d : le point du rail", i);
    }

    banc_titre("push_accueil : aux touches");
    banc_demarrer();
    banc_ouvrir("push_accueil");
    banc_touche(KEY_A);
    VERIFIER(!son_nb_pousses(son()), "le premier A n'allume rien");
    VERIFIER(point(centres[0], 128) == BLANC_ && point(centres[1], 128) != BLANC_, "il montre le cadre");
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_pousse(son(), 2) && !strcmp(ui_essai_page(), "push_chorus"), "→ → A : CHORUS (%s)", ui_essai_page());
    banc_demarrer();
    banc_ouvrir("push_accueil");
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_pousse(son(), 5) && !strcmp(ui_essai_page(), "push_grain"), "← A : GRAIN (%s)", ui_essai_page());

    banc_titre("push_accueil : un son déjà poussé");
    banc_demarrer();
    son_regler(R_SPACE_ON, 1);
    son_regler(R_MOTION_ON, 1);
    banc_ouvrir("push_accueil");
    VERIFIER(!strcmp(ui_essai_page(), "push_motion"), "le premier module allumé, dans l'ordre de la chaîne : %s", ui_essai_page());
    banc_demarrer();
    lieu_ouvrir(LIEU_PUSH);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "push_accueil"), "PUSH, rien d'allumé : %s", ui_essai_page());
    lieu_ouvrir(LIEU_SOUND);
    son_regler(R_TONE_ON, 1);
    lieu_ouvrir(LIEU_PUSH);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "push_tone"), "PUSH après avoir poussé : %s", ui_essai_page());

    banc_titre("push_accueil : une prise");
    banc_demarrer();
    banc_prise(210);
    banc_ouvrir("push_accueil");
    banc_attendre(10);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Sample"), "une prise est un sample : %s", ui_essai_lecture(1));
    banc_capture("Push-Off-Take");
}
ESSAI_PAGE("push_accueil", essai)
