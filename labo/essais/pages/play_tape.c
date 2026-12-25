// TakoTakt Lab : l'essai de la page play_tape (fiche T21), sur la fausse DS.
// Planche : Tape-Play.
//
// Le stylet tient la bande et la vitesse lue le suit ; lâchée, elle reprend la
// sienne ; ses quatre boutons au stylet et aux touches ; la croix la tire ; START
// la lâche, et quitter la page aussi.

#include <stdlib.h>

#include "banc.h"
#include "modele/phrase.h"
#include "modele/type.h"
#include "moteur/bande.h"
#include "moteur/jeu.h"
#include "tape_essai.h"

enum { B_REVERSE, B_HALF, B_BRAKE, B_LOOP };

static int lue(void)
{
    const char *t = ui_essai_lecture(1);
    // Le signe moins est celui de la planche (U+2013), pas le tiret.
    return strncmp(t, "–", 3) == 0 ? -atoi(t + 3) : atoi(t);
}

static void essai(void)
{
    banc_titre("play_tape : la bande sous le stylet");
    banc_demarrer();
    tape_essai_prise();
    VERIFIER(banc_ouvrir("play_tape"), "la page ne s'ouvre pas (%s)", ui_essai_page());
    VERIFIER(!jeu_tape_tient() && !strcmp(ui_essai_lecture(0), "SPEED") && lue() == 100, "au repos : %s %s", ui_essai_lecture(0),
             ui_essai_lecture(1));
    // La tête au quatre dixièmes à la capture : la bande a d'abord joué un moment.
    jeu_tape_poser();
    jeu_tape_lacher();
    banc_attendre(100);
    banc_poser(60, 60);
    VERIFIER(jeu_tape_tient() && labo_voix() == 1 && bande_tenue(), "posé, pas de note : %d voix", labo_voix());
    banc_attendre(1);
    // La surface montre 1,56 s des 2,6 : 3,6 px par image font −140 %.
    int x = 60;
    for (int i = 1; i <= 30; i++)
    {
        x = 60 + i * 18 / 5;
        banc_poser(x, 50);
    }
    VERIFIER(tape_essai_pres(jeu_tape_etat().vitesse, -140, 15), "tirée à droite : %d", jeu_tape_etat().vitesse);
    VERIFIER(tape_essai_pres(lue(), -140, 15), "en haut : %s", ui_essai_lecture(1));
    VERIFIER(!strcmp(ui_essai_lecture(3), "Backwards, faster than"), "les lignes : « %s »", ui_essai_lecture(3));
    banc_capture("Tape-Play");
    banc_poser(x - 40, 50);
    for (int i = 1; i <= 20; i++)
        banc_poser(x - 40 - i * 9 / 5, 50);
    VERIFIER(tape_essai_pres(jeu_tape_etat().vitesse, 70, 10), "tirée à gauche, moitié moins vite : %d", jeu_tape_etat().vitesse);

    banc_titre("play_tape : lâchée, elle revient à sa vitesse");
    for (int i = 0; i < 10; i++)
        banc_poser(x - 76, 50);             // tenue sans bouger : elle ne file pas
    VERIFIER(tape_essai_pres(jeu_tape_etat().vitesse, 0, 4), "tenue : %d", jeu_tape_etat().vitesse);
    banc_lever();
    VERIFIER(!bande_tenue(), "toujours tenue");
    banc_attendre(60);
    VERIFIER(tape_essai_pres(lue(), 100, 4) && jeu_tape_tient(), "à SPIN + : %s", ui_essai_lecture(1));

    banc_titre("play_tape : les boutons, au stylet");
    banc_toucher(CIBLE_BOUTON, B_REVERSE);
    VERIFIER(jeu_tape_etat().envers, "REVERSE");
    banc_toucher(CIBLE_BOUTON, B_REVERSE);
    VERIFIER(!jeu_tape_etat().envers, "REVERSE de nouveau");
    banc_toucher(CIBLE_BOUTON, B_HALF);
    VERIFIER(jeu_tape_etat().demi, "HALF");
    banc_toucher(CIBLE_BOUTON, B_HALF);
    int bx, by;
    VERIFIER(kit_centre(CIBLE_BOUTON, B_BRAKE, &bx, &by), "BRAKE n'est pas là");
    banc_poser(bx, by);
    banc_attendre(0);
    banc_poser(bx, by);
    VERIFIER(jeu_tape_etat().frein, "BRAKE tenu");
    for (int i = 0; i < 60; i++)
        banc_poser(bx, by);
    VERIFIER(tape_essai_pres(lue(), 0, 3) && !strcmp(ui_essai_lecture(3), "Braked: the tape has"), "freinée : %s", ui_essai_lecture(1));
    banc_lever();
    VERIFIER(!jeu_tape_etat().frein, "BRAKE lâché");
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_ON, "la boucle");
    banc_toucher(CIBLE_BOUTON, B_LOOP);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF, "LOOP ne l'a pas ôtée");
    banc_toucher(CIBLE_BOUTON, B_LOOP);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_ON, "LOOP ne l'a pas remise");

    banc_titre("play_tape : les boutons, aux touches");
    banc_attendre(30);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(jeu_tape_etat().envers, "A sur REVERSE");
    banc_touche(KEY_A);
    VERIFIER(!jeu_tape_etat().envers, "A de nouveau");
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(jeu_tape_etat().demi, "A sur HALF");
    banc_touche(KEY_A);
    banc_touche(KEY_RIGHT);
    banc_tenir(KEY_A, 5);
    VERIFIER(jeu_tape_etat().frein, "A tenu sur BRAKE");
    banc_attendre(2);
    VERIFIER(!jeu_tape_etat().frein, "A lâché");
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF, "A sur LOOP");
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_ON, "A de nouveau sur LOOP");

    banc_titre("play_tape : la croix tire la bande");
    banc_tenir(KEY_UP, 40);
    VERIFIER(bande_tenue() && tape_essai_pres(jeu_tape_etat().vitesse, 200, 12), "▲ : %d", jeu_tape_etat().vitesse);
    banc_tenir(KEY_DOWN, 40);
    VERIFIER(tape_essai_pres(jeu_tape_etat().vitesse, -100, 8), "▼ : %d", jeu_tape_etat().vitesse);
    banc_attendre(60);
    VERIFIER(!bande_tenue() && tape_essai_pres(jeu_tape_etat().vitesse, 100, 4), "lâchée : %d", jeu_tape_etat().vitesse);

    banc_titre("play_tape : START lâche la bande, puis lance la phrase");
    banc_touche(KEY_START);
    banc_attendre(60);
    VERIFIER(!jeu_tape_tient() && !phrase_joue() && labo_voix() == 0, "tient %d, phrase %d, %d voix", jeu_tape_tient(), phrase_joue(),
             labo_voix());
    banc_touche(KEY_START);
    VERIFIER(phrase_joue(), "START sans bande tenue ne lance pas la phrase");
    banc_touche(KEY_START);

    banc_titre("play_tape : la quitter lâche tout");
    banc_stylet(60, 60);
    banc_toucher(CIBLE_BOUTON, B_REVERSE);
    VERIFIER(jeu_tape_tient() && jeu_tape_etat().envers, "rien à lâcher");
    banc_ouvrir("synth_tape");
    banc_attendre(90);
    VERIFIER(!jeu_tape_tient() && labo_voix() == 0, "la note sonne encore : %d voix", labo_voix());
    VERIFIER(jeu_tape_etat().envers, "REVERSE ne s'oublie pas en changeant de page");
    jeu_tape_renverser();

    banc_titre("play_tape : la carte (SELECT) lève le stylet de la bande");
    banc_ouvrir("play_tape");
    banc_poser(60, 60);
    VERIFIER(bande_tenue(), "pas posée");
    banc_image(KEY_SELECT, true, 60, 60);
    VERIFIER(!bande_tenue(), "la carte l'a gardée tenue");
    banc_image(0, false, 60, 60);
    banc_touche(KEY_SELECT);
}
ESSAI_PAGE("play_tape", essai)
