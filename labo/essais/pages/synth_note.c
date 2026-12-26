// TakoTakt Lab : l'essai de la page synth_note (fiche T11), sur la fausse DS.
//
// Planche : Note-Page. Un son d'avant s'ouvre sur elle ; ses trois carrés au
// stylet ; la case TAKES passe d'une prise à l'autre, au stylet et aux touches ;
// l'écran du haut montre les zones dès qu'il y a plusieurs prises.

#include <stdlib.h>

#include "banc.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "../prise_essai.h"

enum { C_START, C_END, C_LOOP };
enum { CASE_TYPE, CASE_START, CASE_END, CASE_ROOT, CASE_LOOP, CASE_LOOP_AT, CASE_XFADE, CASE_TAKES };

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static bool vue_est(const char *nom)
{
    return !strcmp(haut_vue_nom(), nom);
}

static int colonne(int carre)
{
    int x, y;
    return kit_centre(CIBLE_POIGNEE, carre, &x, &y) ? x : -1;
}

static couleur_t point(int ecran, int x, int y)
{
    return dessin_image(ecran)[y * LARGEUR + x] | 0x8000;
}

// La case TAKES tenue, ce qu'en dit l'écran du haut.
static void takes_disent(const char *valeur, const char *unite)
{
    VERIFIER(!strcmp(ui_essai_lecture(0), "TAKES") && !strcmp(ui_essai_lecture(1), valeur)
             && !strcmp(ui_essai_lecture(2), unite) && !strcmp(ui_essai_lecture(3), "Sing A, C#, E: each take"),
             "en haut : « %s » « %s » « %s » « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2),
             ui_essai_lecture(3));
}

static void prise_de_plus(int racine)
{
    VERIFIER(prises_ajouter(essai_prendre(FAUX_VOIX, DEPART_TENU)) == PRISE_AJOUTEE, "la prise de plus");
    son_regler(R_REC_ROOT, racine);
    son_regler(R_REC_FINE, 0);
    banc_attendre(2);
}

static void essai_carre(int carre, int id, int dx)
{
    int x, y, avant = son_valeur(id);
    VERIFIER(kit_centre(CIBLE_POIGNEE, carre, &x, &y), "le carré de %s n'est pas là", REGLAGES[id].nom);
    banc_stylet(x + 5, y + 3);
    VERIFIER(son_valeur(id) == avant, "%s touché : %d, était %d", REGLAGES[id].nom, son_valeur(id), avant);
    banc_glisser(x, y, x + dx, y);
    const int cs = (int)((uint64_t)son()->prise_trames * 100 / prise_freq()), voulu = avant + dx * cs / 240;
    VERIFIER(abs(son_valeur(id) - voulu) <= 1, "%s tiré de %d pixels : %d, attendu %d", REGLAGES[id].nom, dx,
             son_valeur(id), voulu);
    VERIFIER(abs(colonne(carre) - x - dx) <= 1, "%s : le carré à %d, attendu %d", REGLAGES[id].nom, colonne(carre), x + dx);
    son_regler(id, avant);
    banc_attendre(2);
}

static void essai_son_d_avant(void)
{
    banc_titre("synth_note : un son d'avant les types s'ouvre sur cette page");
    banc_demarrer();
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    VERIFIER(page_est("synth_osc"), "des oscillateurs : OSC (%s)", ui_essai_page());
    banc_prise(200);
    VERIFIER(page_est("synth_note") && !type_choisi(son()) && vue_est("prise") && !strcmp(page_mot(page()), "NOTE"),
             "la prise gardée : %s, « %s »", ui_essai_page(), haut_vue_nom());
    banc_toucher(CIBLE_LIEU, LIEU_SOUND);
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    VERIFIER(page_est("synth_note"), "SYNTH : %s", ui_essai_page());
    // Sans les échantillons, la page tient, sans onde ni zones.
    VERIFIER(prise_cuite() == NULL && vue_est("prise"), "sans prise en mémoire : « %s »", haut_vue_nom());
}

static void essai_une_prise(void)
{
    banc_titre("synth_note : une prise, la vue de la prise, ses carrés");
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)) && banc_ouvrir("synth_note"), "une prise, et la page");
    VERIFIER(vue_est("prise"), "une prise : « %s »", haut_vue_nom());
    page_focus_poser(CASE_TAKES);
    banc_attendre(2);
    takes_disent("1", "note");
    char texte[TEXTE_CASE];
    reglage_texte_case(R_NOTE_TAKE, son_valeur(R_NOTE_TAKE), texte);
    VERIFIER(!strcmp(texte, "1 of 1"), "la case : %s", texte);
    banc_touche(KEY_A);
    VERIFIER(prises_nb(son()) == 1 && prises_choisie() == 0, "A sur la seule prise : %d", prises_choisie());
    page_focus_poser(CASE_START);
    banc_attendre(2);
    VERIFIER(strcmp(ui_essai_lecture(0), "TAKES"), "les TAKES restent en haut");

    son_regler(R_REC_START, 40);
    banc_attendre(2);
    essai_carre(C_START, R_REC_START, 20);
    essai_carre(C_END, R_REC_END, -30);
    essai_carre(C_LOOP, R_REC_LOOP_AT, 24);
    // L'onde : claire entre START et END, grise dehors.
    int clairs = 0, gris = 0;
    for (int x = 8; x < 248; x += 2)
    {
        couleur_t c = point(BAS, x, 55);
        clairs += c == (K_TEXTE | 0x8000) && x >= colonne(C_START) && x <= colonne(C_END);
        gris += c == (K_TEXTE | 0x8000) && (x < colonne(C_START) || x > colonne(C_END));
    }
    VERIFIER(clairs > 40 && gris == 0, "%d traits clairs entre START et END, %d dehors", clairs, gris);

    banc_titre("synth_note : LOOP, et ce qu'elle ôte");
    page_focus_poser(CASE_LOOP);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_PING, "LOOP Ping par A");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF && !banc_presente(CIBLE_POIGNEE, C_LOOP), "sans boucle, plus de carré");
    banc_toucher(CIBLE_CASE, CASE_LOOP);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_ON && banc_presente(CIBLE_POIGNEE, C_LOOP), "LOOP au stylet");
}

static void essai_takes(void)
{
    banc_titre("synth_note : trois prises, leurs zones en haut");
    banc_demarrer();
    faux_micro_gain(true);
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)) && banc_ouvrir("synth_note"), "une prise");
    son_regler(R_REC_ROOT, 69);
    son_regler(R_REC_FINE, 0);
    prise_de_plus(73);
    prise_de_plus(76);
    VERIFIER(prises_nb(son()) == 3 && prise_cuite()->nb_zones == 3 && prise_cuite()->zones[0].racine == 69
             && prise_cuite()->zones[2].racine == 76, "%d prises", prises_nb(son()));
    VERIFIER(vue_est("note"), "plusieurs prises : « %s »", haut_vue_nom());

    // La planche : la première, START, END, la boucle ; TAKES sous la croix, la phrase qui joue.
    VERIFIER(prises_choisir(0), "la première");
    son_regler(R_REC_START, 12);
    son_regler(R_REC_END, 186);
    son_regler(R_REC_LOOP_AT, 90);
    son_regler(R_REC_XFADE, 40);
    page_focus_poser(CASE_TAKES);
    banc_touche(KEY_START);
    banc_attendre(20);
    takes_disent("3", "notes");
    // Trois boîtes sur le clavier, de C3 à B4 : leurs bords hauts en blanc.
    int blancs = 0;
    for (int x = 0; x < LARGEUR; x++)
        blancs += point(HAUT, x, VUE_DESSIN_Y + 14) == (K_BLANC | 0x8000);
    VERIFIER(blancs > 80, "les boîtes : %d points blancs", blancs);
    banc_capture("Note-Page");
    banc_touche(KEY_START);
    banc_attendre(4);

    banc_titre("synth_note : TAKES passe d'une prise à l'autre, aux touches");
    int debut0 = colonne(C_START);
    VERIFIER(prises_choisir(1), "la deuxième");
    son_regler(R_REC_START, 50);
    VERIFIER(prises_choisir(0), "la première, de nouveau");
    banc_attendre(2);
    page_focus_poser(CASE_TAKES);
    banc_touche(KEY_A);
    banc_attendre(4);
    VERIFIER(prises_choisie() == 1 && son_valeur(R_REC_ROOT) == 73 && son_valeur(R_REC_START) == 50,
             "A : prise %d, ROOT %d", prises_choisie(), son_valeur(R_REC_ROOT));
    VERIFIER(page_est("synth_note") && page_focus() == CASE_TAKES && vue_est("note"), "%s, croix sur %d", ui_essai_page(),
             page_focus());
    VERIFIER(colonne(C_START) > debut0, "le carré de START suit sa prise : %d, était %d", colonne(C_START), debut0);
    char texte[TEXTE_CASE];
    reglage_texte_case(R_NOTE_TAKE, son_valeur(R_NOTE_TAKE), texte);
    VERIFIER(!strcmp(texte, "2 of 3"), "la case : %s", texte);
    banc_touche(KEY_A);
    VERIFIER(prises_choisie() == 2 && son_valeur(R_REC_ROOT) == 76, "A : prise %d", prises_choisie());
    banc_touche(KEY_A);
    VERIFIER(prises_choisie() == 0, "après la dernière, la première : %d", prises_choisie());
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_RIGHT, false, 0, 0);
    banc_attendre(3);
    VERIFIER(prises_choisie() == 1, "A tenu, à droite : %d", prises_choisie());
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    banc_attendre(3);
    VERIFIER(prises_choisie() == 0, "A tenu, à gauche : %d", prises_choisie());

    banc_titre("synth_note : au stylet");
    banc_toucher(CIBLE_CASE, CASE_TAKES);
    banc_attendre(4);
    VERIFIER(prises_choisie() == 1 && page_est("synth_note") && vue_est("note"), "touchée : prise %d", prises_choisie());
    takes_disent("3", "notes");
    essai_carre(C_START, R_REC_START, 16);

    banc_titre("synth_note : en tranches, la prise seule");
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    banc_attendre(4);
    VERIFIER(page_est("synth_note") && vue_est("prise") && !banc_presente(CIBLE_POIGNEE, C_LOOP),
             "%s, « %s »", ui_essai_page(), haut_vue_nom());
    son_regler(R_SLICE_MODE, SLICE_OFF);
    banc_attendre(4);
    VERIFIER(vue_est("note"), "les prises reviennent : « %s »", haut_vue_nom());

    banc_titre("synth_note : REC dans son tour, les autres cases");
    banc_touche(KEY_R);
    VERIFIER(page_est("synth_rec") && vue_est("prise"), "R : %s, « %s »", ui_essai_page(), haut_vue_nom());
    banc_touche(KEY_L);
    banc_attendre(4);
    VERIFIER(page_est("synth_note") && vue_est("note"), "L : %s, « %s »", ui_essai_page(), haut_vue_nom());

    banc_titre("synth_note : de nouveau une seule prise");
    VERIFIER(prises_oter() && prises_oter(), "ôtées");
    banc_attendre(4);
    VERIFIER(prises_nb(son()) == 1 && vue_est("prise"), "%d prises, « %s »", prises_nb(son()), haut_vue_nom());

    banc_titre("synth_note : seize prises");
    // (Courtes : seize de plus de deux secondes ne tiennent pas sur la DS.)
    prise_t p = *essai_prendre(FAUX_FRAPPE, DEPART_SON);
    p.nb = p.nb < prise_freq() / 2 ? p.nb : prise_freq() / 2;
    p.fin = p.fin < p.nb ? p.fin : p.nb;
    while (prises_nb(son()) < PRISES_MAX && prises_ajouter(&p) == PRISE_AJOUTEE)
        ;
    son_regler(R_TAKES_LAYOUT, TAKES_KIT);      // une touche chacune : seize racines
    banc_attendre(6);
    VERIFIER(prises_nb(son()) == PRISES_MAX && vue_est("note"), "%d prises, « %s »", prises_nb(son()), haut_vue_nom());
    banc_capture("Note-Page-16");
}

static void essai(void)
{
    essai_son_d_avant();
    essai_une_prise();
    essai_takes();
}
ESSAI_PAGE("synth_note", essai)
