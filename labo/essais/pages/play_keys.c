// TakoTakt Lab : l'essai de la page play_keys (fiche L16), sur la fausse DS.
//
// Planche : Play-Keys. Le clavier au stylet (les blanches, les noires, la force
// d'après la hauteur, le glissé), OCTAVE et HOLD au stylet et aux touches.

#include "banc.h"
#include "coeur/synthe.h"
#include "modele/phrase.h"

#define BLANCHE_X(w) (9 + (w) * 17 + 8)
#define NOIRE_X(w) (9 + ((w) + 1) * 17)         // la noire après la blanche w
#define BAS_Y 140                               // dans le bas d'une blanche
#define NOIRE_Y 90

static int derniere_vel[128], tenu_[128];

static void espion(int quoi, int piste, int note, int velocite)
{
    (void)piste;
    if (quoi == ESPION_ON)
    {
        derniere_vel[note] = velocite;
        tenu_[note] = 1;
    }
    else if (quoi == ESPION_OFF)
    {
        tenu_[note] = 0;
    }
}

static int nb_tenues(void)
{
    int n = 0;
    for (int i = 0; i < 128; i++)
        n += tenu_[i];
    return n;
}

static void repartir(void)
{
    clavier_tout_lacher();
    banc_demarrer();
    memset(tenu_, 0, sizeof(tenu_));
    memset(derniere_vel, 0, sizeof(derniere_vel));
    banc_ouvrir("play_keys");
}

static void essai_touches(void)
{
    banc_titre("play_keys : les touches au stylet, la force, le glissé");
    repartir();
    // La blanche 0 est C3 ; la 5 est La3 ; la 13 est Si4.
    banc_poser(BLANCHE_X(0), BAS_Y);
    VERIFIER(tenu_[60] && nb_tenues() == 1 && clavier_tenue(60), "C3 posé");
    banc_lever();
    VERIFIER(nb_tenues() == 0, "levé : %d notes", nb_tenues());
    banc_stylet(BLANCHE_X(13), BAS_Y);
    VERIFIER(derniere_vel[83] > 0, "B4, la dernière");
    // Les noires : après Do, Do# ; après Si il n'y en a pas.
    banc_poser(NOIRE_X(0), NOIRE_Y);
    VERIFIER(tenu_[61] && nb_tenues() == 1, "C#3");
    banc_lever();
    banc_poser(NOIRE_X(12), NOIRE_Y);
    VERIFIER(tenu_[82] && nb_tenues() == 1, "A#4");
    banc_lever();
    banc_poser(NOIRE_X(2), NOIRE_Y);                  // entre Mi et Fa : pas de noire
    VERIFIER(nb_tenues() == 1 && (tenu_[64] || tenu_[65]), "%d notes entre Mi et Fa", nb_tenues());
    banc_lever();
    // Sous les noires, à leur place : la blanche.
    banc_poser(NOIRE_X(0) - 3, BAS_Y);
    VERIFIER(tenu_[60] && !tenu_[61], "sous la noire : Do");
    banc_lever();

    // Plus haut sur la touche, plus fort.
    int v[3];
    static const int Y[3] = { 60, 105, 154 };
    for (int i = 0; i < 3; i++)
    {
        banc_stylet(BLANCHE_X(7), Y[i]);
        v[i] = derniere_vel[72];
    }
    VERIFIER(v[0] > v[1] && v[1] > v[2] && v[0] >= 120 && v[2] <= 40, "les forces %d, %d, %d", v[0], v[1], v[2]);
    banc_stylet(NOIRE_X(0), 58);
    int haute = derniere_vel[61];
    banc_stylet(NOIRE_X(0), 117);
    VERIFIER(haute >= 120 && derniere_vel[61] <= 40, "les noires ont leur échelle : %d et %d", haute, derniere_vel[61]);

    // Le glissé : de Do à Ré, puis à Do#, sans note qui reste.
    banc_poser(BLANCHE_X(0), BAS_Y);
    banc_image(0, true, BLANCHE_X(1), BAS_Y);
    VERIFIER(tenu_[62] && !tenu_[60] && nb_tenues() == 1, "glissé à Ré");
    banc_image(0, true, NOIRE_X(0), NOIRE_Y);
    VERIFIER(tenu_[61] && nb_tenues() == 1, "glissé à Do#");
    banc_lever();
    VERIFIER(nb_tenues() == 0, "levé : %d notes", nb_tenues());

    banc_titre("play_keys : la page quittée, le stylet posé : la note ne reste pas");
    banc_poser(BLANCHE_X(3), BAS_Y);
    VERIFIER(nb_tenues() == 1, "posé");
    banc_image(KEY_SELECT, true, BLANCHE_X(3), BAS_Y);
    VERIFIER(nb_tenues() == 0, "SELECT : %d notes", nb_tenues());
    banc_image(0, false, 0, 0);
}

static void essai_octave(void)
{
    banc_titre("play_keys : OCTAVE au stylet et à la croix, bornée de 1 à 5");
    repartir();
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == 3, "au départ");
    VERIFIER(banc_toucher(CIBLE_BOUTON, 1) && son_valeur(R_PLAY_OCTAVE) == 4, "+ : %d", son_valeur(R_PLAY_OCTAVE));
    VERIFIER(banc_toucher(CIBLE_BOUTON, 0) && son_valeur(R_PLAY_OCTAVE) == 3, "– : %d", son_valeur(R_PLAY_OCTAVE));
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == 5 && !banc_presente(CIBLE_BOUTON, 1), "à droite : %d", son_valeur(R_PLAY_OCTAVE));
    banc_stylet(BLANCHE_X(0), BAS_Y);
    VERIFIER(derniere_vel[84] > 0, "à 5, la première blanche est C5");
    for (int i = 0; i < 6; i++)
        banc_touche(KEY_LEFT);
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == 1 && !banc_presente(CIBLE_BOUTON, 0), "à gauche : %d", son_valeur(R_PLAY_OCTAVE));
    banc_stylet(BLANCHE_X(0), BAS_Y);
    VERIFIER(derniere_vel[36] > 0, "à 1, la première blanche est C1");
    VERIFIER(banc_toucher(CIBLE_BOUTON, 1) && son_valeur(R_PLAY_OCTAVE) == 2, "+ depuis 1");
}

static void essai_hold(void)
{
    banc_titre("play_keys : HOLD au stylet et à A ; les notes gardées, en haut ; la planche");
    repartir();
    VERIFIER(!strcmp(ui_essai_lecture(0), "KEYS") && !strcmp(ui_essai_lecture(1), "–")
             && !strcmp(ui_essai_lecture(3), "Higher on a key is") && !strcmp(ui_essai_lecture(5), "the notes down."),
             "en haut : %s %s / %s", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(banc_toucher(CIBLE_BOUTON, 2) && son_valeur(R_PLAY_HOLD) == 1, "HOLD au stylet");
    banc_stylet(BLANCHE_X(5), BAS_Y);
    banc_stylet(BLANCHE_X(7), BAS_Y);
    banc_stylet(BLANCHE_X(9), BAS_Y);
    VERIFIER(nb_tenues() == 3 && tenu_[69] && tenu_[72] && tenu_[76], "%d notes gardées", nb_tenues());
    VERIFIER(!strcmp(ui_essai_lecture(1), "A3 · C4 · E4"), "en haut : %s", ui_essai_lecture(1));
    banc_attendre(20);
    banc_capture("Play-Keys");
    banc_stylet(BLANCHE_X(10), BAS_Y);
    VERIFIER(!strcmp(ui_essai_lecture(1), "A3 · C4 · E4 +1"), "quatre notes : %s", ui_essai_lecture(1));
    // Une noire gardée, et vue gardée.
    banc_stylet(NOIRE_X(0), NOIRE_Y);
    VERIFIER(clavier_tenue(61), "C#3 gardé");
    banc_capture("Play-Keys-noire");
    banc_stylet(NOIRE_X(0), NOIRE_Y);
    banc_stylet(BLANCHE_X(10), BAS_Y);
    VERIFIER(nb_tenues() == 3, "retouchées, lâchées : %d", nb_tenues());
    // Les notes gardées restent d'une page à l'autre : on règle pendant qu'elles sonnent.
    banc_ouvrir("synth_filter");
    banc_attendre(5);
    VERIFIER(nb_tenues() == 3, "sur une autre page : %d notes", nb_tenues());
    banc_ouvrir("play_keys");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_PLAY_HOLD) == 0 && nb_tenues() == 0 && !strcmp(ui_essai_lecture(1), "–"),
             "A éteint HOLD et lâche : %d notes, %s", nb_tenues(), ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_PLAY_HOLD) == 1, "A rallume HOLD");
    banc_toucher(CIBLE_BOUTON, 2);
    VERIFIER(son_valeur(R_PLAY_HOLD) == 0, "HOLD au stylet l'éteint");
}

static void essai(void)
{
    banc_titre("play_keys");
    synthe_espion = espion;
    essai_touches();
    essai_octave();
    essai_hold();
    synthe_espion = NULL;
    clavier_tout_lacher();
}
ESSAI_PAGE("play_keys", essai)
