// TakoTakt Lab : l'essai de la page record (fiche L19), sur la fausse DS.
//
// Planches : Record-Ready, Record-Recording, Record-Take, Record-Too-Loud. Le
// son vient du faux micro (faux_micro.h) : 0,3 s après le bouton, une voix de
// 1,8 s. Le parcours entier, puis chaque geste au stylet et aux touches.

#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe.h"
#include "faux_micro.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

// Les mêmes que dans la page : le bouton tenu, BACK, AGAIN, KEEP.
enum { B_MICRO, B_RETOUR, B_ENCORE, B_GARDER };

#define IMAGES_PRISE 156        // 2,6 s tenues : la voix finit à 2,1 s

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static bool en_haut(const char *nom, const char *valeur)
{
    return !strcmp(ui_essai_lecture(0), nom) && !strcmp(ui_essai_lecture(1), valeur);
}

static bool case_la(int place)
{
    return banc_presente(CIBLE_CASE, place);
}

// La couleur d'un point de l'écran du bas.
static couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

static bool centre(int id, int *x, int *y)
{
    bool la = kit_centre(CIBLE_BOUTON, id, x, y);
    VERIFIER(la, "le bouton %d n'est pas là", id);
    return la;
}

// Attendre la fin du traitement : la prise, ses deux boutons.
static void attendre_la_prise(void)
{
    for (int i = 0; i < 120 && !banc_presente(CIBLE_BOUTON, B_ENCORE); i++)
        banc_attendre(1);
}

// Le bouton tenu au stylet tant d'images, lâché : la prise arrive.
static void prendre_au_stylet(int images)
{
    int x, y;
    if (!centre(B_MICRO, &x, &y))
        return;
    banc_poser(x, y);
    for (int i = 1; i < images; i++)
        banc_poser(x, y);
    banc_lever();
    attendre_la_prise();
}

static void repartir(faux_son_t son)
{
    banc_demarrer();
    faux_micro_gain(true);
    faux_micro_son(son);
    VERIFIER(banc_ouvrir("record"), "la page ne s'ouvre pas");
}

// Les traits blancs de la jauge du haut, en pixels.
static int jauge_du_haut(void)
{
    int n = 0;
    for (int x = 200; x < 248; x++)
        n += (dessin_image(HAUT)[183 * LARGEUR + x] | 0x8000) == K_BLANC;
    return n;
}

static void essai_pret(void)
{
    banc_titre("record : prête, le micro ouvert, le Lab muet, la phrase arrêtée");
    banc_demarrer();
    faux_micro_gain(true);
    faux_micro_son(FAUX_VOIX);
    banc_touche(KEY_START);
    VERIFIER(phrase_joue() && !labo_est_muet(), "la phrase joue avant la page");
    VERIFIER(banc_ouvrir("record"), "la page ne s'ouvre pas");
    VERIFIER(micro_ouvert() && labo_est_muet() && !phrase_joue(), "micro ouvert %d, muet %d, phrase %d", micro_ouvert(),
             labo_est_muet(), phrase_joue());
    VERIFIER(banc_presente(CIBLE_BOUTON, B_MICRO) && banc_presente(CIBLE_BOUTON, B_RETOUR) && case_la(0) && case_la(1)
                 && case_la(2),
             "le bouton, BACK et les trois cases");
    VERIFIER(!strcmp(haut_vue_nom(), "prise"), "la vue : %s", haut_vue_nom());
    banc_attendre(40);
    VERIFIER(!strcmp(ui_essai_lecture(0), "LEVEL") && !strcmp(ui_essai_lecture(2), "dB")
                 && !strncmp(ui_essai_lecture(1), "–", 3) && !strcmp(ui_essai_lecture(3), "Sing, speak, hit"),
             "en haut : %s, %s %s, « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2), ui_essai_lecture(3));
    VERIFIER(page_focus() < 0, "à l'arrivée, aucune case n'a le cadre : %d", page_focus());
    banc_capture("Record-Ready");
    // Le bouton de lecture : la phrase ne s'entend pas, elle s'arrête aussitôt.
    banc_toucher(CIBLE_LECTURE, 0);
    VERIFIER(!phrase_joue(), "la phrase ne reste pas lancée");
    banc_touche(KEY_START);
    banc_tenir(KEY_Y, 3);
    banc_attendre(2);
    VERIFIER(!phrase_joue() && !phrase_essai_tenu() && labo_voix() == 0, "ni START, ni Y : %d voix", labo_voix());

    // Les réglages du micro, au stylet : toucher donne le choix suivant.
    banc_toucher(CIBLE_CASE, 0);
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 2, "LENGTH : %d", son_valeur(R_MICRO_LENGTH));
    VERIFIER(en_haut("TAKE LENGTH", "8") && !strcmp(ui_essai_lecture(2), "s"), "le réglage touché en haut : %s %s", ui_essai_lecture(0), ui_essai_lecture(1));
    banc_toucher(CIBLE_CASE, 2);
    VERIFIER(son_valeur(R_MICRO_GAIN) == 2 && micro_gain() == 2, "GAIN : %d, le micro %d", son_valeur(R_MICRO_GAIN),
             micro_gain());
    banc_toucher(CIBLE_CASE, 1);
    VERIFIER(son_valeur(R_MICRO_START) == MICRO_SOUND, "START : %d", son_valeur(R_MICRO_START));
    banc_toucher(CIBLE_CASE, 1);
    banc_attendre(100);
    VERIFIER(!strcmp(ui_essai_lecture(0), "LEVEL"), "LEVEL revient : %s", ui_essai_lecture(0));
    // Aux touches : ← → la case, ↑ ↓ sa valeur (A enregistre).
    page_focus_lever();
    banc_attendre(100);
    int longueur = son_valeur(R_MICRO_LENGTH);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 0 && son_valeur(R_MICRO_LENGTH) == longueur && !strcmp(ui_essai_lecture(0), "TAKE LENGTH"),
             "la croix pose le cadre, sans rien régler : %d, « %s »", page_focus(), ui_essai_lecture(0));
    banc_touche(KEY_DOWN);
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 1, "↓ sur LENGTH : %d", son_valeur(R_MICRO_LENGTH));
    banc_touche(KEY_RIGHT);
    VERIFIER(page_focus() == 1, "→ : %d", page_focus());
    VERIFIER(!strcmp(ui_essai_lecture(0), "RECORD START"), "en haut : %s", ui_essai_lecture(0));
    banc_touche(KEY_UP);
    VERIFIER(son_valeur(R_MICRO_START) == MICRO_SOUND, "↑ sur START : %d", son_valeur(R_MICRO_START));
    banc_touche(KEY_UP);
    VERIFIER(son_valeur(R_MICRO_START) == MICRO_SOUND, "↑ au bout : %d", son_valeur(R_MICRO_START));
    banc_touche(KEY_DOWN);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 2 && son_valeur(R_MICRO_GAIN) == 1 && micro_gain() == 1, "↓ sur GAIN : %d, le micro %d",
             son_valeur(R_MICRO_GAIN), micro_gain());
    VERIFIER(micro_capture()->etat == CAPTURE_ECOUTE, "rien ne s'est enregistré");

    // BACK et B reviennent à NEW : le micro fermé, le Lab rouvert.
    banc_toucher(CIBLE_BOUTON, B_RETOUR);
    VERIFIER(page_est("sound_new") && !micro_ouvert() && !labo_est_muet(), "BACK : %s, micro %d, muet %d", ui_essai_page(),
             micro_ouvert(), labo_est_muet());
    banc_ouvrir("record");
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new") && !micro_ouvert() && !labo_est_muet(), "B : %s", ui_essai_page());
    banc_ouvrir("record");
    banc_touche(KEY_SELECT);
    VERIFIER(plan_ouvert() && page_est("record") && micro_ouvert() && labo_est_muet(), "la carte par-dessus : le micro reste ouvert");
    banc_touche(KEY_SELECT);
    banc_touche(KEY_A);
    VERIFIER(ui_essai_lieu() == LIEU_SYNTH && !micro_ouvert() && !labo_est_muet(), "par la carte, on en sort aussi");

    banc_titre("record : un gain qui ne se règle pas, GAIN quitte la page");
    banc_demarrer();
    faux_micro_gain(false);
    banc_ouvrir("record");
    VERIFIER(case_la(0) && case_la(1) && !case_la(2), "les cases : %d %d %d", case_la(0), case_la(1), case_la(2));
    banc_touche(KEY_B);
    faux_micro_gain(true);
}

static void essai_parcours(void)
{
    banc_titre("record : tenir au stylet, lâcher, la prise, KEEP, REC sur cette prise");
    repartir(FAUX_VOIX);
    int x, y;
    centre(B_MICRO, &x, &y);
    banc_poser(x, y);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "le posé enregistre");
    VERIFIER(!case_la(0) && !banc_presente(CIBLE_BOUTON, B_RETOUR), "ni cases ni BACK pendant la prise");
    for (int i = 1; i < 84; i++)
        banc_poser(x, y);
    VERIFIER(!strcmp(ui_essai_lecture(0), "RECORDING") && !strcmp(ui_essai_lecture(1), "1.4") && !strcmp(ui_essai_lecture(2), "s")
                 && !strcmp(ui_essai_lecture(3), "of 4.0 s"),
             "en haut : %s, %s %s, « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2), ui_essai_lecture(3));
    int jauge = jauge_du_haut(), attendue = micro_capture()->crete * 48 / 32767;
    VERIFIER(jauge > 5 && abs(jauge - attendue) <= 1, "la jauge du haut : %d pixels, le micro %d", jauge, attendue);
    VERIFIER(point(MARGE + 10, 116) == K_BLANC && point(MARGE + 200, 116) == K_FILET, "la barre du temps au tiers");
    banc_capture("Record-Recording");
    // Glisser hors du bouton ne l'arrête pas.
    banc_image(0, true, 4, 100);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "glissé hors du bouton, il enregistre encore");
    for (int i = 0; i < IMAGES_PRISE - 86; i++)
        banc_poser(x, y);
    banc_lever();
    attendre_la_prise();
    VERIFIER(!micro_ouvert() && !labo_est_muet(), "la prise finie : micro fermé %d, le Lab revient %d", micro_ouvert(),
             labo_est_muet());
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE) && banc_presente(CIBLE_BOUTON, B_GARDER) && !case_la(0), "AGAIN et KEEP");
    VERIFIER(!strcmp(ui_essai_lecture(0), "TAKE") && !strcmp(ui_essai_lecture(2), "s")
                 && !strncmp(ui_essai_lecture(3), "Peak ", 5) && !strcmp(ui_essai_lecture(4), "full level now."),
             "en haut : %s, %s %s, « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2), ui_essai_lecture(3));
    // La voix dure 1,8 s et la prise 2,6 : le silence est coupé.
    double garde = atof(ui_essai_lecture(1));
    VERIFIER(garde > 1.6 && garde < 2.1, "gardé : %s s", ui_essai_lecture(1));
    banc_attendre(20);
    // En haut, la prise ; le son en cours n'a pas changé.
    int num = 0, k = 0;
    VERIFIER(sscanf(ui_essai_lecture(6), "Take %d · SAMPLE %d K", &num, &k) == 2 && num > 0 && abs(k - (int)(garde * 32.728)) <= 2
                 && !strcmp(son()->nom, "Pad chaud"),
             "la première ligne : « %s », le son : %s", ui_essai_lecture(6), son()->nom);
    banc_capture("Record-Take");

    // Y la joue ; le Lab retrouve son son après.
    const patch_t avant = *synthe_lire_patch(PISTE_LABO);
    banc_tenir(KEY_Y, 1);
    banc_attendre(20);
    int fin;
    const int16_t *e = labo_ecoute(&fin);
    int crete = 0;
    for (int i = 0; i < ECOUTE_TRAMES * 2; i++)
        crete = abs(e[i]) > crete ? abs(e[i]) : crete;
    VERIFIER(labo_voix() > 0 && crete > 3000 && !phrase_essai_tenu(), "Y joue la prise : %d voix, crête %d", labo_voix(), crete);
    banc_tenir(KEY_Y, 1);       // Y relance du début
    banc_attendre(20);
    VERIFIER(labo_voix() == 1, "relancée, une seule voix : %d", labo_voix());
    banc_attendre(200);
    VERIFIER(labo_voix() == 0 && !memcmp(&avant, synthe_lire_patch(PISTE_LABO), sizeof(avant)),
             "la prise finie, le son revient : %d voix", labo_voix());

    // KEEP : la question (L15 ; d'ici là elle laisse passer), la prise gardée, REC.
    uint32_t nb_avant = 0;
    son_regler(R_PLAY_TEMPO, 77);
    VERIFIER(prise_gardee(&nb_avant) == NULL || !prise_de(son()), "rien de gardé avant");
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(20);
    uint32_t nb = 0;
    VERIFIER(page_est("synth_rec"), "REC s'ouvre : %s", ui_essai_page());
    VERIFIER(son()->source == SOURCE_PRISE && prise_gardee(&nb) && prise_de(son()) && !strncmp(son()->nom, "Take ", 5),
             "le son : %s, source %d, %u trames", son()->nom, son()->source, (unsigned)nb);
    VERIFIER(son_forme(son()) == FORME_PATCH || son_forme(son()) == FORME_SAMPLE, "une forme");
    VERIFIER(nb > 2 * PRISE_FREQ && nb < 3 * PRISE_FREQ, "la prise entière : %u trames", (unsigned)nb);
    VERIFIER(son_valeur(R_REC_END) * PRISE_FREQ / 100 < (int)nb && son_valeur(R_REC_START) > 0, "le silence hors de START et END");
    VERIFIER(son_valeur(R_PLAY_TEMPO) == 77, "le tempo reste : %d", son_valeur(R_PLAY_TEMPO));
    VERIFIER(!son_modifie() && !labo_est_muet() && !micro_ouvert(), "un son neuf, chargé, le Lab ouvert");
    VERIFIER(!strcmp(haut_vue_nom(), "prise") && vue_prise_traits() != NULL, "la vue montre la prise");
}

static void essai_a(void)
{
    banc_titre("record : A tenu enregistre, lâché arrête ; A seul fait KEEP");
    repartir(FAUX_VOIX);
    banc_tenir(KEY_A, 1);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "A posé enregistre");
    banc_tenir(KEY_A, IMAGES_PRISE);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "A tenu");
    banc_attendre(1);
    attendre_la_prise();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_GARDER) && son()->source == SOURCE_OSC, "A lâché : la prise, pas encore gardée");
    banc_attendre(2);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(page_est("synth_rec") && son()->source == SOURCE_PRISE, "A sur la prise : KEEP, %s", ui_essai_page());

    banc_titre("record : le stylet ne coupe pas ce qu'A enregistre, et l'inverse");
    repartir(FAUX_VOIX);
    banc_tenir(KEY_A, 5);
    int x, y;
    centre(B_MICRO, &x, &y);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A, true, x, y);
    banc_image(KEY_A, false, x, y);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "le stylet pendant A ne l'arrête pas");
    banc_tenir(KEY_A, 40);
    banc_attendre(1);
    attendre_la_prise();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE), "A lâché arrête");
    banc_toucher(CIBLE_BOUTON, B_ENCORE);
    centre(B_MICRO, &x, &y);
    banc_poser(x, y);
    banc_image(KEY_A, true, x, y);
    banc_image(0, true, x, y);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "A pendant le stylet ne l'arrête pas");
    for (int i = 0; i < 30; i++)
        banc_poser(x, y);
    banc_lever();
    attendre_la_prise();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE), "le stylet levé arrête");
}

static void essai_fins(void)
{
    banc_titre("record : la prise pleine s'arrête seule, le bouton encore tenu");
    repartir(FAUX_VOIX);
    banc_toucher(CIBLE_CASE, 0);
    banc_toucher(CIBLE_CASE, 0);
    VERIFIER(son_valeur(R_MICRO_LENGTH) == 0, "LENGTH 2 s : %d", son_valeur(R_MICRO_LENGTH));
    int x, y;
    centre(B_MICRO, &x, &y);
    banc_poser(x, y);
    for (int i = 0; i < 200; i++)
        banc_poser(x, y);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE) && banc_presente(CIBLE_BOUTON, B_GARDER), "pleine : la prise, bouton tenu");
    banc_lever();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE), "levé après, rien de plus");

    banc_titre("record : AGAIN, puis un simple toucher n'est pas une prise");
    banc_toucher(CIBLE_BOUTON, B_ENCORE);
    VERIFIER(micro_ouvert() && labo_est_muet() && banc_presente(CIBLE_BOUTON, B_MICRO) && case_la(0), "AGAIN : prête");
    VERIFIER(son_valeur(R_MICRO_GAIN) == 1, "une prise qui n'écrête pas garde son gain : %d", son_valeur(R_MICRO_GAIN));
    centre(B_MICRO, &x, &y);
    banc_stylet(x, y);
    banc_attendre(3);
    VERIFIER(micro_ouvert() && micro_capture()->etat == CAPTURE_ECOUTE && case_la(0), "un toucher : toujours prête, %d",
             micro_capture()->etat);

    banc_titre("record : START Sound attend le premier son ; lâché avant, il l'annule");
    repartir(FAUX_SILENCE);
    banc_toucher(CIBLE_CASE, 1);
    centre(B_MICRO, &x, &y);
    banc_poser(x, y);
    for (int i = 0; i < 40; i++)
        banc_poser(x, y);
    VERIFIER(micro_capture()->etat == CAPTURE_ATTEND, "en attente : %d", micro_capture()->etat);
    VERIFIER(!strcmp(ui_essai_lecture(1), "0.0") && !strcmp(ui_essai_lecture(3), "Waiting for the first"), "en haut : %s, « %s »",
             ui_essai_lecture(1), ui_essai_lecture(3));
    banc_lever();
    banc_attendre(3);
    VERIFIER(micro_ouvert() && case_la(0) && banc_presente(CIBLE_BOUTON, B_MICRO), "annulé : prête");
    repartir(FAUX_VOIX);
    banc_toucher(CIBLE_CASE, 1);
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_GARDER) && !strncmp(ui_essai_lecture(3), "Peak ", 5), "le premier son la lance");
    VERIFIER(atof(ui_essai_lecture(1)) > 1.6, "gardé : %s s", ui_essai_lecture(1));
    // AGAIN, puis le bouton aussitôt : elle entend la même voix, entière.
    banc_toucher(CIBLE_BOUTON, B_ENCORE);
    VERIFIER(!strcmp(ui_essai_lecture(6), "Pad chaud · PATCH"), "la première ligne : « %s »", ui_essai_lecture(6));
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_GARDER) && atof(ui_essai_lecture(1)) > 1.6, "AGAIN : gardé %s s",
             ui_essai_lecture(1));
    banc_touche(KEY_B);
    VERIFIER(!strcmp(ui_essai_lecture(6), "Pad chaud · PATCH"), "sortie : « %s »", ui_essai_lecture(6));
    son_regler(R_MICRO_START, MICRO_HOLD);

    banc_titre("record : rien entendu, AGAIN seul, ni Y ni KEEP");
    repartir(FAUX_SILENCE);
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE) && !banc_presente(CIBLE_BOUTON, B_GARDER), "AGAIN seul");
    VERIFIER(!strcmp(ui_essai_lecture(3), "Only noise came in."), "en haut : « %s »", ui_essai_lecture(3));
    banc_tenir(KEY_Y, 1);
    banc_attendre(2);
    VERIFIER(labo_voix() == 0, "Y ne joue rien");
    banc_capture("Record-Nothing");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(micro_ouvert() && banc_presente(CIBLE_BOUTON, B_MICRO) && son()->source == SOURCE_OSC, "A : AGAIN");
}

static void essai_trop_fort(void)
{
    banc_titre("record : trop forte, AGAIN recommence un cran de GAIN plus bas");
    repartir(FAUX_FORT);
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE) && banc_presente(CIBLE_BOUTON, B_GARDER), "KEEP ANYWAY et AGAIN");
    VERIFIER(en_haut("PEAK", "Clipped"), "en haut : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(kit_cible_pleine() == B_ENCORE, "le bouton plein : %d", kit_cible_pleine());
    banc_attendre(20);
    banc_capture("Record-Too-Loud");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_MICRO) && son_valeur(R_MICRO_GAIN) == 0 && micro_gain() == 0, "GAIN Low : %d",
             son_valeur(R_MICRO_GAIN));
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TAKE") && kit_cible_pleine() == B_GARDER, "au Low, elle passe : %s",
             ui_essai_lecture(0));
    banc_touche(KEY_B);

    banc_titre("record : KEEP ANYWAY la garde quand même");
    repartir(FAUX_FORT);
    son_regler(R_MICRO_GAIN, 1);
    banc_attendre(1);
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(en_haut("PEAK", "Clipped"), "trop forte : %s", ui_essai_lecture(1));
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(5);
    VERIFIER(page_est("synth_rec") && son()->source == SOURCE_PRISE, "gardée : %s", ui_essai_page());
}

// KEEP par-dessus des changements : la question, en haut aussi.
static void essai_question(void)
{
    banc_titre("record : KEEP sur un son modifié, la question parle du son en cours");
    repartir(FAUX_VOIX);
    son_regler(P_COUPURE, 70);
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(!strncmp(ui_essai_lecture(6), "Take ", 5), "la prise : « %s »", ui_essai_lecture(6));
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(3);
    VERIFIER(feuille_ouverte() && en_haut("NOT SAVED", "1 change") && !strcmp(ui_essai_lecture(6), "Pad chaud · EDITED · PATCH"),
             "la question : %s, %s, « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(6));
    banc_touche(KEY_B);
    banc_attendre(2);
    VERIFIER(page_est("record") && en_haut("TAKE", ui_essai_lecture(1)) && !strncmp(ui_essai_lecture(6), "Take ", 5),
             "B : la prise est toujours là, « %s »", ui_essai_lecture(6));
}

static void essai_quitter(void)
{
    banc_titre("record : quitter en prise ne laisse ni micro ni muet, et garde le son d'avant");
    repartir(FAUX_VOIX);
    banc_tenir(KEY_A, 30);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND, "en prise");
    // La carte, A encore tenu : la prise s'arrête là, comme au lâcher.
    banc_tenir(KEY_A | KEY_SELECT, 1);
    banc_tenir(KEY_A, 1);
    VERIFIER(plan_ouvert() && micro_capture()->etat != CAPTURE_PREND, "la prise continue sous la carte");
    banc_attendre(1);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_A);
    VERIFIER(!micro_ouvert() && !labo_est_muet() && son()->source == SOURCE_OSC, "sorti : micro %d, muet %d", micro_ouvert(),
             labo_est_muet());
    VERIFIER(vue_prise_traits() == NULL, "la vue n'a plus la prise abandonnée");
    // Une prise gardée, une autre abandonnée : la vue retrouve la gardée.
    repartir(FAUX_VOIX);
    prendre_au_stylet(IMAGES_PRISE);
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(10);
    uint8_t gardee[PRISE_TRAITS];
    memcpy(gardee, prise_traits(), sizeof(gardee));
    banc_ouvrir("record");
    faux_micro_son(FAUX_FRAPPE);
    prendre_au_stylet(60);
    banc_touche(KEY_B);
    banc_ouvrir("synth_rec");
    banc_attendre(30);
    VERIFIER(prise_de(son()) && vue_prise_traits() && !memcmp(vue_prise_traits(), gardee, sizeof(gardee)),
             "REC montre la prise gardée");
    banc_touche(KEY_B);
}

static void essai(void)
{
    essai_pret();
    essai_parcours();
    essai_a();
    essai_fins();
    essai_trop_fort();
    essai_question();
    essai_quitter();
    banc_demarrer();
}
ESSAI_PAGE("record", essai)
