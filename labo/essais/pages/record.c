// TakoTakt Lab : l'essai de la page record (fiches L19 et T10), sur la fausse DS.
//
// Planches : les neuf …-Record, Types-Heard, Record-Recording, Record-Take,
// Record-Too-Loud. Le son vient du faux micro (faux_micro.h) : 0,3 s après le
// bouton, une voix de 1,8 s, ou six coups. Le parcours entier d'une NOTE, chaque
// geste au stylet et aux touches, puis ce que chaque type change, le clic d'une
// LOOP et ce que le Lab entend. Les types livrés sont dits ici.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe.h"
#include "faux_ds.h"
#include "coeur/commun.h"
#include "faux_micro.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "ui/pages.h"
#include "ui/pages/sound_type.h"
#include "ui/vues/prise.h"

// Les mêmes que dans la page : le bouton tenu, BACK, AGAIN, KEEP.
enum { B_MICRO, B_RETOUR, B_ENCORE, B_GARDER, B_GARDER_AUTRE };
#define BIT(t) (1u << (t))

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
    for (int i = 0; i < 900 && !banc_presente(CIBLE_BOUTON, B_ENCORE); i++)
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

// Le micro réglé pour ce type, comme si on venait de le choisir dans la grille.
static void repartir_pour(int type, faux_son_t son)
{
    banc_demarrer();
    faux_micro_gain(true);
    faux_micro_son(son);
    son_regler(R_MICRO_TYPE, type == TYPE_NOTE ? TYPE_KIT : TYPE_NOTE);
    record_pour(type);
    banc_attendre(2);
    VERIFIER(page_est("record") && son_valeur(R_MICRO_TYPE) == type, "la page ne s'ouvre pas : %s", ui_essai_page());
}

static void repartir(faux_son_t son)
{
    repartir_pour(TYPE_NOTE, son);
}

// La page qui a le premier onglet de SYNTH pour le son en cours : REC, ou celle du type.
static bool page_du_type(void)
{
    const page_t *p[TOUR_MAX];
    return pages_onglet(LIEU_SYNTH, 0, p) > 0 && page() == p[0];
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
    son_regler(R_MICRO_TYPE, TYPE_KIT);
    banc_touche(KEY_START);
    VERIFIER(phrase_joue() && !labo_est_muet(), "la phrase joue avant la page");
    record_pour(TYPE_NOTE);
    banc_attendre(2);
    VERIFIER(micro_ouvert() && labo_est_muet() && !phrase_joue(), "micro ouvert %d, muet %d, phrase %d", micro_ouvert(),
             labo_est_muet(), phrase_joue());
    VERIFIER(banc_presente(CIBLE_BOUTON, B_MICRO) && banc_presente(CIBLE_BOUTON, B_RETOUR) && case_la(0) && case_la(1)
                 && case_la(2) && case_la(3),
             "le bouton, BACK et les quatre cases");
    VERIFIER(!strcmp(haut_vue_nom(), "prise"), "la vue : %s", haut_vue_nom());
    banc_attendre(40);
    VERIFIER(en_haut("NOTE HEARD", "–") && !strcmp(ui_essai_lecture(3), "The Lab listens for one"),
             "du souffle : %s, %s, « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(page_focus() == 3, "à l'arrivée, la croix tient GUIDE : %d", page_focus());
    // Le bouton de lecture : la phrase ne s'entend pas, elle s'arrête aussitôt.
    banc_toucher(CIBLE_LECTURE, 0);
    VERIFIER(!phrase_joue(), "la phrase ne reste pas lancée");
    banc_touche(KEY_START);
    banc_attendre(2);
    VERIFIER(!phrase_joue() && labo_voix() == 0, "START ne lance rien : %d voix", labo_voix());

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
    VERIFIER(!strcmp(ui_essai_lecture(0), "NOTE HEARD"), "la note entendue revient : %s", ui_essai_lecture(0));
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
    banc_touche(KEY_RIGHT);
    int guide = son_valeur(R_MICRO_GUIDE);
    banc_touche(KEY_UP);
    VERIFIER(son_valeur(R_MICRO_GUIDE) == guide + 1 && !strcmp(ui_essai_lecture(0), "GUIDE NOTE"), "↑ sur GUIDE : %d, « %s »",
             son_valeur(R_MICRO_GUIDE), ui_essai_lecture(0));
    banc_touche(KEY_DOWN);
    VERIFIER(micro_capture()->etat == CAPTURE_ECOUTE, "rien ne s'est enregistré");

    // BACK revient à la grille, B à NEW : le micro fermé, le Lab rouvert.
    banc_toucher(CIBLE_BOUTON, B_RETOUR);
    VERIFIER(page_est("sound_type") && !micro_ouvert() && !labo_est_muet(), "BACK : %s, micro %d, muet %d", ui_essai_page(),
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
    VERIFIER(case_la(0) && case_la(1) && case_la(2) && !case_la(3), "les cases : %d %d %d %d", case_la(0), case_la(1), case_la(2),
             case_la(3));
    VERIFIER(page()->cases[2] == R_MICRO_GUIDE && page_focus() == 2, "GUIDE prend la place de GAIN : %d, la croix %d", page()->cases[2],
             page_focus());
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
    VERIFIER(page_du_type() && son_valeur(R_TYPE) == TYPE_NOTE, "la page de NOTE s'ouvre : %s", ui_essai_page());
    VERIFIER(son()->source == SOURCE_PRISE && prise_gardee(&nb) && prise_de(son()) && !strncmp(son()->nom, "Take ", 5),
             "le son : %s, source %d, %u trames", son()->nom, son()->source, (unsigned)nb);
    VERIFIER(son_forme(son()) == FORME_PATCH || son_forme(son()) == FORME_SAMPLE, "une forme");
    VERIFIER(nb > 2 * PRISE_FREQ && nb < 3 * PRISE_FREQ, "la prise entière : %u trames", (unsigned)nb);
    VERIFIER(son_valeur(R_REC_END) * PRISE_FREQ / 100 < (int)nb && son_valeur(R_REC_START) > 0, "le silence hors de START et END");
    VERIFIER(son_valeur(R_PLAY_TEMPO) == 77, "le tempo reste : %d", son_valeur(R_PLAY_TEMPO));
    VERIFIER(!son_modifie() && !labo_est_muet() && !micro_ouvert(), "un son neuf, chargé, le Lab ouvert");
    VERIFIER(!strcmp(haut_vue_nom(), page()->vue) && vue_prise_traits() != NULL, "la vue montre la prise");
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
    VERIFIER(page_du_type() && son()->source == SOURCE_PRISE, "A sur la prise : KEEP, %s", ui_essai_page());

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
    VERIFIER(page_du_type() && son()->source == SOURCE_PRISE, "gardée : %s", ui_essai_page());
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

// ---------------------------------------------------------------------------
// Ce que chaque type change

// Les cases, dans l'ordre de la planche, celle que tient la croix, l'écran du haut.
static void essai_types(void)
{
    static const struct
    {
        int type, tient;
        const char *cases[4], *haut, *consigne;
    } T[NB_TYPES] =
    {
        { TYPE_NOTE, 3, { "4 s", "Hold", "Mid", "A3" }, "NOTE HEARD", "The Lab listens for one" },
        { TYPE_KIT, 0, { "8 s", "Hold", "Mid", NULL }, "LEVEL", "Clap, tap, click: up to" },
        { TYPE_LOOP, 1, { "2", "124", "1 bar", "Mid" }, "TEMPO", "The tempo of PLAY. The" },
        { TYPE_WAVE, 3, { "4 s", "Hold", "Mid", "A3" }, "NOTE HEARD", "One steady note, and a" },
        { TYPE_PLUCK, 1, { "2 s", "Sound", "Low", NULL }, "LEVEL", "Only the first instant" },
        { TYPE_TALK, 1, { "4 s", "Sound", "Mid", NULL }, "LEVEL", "Say it plainly. The Lab" },
        { TYPE_CLOUD, 0, { "8 s", "Hold", "High", NULL }, "LEVEL", "Quiet is fine: a cloud" },
        { TYPE_PAD, 0, { "4 s", "Hold", "Mid", NULL }, "LEVEL", "One second is enough:" },
        { TYPE_TAPE, 0, { "8 s", "Hold", "Mid", NULL }, "LEVEL", "It stays as recorded:" },
    };
    banc_titre("record : la consigne, les cases et leurs valeurs de départ, type par type");
    for (int i = 0; i < NB_TYPES; i++)
    {
        const int t = T[i].type;
        repartir_pour(t, FAUX_CHANT);
        son_regler(R_PLAY_TEMPO, 124);
        son_regler(R_MICRO_BARS, 1);
        son_regler(R_MICRO_COUNT, 1);
        son_regler(R_MICRO_GUIDE, 69);
        banc_attendre(150);             // le micro s'est posé, la voix est là, la case touchée s'est tue
        VERIFIER(page_focus() == T[i].tient, "%s : la croix tient %d", type_mot(t), page_focus());
        for (int k = 0; k < 4; k++)
        {
            VERIFIER(case_la(k) == (T[i].cases[k] != NULL), "%s : la case %d", type_mot(t), k);
            if (!T[i].cases[k])
                continue;
            char texte[TEXTE_CASE];
            const int id = page()->cases[k];
            reglage_texte_case(id, son_valeur(id), texte);
            VERIFIER(!strcmp(texte, T[i].cases[k]), "%s, la case %d : « %s » au lieu de « %s »", type_mot(t), k, texte, T[i].cases[k]);
        }
        VERIFIER(!strcmp(ui_essai_lecture(0), T[i].haut) && !strcmp(ui_essai_lecture(3), T[i].consigne), "%s en haut : %s, « %s »",
                 type_mot(t), ui_essai_lecture(0), ui_essai_lecture(3));
        // La voix est un La3 douze centièmes trop bas.
        int centiemes = 0;
        if (t == TYPE_NOTE || t == TYPE_WAVE)
            VERIFIER(en_haut("NOTE HEARD", "A3") && sscanf(ui_essai_lecture(2), "–%d c", &centiemes) == 1 && abs(centiemes - 12) <= 6,
                     "%s, la note entendue : %s %s", type_mot(t), ui_essai_lecture(1), ui_essai_lecture(2));
        VERIFIER(!strcmp(haut_vue_nom(), t == TYPE_LOOP ? "coupes" : "prise"), "%s : la vue %s", type_mot(t), haut_vue_nom());
        char nom[32];
        snprintf(nom, sizeof(nom), t == TYPE_KIT ? "%s-Record-Ready" : "%s-Record", type_nom(t));
        banc_capture(nom);
        banc_touche(KEY_B);
    }
}

// NOTE : la note entendue pendant qu'on chante, et le guide.
static void essai_guide(void)
{
    banc_titre("record : la note entendue ; Y tenu joue le GUIDE, que le Lab n'entend pas");
    repartir(FAUX_VOIX);
    banc_attendre(40);
    son_regler(R_MICRO_GUIDE, 57);
    banc_attendre(100);
    banc_tenir(KEY_Y, 12);
    int fin, crete = 0;
    const int16_t *e = labo_ecoute(&fin);
    for (int i = 0; i < ECOUTE_TRAMES * 2; i++)
        crete = abs(e[i]) > crete ? abs(e[i]) : crete;
    VERIFIER(labo_voix() > 0 && crete > 2000 && !labo_est_muet(), "le guide sonne : %d voix, crête %d", labo_voix(), crete);
    VERIFIER(en_haut("THE GUIDE", "A2") && !phrase_essai_tenu(), "en haut : %s %s", ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(micro_ouvert() && micro_capture()->etat == CAPTURE_ECOUTE, "le micro reste ouvert");
    banc_attendre(12);
    VERIFIER(labo_voix() == 0 && labo_est_muet() && en_haut("NOTE HEARD", "–"), "lâché : %d voix, muet %d, %s", labo_voix(),
             labo_est_muet(), ui_essai_lecture(0));
    // Celui qui chante sous le guide n'est pas entendu ; il l'est de nouveau après.
    repartir(FAUX_CHANT);
    banc_attendre(150);
    VERIFIER(en_haut("NOTE HEARD", "A3"), "avant le guide : %s", ui_essai_lecture(1));
    son_regler(R_MICRO_GUIDE, 57);
    banc_attendre(100);
    banc_tenir(KEY_Y, 30);
    VERIFIER(en_haut("THE GUIDE", "A2"), "sous le guide : %s %s", ui_essai_lecture(0), ui_essai_lecture(1));
    banc_attendre(3);
    VERIFIER(en_haut("NOTE HEARD", "–"), "à peine lâché : %s", ui_essai_lecture(1));
    banc_attendre(60);
    VERIFIER(en_haut("NOTE HEARD", "A3"), "l'écoute reprend : %s", ui_essai_lecture(1));
    repartir(FAUX_VOIX);
    // Le bouton pendant le guide : il se tait, la prise part.
    int x, y;
    centre(B_MICRO, &x, &y);
    banc_tenir(KEY_Y, 5);
    banc_image(KEY_Y, true, x, y);
    banc_image(KEY_Y, true, x, y);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND && labo_est_muet() && labo_voix() == 0, "le bouton sous le guide : %d, muet %d",
             micro_capture()->etat, labo_est_muet());
    banc_lever();
    // La carte par-dessus, Y lâché dessous : le guide ne reste pas.
    repartir(FAUX_VOIX);
    banc_tenir(KEY_Y, 5);
    banc_tenir(KEY_Y | KEY_SELECT, 1);
    banc_attendre(4);
    VERIFIER(plan_ouvert() && labo_voix() == 0 && labo_est_muet(), "sous la carte : %d voix", labo_voix());
    banc_touche(KEY_SELECT);
    // Quitter Y tenu.
    banc_touche(KEY_B);
    banc_ouvrir("record");
    banc_tenir(KEY_Y, 5);
    banc_tenir(KEY_Y | KEY_B, 1);
    banc_tenir(KEY_Y, 1);
    VERIFIER(page_est("sound_new") && !micro_ouvert() && !labo_est_muet(), "quitté sous le guide : %s", ui_essai_page());
    banc_attendre(60);
    // Un KIT n'a pas de guide.
    repartir_pour(TYPE_KIT, FAUX_VOIX);
    banc_tenir(KEY_Y, 5);
    VERIFIER(labo_voix() == 0 && labo_est_muet(), "KIT : Y ne joue rien");
    banc_attendre(2);
}

static void essai_kit(void)
{
    banc_titre("record : KIT compte les coups pendant la prise, et la garde en KIT");
    repartir_pour(TYPE_KIT, FAUX_COUPS);
    banc_attendre(40);
    int x, y;
    if (!centre(B_MICRO, &x, &y))
        return;
    for (int i = 0; i < 92; i++)        // 1,5 s : quatre coups
        banc_poser(x, y);
    VERIFIER(en_haut("HITS", "4") && !strcmp(ui_essai_lecture(2), "so far") && !strcmp(haut_vue_nom(), "coupes"),
             "en route : %s %s %s, la vue %s", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2), haut_vue_nom());
    banc_attendre(0);
    banc_capture("Kit-Record");
    for (int i = 0; i < 64; i++)
        banc_poser(x, y);
    VERIFIER(en_haut("HITS", "6"), "à la fin : %s", ui_essai_lecture(1));
    banc_lever();
    attendre_la_prise();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_GARDER) && !banc_presente(CIBLE_BOUTON, B_GARDER_AUTRE), "un KIT demandé, un KIT entendu : KEEP");
    VERIFIER(!strcmp(haut_vue_nom(), "coupes"), "la prise et ses coups : %s", haut_vue_nom());
    banc_attendre(4);
    banc_capture("Kit-Record-Take");
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(4);
    uint32_t bords[TRANCHES_MAX + 1];
    VERIFIER(page_du_type() && son_valeur(R_TYPE) == TYPE_KIT && type_choisi(son()) && son_valeur(R_REC_LOOP) == REC_LOOP_OFF,
             "gardée : type %d, %s", son_valeur(R_TYPE), ui_essai_page());
    VERIFIER(prise_tranches(bords) == 6 && son_valeur(R_SLICE_COUNT) == 6, "%d tranches, COUNT %d", prise_tranches(bords),
             son_valeur(R_SLICE_COUNT));
    VERIFIER(!son_modifie(), "un son neuf");
}

// ---------------------------------------------------------------------------
// LOOP

// Attendre que la prise parte ; rend les images attendues.
static int attendre_que_ca_prenne(void)
{
    int i = 0;
    for (; i < 600 && micro_capture()->etat != CAPTURE_PREND; i++)
        banc_attendre(1);
    return i;
}

// La première trame de la prise gardée où le coup s'entend.
static uint32_t attaque(void)
{
    uint32_t nb = 0, i = 0;
    const int16_t *pcm = prise_gardee(&nb);
    while (i < nb && abs(pcm[i]) < 6000)
        i++;
    return i;
}

// Le décompte s'entend, micro ouvert et Lab muet : ce qui sort du Lab, image par image.
static void essai_clics(void)
{
    banc_titre("record : LOOP, huit clics sur leurs temps, puis plus un son pendant la prise");
    repartir_pour(TYPE_LOOP, FAUX_SILENCE);
    son_regler(R_PLAY_TEMPO, 124);
    son_regler(R_MICRO_BARS, 1);
    son_regler(R_MICRO_COUNT, 2);
    banc_attendre(20);
    const double temps = 60.0 * HORLOGE_BUS / TOPS_PAR_TRAME / 124;
    static int16_t s[2 * 546];
    uint32_t trame = 0, places[32], muette = 1000;
    int n = 0, passages[32] = { 0 }, avant = 0, en_prise = 0, apres = 0;
    banc_tenir(KEY_A, 1);
    for (int i = 0; i < 900 && micro_ouvert(); i++)
    {
        const bool prend = micro_capture()->etat == CAPTURE_PREND;
        faux_entrees(0, false, 0, 0);
        labo_rendre(s, 546);
        for (int k = 0; k < 546; k++, trame++)
        {
            const int v = s[2 * k];
            if (v && muette > 300 && n < 32)
            {
                places[n++] = trame;
                apres += prend && en_prise > 6;     // (la capture part un dixième de seconde avant le premier temps)
            }
            if (v && n)
                passages[n - 1] += (v < 0) != (avant < 0);
            muette = v ? 0 : muette + 1;
            avant = v;
        }
        en_prise += prend;
        faux_temps(16667);
        ui_tache();
    }
    VERIFIER(n == 8 && apres == 0, "%d clics, %d pendant la prise", n, apres);
    for (int i = 0; i < n && i < 8; i++)
    {
        const double ecart = (double)places[i] - (double)places[0] - i * temps;
        VERIFIER(fabs(ecart) <= 546, "le clic %d est à %.0f trames de son temps", i + 1, ecart);
        VERIFIER((passages[i] > 45) == (i % 4 == 0), "le clic %d : %d passages par zéro (le premier temps est plus aigu)", i + 1, passages[i]);
    }
    VERIFIER(en_prise > 230 && en_prise < 250, "la prise dure %d images", en_prise);
    banc_attendre(2);
    attendre_la_prise();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE), "elle s'arrête seule");
}

static void essai_boucle(bool forte)
{
    banc_titre(forte ? "record : LOOP au clic, sur l'iPhone" : "record : LOOP, quatre clics, deux mesures à 124, à la trame");
    repartir_pour(TYPE_LOOP, FAUX_FRAPPE);
    if (forte)
    {
        labo_puissance(true);
        banc_ouvrir("record");
    }
    son_regler(R_PLAY_TEMPO, 124);
    son_regler(R_MICRO_BARS, 1);
    son_regler(R_MICRO_COUNT, 1);
    banc_attendre(40);
    int x, y;
    if (!centre(B_MICRO, &x, &y))
        return;
    const uint32_t t0 = labo_trames_sorties();
    // Un toucher suffit : lever le stylet n'arrête rien.
    banc_poser(x, y);
    banc_lever();
    VERIFIER(micro_capture()->etat == CAPTURE_ECOUTE && !case_la(0) && !strcmp(ui_essai_lecture(0), "COUNT IN"),
             "le décompte : %s", ui_essai_lecture(0));
    const double temps = 60.0 * HORLOGE_BUS / TOPS_PAR_TRAME / 124;
    VERIFIER(labo_est_muet() && micro_ouvert(), "muet %d", labo_est_muet());
    banc_attendre(40);
    VERIFIER(en_haut("COUNT IN", "2") && !strcmp(ui_essai_lecture(2), "of 4"), "au deuxième temps : %s %s", ui_essai_lecture(1),
             ui_essai_lecture(2));
    banc_capture(forte ? "Loop-Record-Count-Forte" : "Loop-Record-Count");
    attendre_que_ca_prenne();
    const uint32_t t1 = labo_trames_sorties();
    VERIFIER(fabs((double)(t1 - t0) - 4 * temps) < 3400, "la prise part %.0f trames du son après le bouton (quatre temps : %.0f)",
             (double)(t1 - t0), 4 * temps);
    banc_attendre(60);
    VERIFIER(en_haut("BAR", "1") && !strcmp(ui_essai_lecture(2), "of 2"), "en cours : %s %s %s", ui_essai_lecture(0), ui_essai_lecture(1),
             ui_essai_lecture(2));
    banc_attendre(80);
    VERIFIER(en_haut("BAR", "2"), "à la seconde mesure : %s", ui_essai_lecture(1));
    banc_capture(forte ? "Loop-Record-Taking-Forte" : "Loop-Record-Taking");
    attendre_la_prise();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_GARDER) && !micro_ouvert(), "elle s'arrête seule");
    banc_attendre(4);
    banc_capture(forte ? "Loop-Record-Take-Forte" : "Loop-Record-Take");
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(4);
    uint32_t nb = 0, milli = 0;
    uint16_t noires = 0;
    prise_gardee(&nb);
    const uint32_t voulu = (uint32_t)lround(8 * 60.0 * HORLOGE_BUS / (forte ? 1024 : 2048) / 124);
    VERIFIER(nb == voulu, "deux mesures à 124 : %u trames au lieu de %u", (unsigned)nb, (unsigned)voulu);
    VERIFIER(son_valeur(R_REC_START) == 0 && son_valeur(R_REC_END) == son_max(son(), R_REC_END) && son_valeur(R_REC_LOOP) == REC_LOOP_OFF,
             "entière : START %d, END %d, LOOP %d", son_valeur(R_REC_START), son_valeur(R_REC_END), son_valeur(R_REC_LOOP));
    VERIFIER(son_valeur(R_TYPE) == TYPE_LOOP && son_valeur(R_LOOP_TEMPO) == 1240 && son_valeur(R_LOOP_BARS) == 1 && page_du_type(),
             "LOOP : type %d, TEMPO %d, BARS %d", son_valeur(R_TYPE), son_valeur(R_LOOP_TEMPO), son_valeur(R_LOOP_BARS));
    VERIFIER(prise_tempo(&milli, &noires) && milli == 124000 && noires == 8, "le tempo de la prise : %u, %u temps", (unsigned)milli, noires);
    // Où tombe le premier temps : là où on l'entend. Le coup du faux micro est à 0,3 s
    // du départ de la capture ; la prise, elle, commence quatre temps et 39 ms après le bouton.
    const double avance = (4 * temps + 1280 - (double)(t1 - t0)) / (forte ? 1 : 2);
    const double coup = 0.3 * prise_freq() - avance;
    VERIFIER(fabs((double)attaque() - coup) < 0.02 * prise_freq(), "le coup est à %u, attendu à %.0f", (unsigned)attaque(), coup);
    labo_puissance(false);
}

static void essai_boucle_annulee(void)
{
    banc_titre("record : LOOP s'annule, au décompte et pendant la prise ; sans décompte ; trop longue");
    repartir_pour(TYPE_LOOP, FAUX_VOIX);
    son_regler(R_PLAY_TEMPO, 124);
    son_regler(R_MICRO_BARS, 1);
    son_regler(R_MICRO_COUNT, 1);
    banc_attendre(4);
    banc_touche(KEY_A);
    banc_attendre(20);
    VERIFIER(!strcmp(ui_essai_lecture(0), "COUNT IN"), "A lance le décompte : %s", ui_essai_lecture(0));
    banc_touche(KEY_A);
    VERIFIER(case_la(0) && micro_ouvert() && micro_capture()->etat == CAPTURE_ECOUTE, "A de nouveau l'annule");
    banc_toucher(CIBLE_BOUTON, B_MICRO);
    attendre_que_ca_prenne();
    banc_attendre(20);
    banc_toucher(CIBLE_BOUTON, B_MICRO);
    VERIFIER(case_la(0) && micro_capture()->etat == CAPTURE_ECOUTE, "le stylet annule la prise en route");
    banc_attendre(300);
    VERIFIER(case_la(0) && !banc_presente(CIBLE_BOUTON, B_ENCORE), "rien ne repart");
    // Sans décompte : tout de suite.
    son_regler(R_MICRO_COUNT, 0);
    banc_attendre(2);
    banc_touche(KEY_A);
    VERIFIER(micro_capture()->etat == CAPTURE_PREND && en_haut("BAR", "1"), "COUNT IN à Off : %s", ui_essai_lecture(0));
    attendre_la_prise();
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(4);
    uint32_t nb = 0;
    prise_gardee(&nb);
    VERIFIER(nb == (uint32_t)lround(8 * 60.0 * HORLOGE_BUS / 2048 / 124), "la même longueur : %u", (unsigned)nb);
    // Deux mesures à 60 : huit secondes justes, tout ce que la DS prend.
    repartir_pour(TYPE_LOOP, FAUX_VOIX);
    son_regler(R_MICRO_COUNT, 1);
    son_regler(R_PLAY_TEMPO, 60);
    banc_attendre(2);
    banc_touche(KEY_A);
    attendre_la_prise();
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(4);
    prise_gardee(&nb);
    VERIFIER(nb == prise_gardee_max() && son_valeur(R_TYPE) == TYPE_LOOP, "deux mesures à 60 : %u trames", (unsigned)nb);
    // Plus long : elle le dit, et rien ne part.
    repartir_pour(TYPE_LOOP, FAUX_VOIX);
    son_regler(R_PLAY_TEMPO, 124);
    son_regler(R_MICRO_BARS, 3);
    banc_attendre(100);
    banc_capture("Loop-Record-Too-Long");
    banc_touche(KEY_A);
    banc_attendre(10);
    VERIFIER(case_la(0) && micro_capture()->etat == CAPTURE_ECOUTE, "huit mesures à 124 : rien ne part");
    son_regler(R_MICRO_BARS, 1);
    // La page quittée au décompte : ni micro, ni prise plus tard.
    banc_attendre(2);
    banc_touche(KEY_A);
    banc_attendre(10);
    banc_touche(KEY_B);
    banc_attendre(200);
    VERIFIER(page_est("sound_new") && !micro_ouvert() && !labo_est_muet(), "quittée au décompte : %s", ui_essai_page());
}

// ---------------------------------------------------------------------------
// Ce que le Lab entend

static void prendre_six_coups(int type)
{
    repartir_pour(type, FAUX_COUPS);
    banc_attendre(40);
    prendre_au_stylet(IMAGES_PRISE);
    banc_attendre(4);
}

static void essai_entendu(void)
{
    banc_titre("record : six coups enregistrés en NOTE, le Lab propose KIT et ne décide pas");
    prendre_six_coups(TYPE_NOTE);
    VERIFIER(en_haut("THE LAB HEARS", "A kit") && !strcmp(ui_essai_lecture(3), "It only proposes. A take"), "en haut : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ENCORE) && banc_presente(CIBLE_BOUTON, B_GARDER) && banc_presente(CIBLE_BOUTON, B_GARDER_AUTRE)
             && kit_cible_pleine() == B_GARDER_AUTRE, "AGAIN, KEEP AS NOTE, KEEP AS KIT");
    VERIFIER(!strcmp(haut_vue_nom(), "coupes") && !strncmp(ui_essai_lecture(6), "Take ", 5), "la vue %s, « %s »", haut_vue_nom(),
             ui_essai_lecture(6));
    VERIFIER(son()->source == SOURCE_OSC, "rien n'est encore gardé");
    banc_capture("Types-Heard");
    // Y la joue, comme toute prise.
    banc_tenir(KEY_Y, 1);
    banc_attendre(10);
    VERIFIER(labo_voix() == 1, "Y : %d voix", labo_voix());
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(4);
    VERIFIER(son()->source == SOURCE_PRISE && son_valeur(R_TYPE) == TYPE_NOTE && !type_choisi(son()) && page_du_type(),
             "KEEP AS NOTE : type %d, %s", son_valeur(R_TYPE), ui_essai_page());

    prendre_six_coups(TYPE_NOTE);
    banc_touche(KEY_A);
    banc_attendre(4);
    uint32_t bords[TRANCHES_MAX + 1];
    VERIFIER(son()->source == SOURCE_PRISE && son_valeur(R_TYPE) == TYPE_KIT && prise_tranches(bords) == 6 && page_du_type(),
             "A, KEEP AS KIT : type %d, %d tranches", son_valeur(R_TYPE), prise_tranches(bords));

    banc_titre("record : la réponse gardée derrière la question des changements");
    prendre_six_coups(TYPE_NOTE);
    son_regler(P_COUPURE, 70);
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(2);
    VERIFIER(feuille_ouverte(), "la question");
    banc_touche(KEY_B);
    banc_attendre(6);
    VERIFIER(page_est("record") && en_haut("THE LAB HEARS", "A kit") && !strcmp(haut_vue_nom(), "coupes"), "B : %s, %s",
             ui_essai_lecture(0), haut_vue_nom());

    banc_titre("record : un type pas livré n'est pas proposé, et CLOUD ne s'étonne de rien");
    const uint32_t tous = (1u << NB_TYPES) - 1;
    type_livres_poser(tous & ~BIT(TYPE_KIT));
    prendre_six_coups(TYPE_NOTE);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TAKE") && !banc_presente(CIBLE_BOUTON, B_GARDER_AUTRE), "KIT pas livré : %s", ui_essai_lecture(0));
    type_livres_poser(tous);
    prendre_six_coups(TYPE_CLOUD);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TAKE") && !banc_presente(CIBLE_BOUTON, B_GARDER_AUTRE), "CLOUD : %s", ui_essai_lecture(0));
    banc_touche(KEY_A);
    banc_attendre(4);
    VERIFIER(son_valeur(R_TYPE) == TYPE_CLOUD && page_du_type(), "gardée en CLOUD : %d", son_valeur(R_TYPE));

    banc_titre("record : une voix tenue en KIT, le Lab propose NOTE, avec sa boucle");
    repartir_pour(TYPE_KIT, FAUX_VOIX);
    banc_attendre(40);
    prendre_au_stylet(IMAGES_PRISE);
    VERIFIER(en_haut("THE LAB HEARS", "A note"), "en haut : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    banc_attendre(4);
    banc_capture("Types-Heard-Note");
    banc_toucher(CIBLE_BOUTON, B_GARDER_AUTRE);
    banc_attendre(4);
    const int fin = son_valeur(R_REC_END);
    VERIFIER(son_valeur(R_TYPE) == TYPE_NOTE && son_valeur(R_REC_LOOP) == REC_LOOP_ON, "KEEP AS NOTE : LOOP %d", son_valeur(R_REC_LOOP));
    // La même gardée en KIT : entière, sans boucle ; LOOP rallumé la retrouve.
    repartir_pour(TYPE_KIT, FAUX_VOIX);
    banc_attendre(40);
    prendre_au_stylet(IMAGES_PRISE);
    banc_toucher(CIBLE_BOUTON, B_GARDER);
    banc_attendre(4);
    VERIFIER(son_valeur(R_TYPE) == TYPE_KIT && son_valeur(R_REC_LOOP) == REC_LOOP_OFF && son_valeur(R_REC_END) >= fin, "en KIT : LOOP %d, END %d",
             son_valeur(R_REC_LOOP), son_valeur(R_REC_END));
}

static void essai(void)
{
    uint32_t avant = 0;
    for (int t = 0; t < NB_TYPES; t++)
        avant |= (uint32_t)type_livre(t) << t;
    type_livres_poser((1u << NB_TYPES) - 1);
    essai_pret();
    essai_parcours();
    essai_a();
    essai_fins();
    essai_trop_fort();
    essai_question();
    essai_quitter();
    essai_types();
    essai_guide();
    essai_kit();
    essai_clics();
    essai_boucle(false);
    essai_boucle(true);
    essai_boucle_annulee();
    essai_entendu();
    type_livres_poser(avant);
    repartir(FAUX_VOIX);            // les réglages de départ, pour les essais d'après
    banc_demarrer();
}
ESSAI_PAGE("record", essai)
