// TakoTakt Lab : l'essai de la page play_touch (fiche T19), sur la fausse DS.
// Planche : Cloud-Touch.
//
// Le stylet promène le nuage sans toucher aux réglages ; levé, tout revient,
// sauf sous FREEZE ; A et la croix font de même ; START lâche la note, puis
// lance la phrase ; quitter la page rend tout.

#include <string.h>

#include "banc.h"
#include "cloud_essai.h"
#include "modele/phrase.h"
#include "moteur/jeu.h"

// Le point de la planche, et celui d'où l'on part.
#define X1 157
#define Y1 65

static void glisser_la(void)
{
    banc_poser(98, 100);
    for (int i = 1; i <= 16; i++)
        banc_poser(98 + (X1 - 98) * i / 16, 100 + (Y1 - 100) * i / 16);
    banc_attendre(0);
    banc_poser(X1, Y1);
    banc_poser(X1, Y1);
    banc_lever();
    banc_attendre(3);
}

static void essai(void)
{
    banc_titre("play_touch : le nuage sous le stylet");
    banc_demarrer();
    labo_puissance(true);
    cloud_essai_prise();
    son_regler(R_CLOUD_SIZE, 60);
    VERIFIER(banc_ouvrir("play_touch"), "la page ne s'ouvre pas (%s)", ui_essai_page());
    banc_attendre(8);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TOUCH") && !jeu_cloud_etat().tenu, "au repos : %s", ui_essai_lecture(0));
    const son_t avant = *son();

    banc_poser(X1, Y1);
    banc_attendre(3);
    banc_poser(X1, Y1);
    VERIFIER(jeu_cloud_etat().tenu && jeu_cloud_etat().note && labo_voix() >= 1, "posé : pas de note");
    VERIFIER(!strcmp(ui_essai_lecture(1), "62 %"), "la place : %s", ui_essai_lecture(1));
    banc_lever();
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().tenu && !jeu_cloud_etat().note, "sans FREEZE, tout revient");
    VERIFIER(!memcmp(son(), &avant, sizeof(son_t)), "un réglage a changé");

    banc_titre("play_touch : FREEZE, au bouton");
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(jeu_cloud_etat().gele, "pas gelé");
    glisser_la();
    VERIFIER(jeu_cloud_etat().tenu && jeu_cloud_etat().note, "levé sous FREEZE, l'endroit reste");
    VERIFIER(!strcmp(ui_essai_lecture(1), "62 %"), "la place : %s", ui_essai_lecture(1));
    VERIFIER(!memcmp(son(), &avant, sizeof(son_t)), "un réglage a changé");
    banc_attendre(8);
    banc_capture("Cloud-Touch");

    banc_titre("play_touch : A éteint FREEZE");
    banc_touche(KEY_A);
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().gele && !jeu_cloud_etat().tenu && !jeu_cloud_etat().note, "A");

    banc_titre("play_touch : la croix est un stylet");
    banc_tenir(KEY_RIGHT, 2);
    VERIFIER(jeu_cloud_etat().tenu, "la croix ne pose rien");
    const int place = jeu_cloud_etat().place, taille = jeu_cloud_etat().taille;
    banc_tenir(KEY_RIGHT | KEY_UP, 10);
    VERIFIER(jeu_cloud_etat().place > place && jeu_cloud_etat().taille > taille, "▶ et ▲ : %d puis %d, %d puis %d", place,
             jeu_cloud_etat().place, taille, jeu_cloud_etat().taille);
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().tenu && !jeu_cloud_etat().note, "lâchée, elle se lève");

    banc_titre("play_touch : START lâche la note, puis lance la phrase");
    banc_touche(KEY_A);
    banc_stylet(X1, Y1);
    VERIFIER(jeu_cloud_etat().note, "pas de note");
    banc_touche(KEY_START);
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().note && jeu_cloud_etat().tenu && !phrase_joue(), "START : note %d, phrase %d",
             jeu_cloud_etat().note, phrase_joue());
    banc_touche(KEY_START);
    VERIFIER(phrase_joue(), "START sans note ne lance pas la phrase");
    banc_touche(KEY_START);

    banc_titre("play_touch : la quitter rend tout");
    banc_stylet(X1, Y1);
    VERIFIER(banc_ouvrir("synth_cloud"), "l'autre page");
    banc_attendre(3);
    VERIFIER(!jeu_cloud_etat().tenu && !jeu_cloud_etat().gele && !jeu_cloud_etat().note, "quittée, tout revient");

    banc_titre("play_touch : la carte (SELECT) lève le stylet");
    banc_ouvrir("play_touch");
    banc_poser(X1, Y1);
    VERIFIER(jeu_cloud_etat().touche, "pas posé");
    banc_image(KEY_SELECT, true, X1, Y1);
    banc_image(0, true, X1, Y1);
    VERIFIER(!jeu_cloud_etat().touche, "la carte l'a gardé posé");
    banc_image(0, false, X1, Y1);
    banc_touche(KEY_SELECT);

    banc_titre("play_touch : la DS joue la prise d'un trait, et le dit");
    banc_demarrer();
    cloud_essai_prise();
    VERIFIER(banc_ouvrir("play_touch"), "la page ne s'ouvre pas");
    for (int i = 0; i < 3; i++)
        banc_poser(X1, Y1);
    VERIFIER(jeu_cloud_etat().note && labo_voix() >= 1, "pas de note sur la DS");
    banc_capture("Cloud-Touch-DS");
    banc_lever();
}
ESSAI_PAGE("play_touch", essai)
