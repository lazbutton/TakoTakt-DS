// TakoTakt Lab : l'essai de la page export_sample (fiche L21), sur la fausse DS.
//
// Planches : Export-Settings, Export-Too-Big, Export-Render, Export-Listen. Les
// réglages (cases et carrés, au stylet et aux touches), le son trop lourd, le
// rendu contre le vrai moteur (CANCEL compris), et l'écoute : ce que joue le
// synthé, ce qui reste après.

#include <nds.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"

#define RENDRE 1
#define ANNULER 2
#define LAB 3
#define SAMPLE 4
#define ENCORE 5
#define ENREGISTRER 6
#define BAS 0
#define HAUT_ 1

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

// Le synthé joue-t-il le sample rendu ? (Sinon le Lab : les oscillateurs, et le patch du son.)
static bool joue_le_sample(void)
{
    return S.pistes[PISTE_LABO].sample.nb_zones != 0;
}

static bool patch_est(const patch_t *p)
{
    return p && !memcmp(synthe_lire_patch(PISTE_LABO)->p, p->p, NB_PARAMS);
}

// « Pad chaud » avec STACK et SPACE, sur la page.
static void preparer(void)
{
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    banc_ouvrir("export_sample");
    banc_attendre(2);
}

// Le rendu jusqu'au bout, image par image.
static void attendre_le_rendu(void)
{
    for (int i = 0; i < 4000 && rendu()->etat == RENDU_EN_COURS; i++)
        banc_attendre(1);
    VERIFIER(rendu()->etat == RENDU_FINI, "le rendu finit");
    banc_attendre(20);
}

// Un rendu court (une zone, mono, 16 k) : pour les essais de l'écoute.
static void rendre_court(void)
{
    preparer();
    son_regler(R_EXPORT_ZONES, 0);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, RENDRE);
    attendre_le_rendu();
}

// Le centre d'un carré du clavier.
static void centre(int poignee, int *x, int *y)
{
    VERIFIER(kit_centre(CIBLE_POIGNEE, poignee, x, y), "le carré %d n'est pas là", poignee);
}

static void essai_reglages(void)
{
    banc_titre("export_sample : les réglages");
    preparer();
    VERIFIER(!strcmp(haut_vue_nom(), "zones"), "la vue : %s", haut_vue_nom());
    VERIFIER(banc_presente(CIBLE_BOUTON, RENDRE), "RENDER");
    for (int i = 0; i < 7; i++)
        VERIFIER(banc_presente(CIBLE_CASE, i), "la case %d", i);
    page_focus_poser(2);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(0), "ZONES") && !strcmp(ui_essai_lecture(1), "4")
             && !strcmp(ui_essai_lecture(4), "zone: G1, G2, G3, G4."), "en haut : %s %s « %s »", ui_essai_lecture(0),
             ui_essai_lecture(1), ui_essai_lecture(4));
    banc_capture("Export-Settings");

    // La croix et A tenu + croix : les cases.
    page_focus_poser(0);
    int bas = son_valeur(R_EXPORT_LOW);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(R_EXPORT_LOW) == bas + 1, "A + → sur LOW : %d", son_valeur(R_EXPORT_LOW));
    page_focus_poser(2);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_EXPORT_ZONES) == 4, "A seul sur ZONES : le choix suivant (%d)", son_valeur(R_EXPORT_ZONES));

    // Le carré de LOW : au stylet, il suit ; il ne passe pas HIGH.
    preparer();
    int x, y;
    centre(BAS, &x, &y);
    banc_stylet(x, y);
    VERIFIER(son_valeur(R_EXPORT_LOW) == 36 && page_focus() == 0, "un toucher : LOW %d, la croix sur sa case",
             son_valeur(R_EXPORT_LOW));
    centre(BAS, &x, &y);
    banc_glisser(x, y, x + 40, y);
    VERIFIER(son_valeur(R_EXPORT_LOW) > 40, "glissé à droite : LOW %d", son_valeur(R_EXPORT_LOW));
    centre(BAS, &x, &y);
    banc_glisser(x, y, 255, y);
    VERIFIER(son_valeur(R_EXPORT_LOW) <= son_valeur(R_EXPORT_HIGH), "LOW %d ne passe pas HIGH %d",
             son_valeur(R_EXPORT_LOW), son_valeur(R_EXPORT_HIGH));
    centre(BAS, &x, &y);
    banc_glisser(x, y, 0, y);
    VERIFIER(son_valeur(R_EXPORT_LOW) == 24, "tout à gauche : C0 (%d)", son_valeur(R_EXPORT_LOW));
    centre(HAUT_, &x, &y);
    banc_glisser(x, y, 255, y);
    VERIFIER(son_valeur(R_EXPORT_HIGH) == 84, "HIGH tout à droite : C5 (%d)", son_valeur(R_EXPORT_HIGH));
    centre(HAUT_, &x, &y);
    banc_glisser(x, y, x - 60, y);
    VERIFIER(son_valeur(R_EXPORT_HIGH) < 80 && page_focus() == 1, "HIGH glissé à gauche : %d", son_valeur(R_EXPORT_HIGH));
    banc_capture("Export-Settings-etroit");
}

static void essai_trop_lourd(void)
{
    banc_titre("export_sample : trop lourd, RENDER en pointillés");
    preparer();
    page_focus_poser(5);
    banc_touche(KEY_A);             // STEREO : On
    VERIFIER(son_valeur(R_EXPORT_STEREO) == 1 && son_poids(son()) > SAMPLES_MAX, "stéréo : %u octets", (unsigned)son_poids(son()));
    banc_attendre(2);
    VERIFIER(!banc_presente(CIBLE_BOUTON, RENDRE), "RENDER n'est pas une cible");
    VERIFIER(!strcmp(ui_essai_lecture(0), "SIZE") && !strcmp(ui_essai_lecture(1), "1 309") && !strcmp(ui_essai_lecture(2), "K")
             && !strcmp(ui_essai_lecture(3), "285 K over the budget.") && !strcmp(ui_essai_lecture(4), "Mono, fewer zones or"),
             "en haut : %s %s %s, « %s », « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2),
             ui_essai_lecture(3), ui_essai_lecture(4));
    banc_capture("Export-Too-Big");
    // Au-delà du million, l'espace des milliers, comme les poids.
    int zones = son_valeur(R_EXPORT_ZONES);
    son_regler(R_EXPORT_ZONES, 5);
    banc_attendre(1);
    VERIFIER(!strcmp(ui_essai_lecture(1), "2 618") && !strcmp(ui_essai_lecture(3), "1 594 K over the budget."), "en haut : %s, « %s »",
             ui_essai_lecture(1), ui_essai_lecture(3));
    son_regler(R_EXPORT_ZONES, zones);
    banc_attendre(1);
    page_focus_poser(0);
    banc_touche(KEY_A);
    VERIFIER(rendu()->etat != RENDU_EN_COURS && page_est("export_sample"), "A sur LOW ne rend pas");
    banc_toucher(CIBLE_CASE, 5);
    VERIFIER(banc_presente(CIBLE_BOUTON, RENDRE), "de nouveau mono : RENDER revient");
}

static void essai_sans_rendu(void)
{
    banc_titre("export_sample : un patch, rien à rendre");
    banc_demarrer();
    banc_ouvrir("export_sample");
    banc_attendre(2);
    VERIFIER(son_forme(son()) == FORME_PATCH && !banc_presente(CIBLE_BOUTON, RENDRE), "pas de RENDER pour un patch");
    page_focus_poser(0);
    banc_touche(KEY_A);
    VERIFIER(rendu()->etat != RENDU_EN_COURS, "A ne rend rien");
    banc_capture("Export-Settings-patch");
}

static void essai_rendu(void)
{
    banc_titre("export_sample : le rendu, et CANCEL au stylet et aux touches");
    preparer();
    banc_toucher(CIBLE_BOUTON, RENDRE);
    VERIFIER(rendu()->etat == RENDU_EN_COURS && !strcmp(haut_vue_nom(), "rendu"), "RENDER au stylet : le rendu (%s)", haut_vue_nom());
    VERIFIER(!banc_presente(CIBLE_CASE, 0) && !banc_presente(CIBLE_BOUTON, RENDRE) && banc_presente(CIBLE_BOUTON, ANNULER),
             "plus de cases, CANCEL");
    for (int i = 0; i < 4000 && rendu()->etat == RENDU_EN_COURS && rendu()->zone < 1; i++)
        banc_attendre(1);
    banc_attendre(20);
    VERIFIER(rendu()->zone == 1 && !strcmp(ui_essai_lecture(0), "TIME LEFT") && !strcmp(ui_essai_lecture(2), "s")
             && !strcmp(ui_essai_lecture(3), "3 voices and a hall:"), "en haut : %s %s %s, « %s » (zone %d)",
             ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2), ui_essai_lecture(3), rendu()->zone);
    banc_capture("Export-Render");
    // Rien d'autre que CANCEL : ni L, ni R, ni SELECT, ni X, ni Y, ni START, ni A.
    banc_touche(KEY_L);
    banc_touche(KEY_R);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_X);
    banc_tenir(KEY_Y, 2);
    banc_touche(KEY_START);
    banc_touche(KEY_A);
    VERIFIER(page_est("export_sample") && rendu()->etat == RENDU_EN_COURS && !phrase_joue(), "le rendu continue : %s", ui_essai_page());
    banc_toucher(CIBLE_BOUTON, ANNULER);
    VERIFIER(rendu()->etat == RENDU_ANNULE && !labo_est_muet() && !joue_le_sample() && banc_presente(CIBLE_CASE, 0)
             && !strcmp(haut_vue_nom(), "zones"), "CANCEL : les réglages (%d)", rendu()->etat);

    // Par les touches : A sur LOW lance, B annule.
    page_focus_poser(0);
    banc_touche(KEY_A);
    VERIFIER(rendu()->etat == RENDU_EN_COURS, "RENDER par A");
    banc_touche(KEY_B);
    VERIFIER(rendu()->etat == RENDU_ANNULE && banc_presente(CIBLE_CASE, 0), "B annule");

    // Quitter la page au stylet annule aussi.
    banc_toucher(CIBLE_BOUTON, RENDRE);
    banc_attendre(10);
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est("export_form") && rendu()->etat == RENDU_ANNULE && !labo_est_muet(), "le rail annule (%d)", rendu()->etat);
    banc_ouvrir("export_sample");
    VERIFIER(banc_presente(CIBLE_CASE, 0) && banc_presente(CIBLE_BOUTON, RENDRE), "de retour : les réglages");

    // La phrase qui jouait avant reprend.
    banc_touche(KEY_START);
    banc_toucher(CIBLE_BOUTON, RENDRE);
    banc_toucher(CIBLE_BOUTON, ANNULER);
    VERIFIER(phrase_joue(), "la phrase reprend après CANCEL");
    banc_touche(KEY_START);
}

static void essai_ecoute(void)
{
    banc_titre("export_sample : l'écoute, le Lab contre le sample");
    preparer();
    banc_toucher(CIBLE_BOUTON, RENDRE);
    attendre_le_rendu();
    VERIFIER(banc_presente(CIBLE_BOUTON, LAB) && banc_presente(CIBLE_BOUTON, SAMPLE) && banc_presente(CIBLE_BOUTON, ENCORE)
             && banc_presente(CIBLE_BOUTON, ENREGISTRER) && !banc_presente(CIBLE_CASE, 0), "les quatre boutons");
    VERIFIER(joue_le_sample() && patch_est(rendu_patch()) && phrase_joue() && rendu_de(son()),
             "on entend le sample, la phrase joue");
    VERIFIER(!strcmp(ui_essai_lecture(0), "LISTENING TO") && !strcmp(ui_essai_lecture(1), "The sample")
             && !strcmp(ui_essai_lecture(3), "X swaps the two while"), "en haut : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    banc_capture("Export-Listen");

    // X échange, au stylet les deux boutons.
    banc_touche(KEY_X);
    VERIFIER(!joue_le_sample() && patch_est(&son()->patch) && !strcmp(ui_essai_lecture(1), "The Lab"), "X : le Lab");
    banc_capture("Export-Listen-lab");
    banc_touche(KEY_X);
    VERIFIER(joue_le_sample() && patch_est(rendu_patch()), "X : le sample");
    // Sous la carte aussi : X échange toujours, et B ne ferme qu'elle.
    banc_touche(KEY_SELECT);
    VERIFIER(plan_ouvert() && joue_le_sample() && phrase_joue(), "la carte sur l'écoute : elle continue");
    banc_touche(KEY_X);
    VERIFIER(!joue_le_sample() && !historique_ecoute_depart(), "X sous la carte : le Lab");
    banc_touche(KEY_X);
    banc_touche(KEY_B);
    VERIFIER(!plan_ouvert() && joue_le_sample() && patch_est(rendu_patch()) && rendu_de(son()), "B : l'écoute, comme avant");
    banc_toucher(CIBLE_BOUTON, LAB);
    VERIFIER(!joue_le_sample() && patch_est(&son()->patch), "THE LAB au stylet");
    banc_toucher(CIBLE_BOUTON, SAMPLE);
    VERIFIER(joue_le_sample() && patch_est(rendu_patch()), "THE SAMPLE au stylet");
    VERIFIER(labo_voix() > 0, "on entend quelque chose : %d voix", labo_voix());

    // SAVE (A, puis le stylet) : la page Save ; le rendu reste, le direct est rendu.
    banc_touche(KEY_A);
    VERIFIER(page_est("export_save") && rendu_de(son()) && rendu_sample() && !joue_le_sample() && !phrase_joue(),
             "A : SAVE, le rendu gardé, le direct au son en cours (%s)", ui_essai_page());
    banc_toucher(CIBLE_RAIL, 1);
    VERIFIER(page_est("export_sample") && banc_presente(CIBLE_BOUTON, ENREGISTRER) && joue_le_sample(), "de retour : l'écoute");
    banc_toucher(CIBLE_BOUTON, ENREGISTRER);
    VERIFIER(page_est("export_save") && rendu_de(son()), "SAVE au stylet");

    // Un nom ne change pas le sample ; un réglage, si.
    son_nommer("Aurora");
    VERIFIER(rendu_de(son()), "nommer ne change rien");
    son_regler(R_PLAY_TEMPO, son_valeur(R_PLAY_TEMPO) + 5);
    banc_attendre(1);
    VERIFIER(rendu_de(son()), "PLAY non plus");
    int force = son_valeur(R_PLAY_VELOCITY);
    son_regler(R_PLAY_VELOCITY, force - 20);
    VERIFIER(!rendu_de(son()), "la vélocité, si : la note se rend à la sienne");
    son_regler(R_PLAY_VELOCITY, force);
    int zones = son_valeur(R_EXPORT_ZONES);
    son_regler(R_EXPORT_ZONES, 0);
    VERIFIER(!rendu_de(son()), "moins de zones : le sample ne vaut plus");
    son_regler(R_EXPORT_ZONES, zones);
    VERIFIER(rendu_de(son()), "revenu avant l'image d'après : il vaut encore");
    son_regler(P_COUPURE, 40);
    VERIFIER(!rendu_de(son()), "la coupure : le sample ne vaut plus");
    banc_attendre(1);
    VERIFIER(rendu()->etat == RENDU_REPOS && !rendu_sample(), "une image plus tard : oublié, sa mémoire rendue");
    banc_toucher(CIBLE_RAIL, 1);
    VERIFIER(banc_presente(CIBLE_BOUTON, RENDRE) && rendu()->etat != RENDU_FINI && !joue_le_sample(),
             "de retour : les réglages, le vieux rendu oublié");

    banc_titre("export_sample : RENDER AGAIN, B, et la phrase d'avant");
    rendre_court();
    banc_toucher(CIBLE_BOUTON, ENCORE);
    VERIFIER(banc_presente(CIBLE_CASE, 0) && !joue_le_sample() && patch_est(&son()->patch) && !phrase_joue()
             && !strcmp(haut_vue_nom(), "zones"), "RENDER AGAIN : les réglages, le son en cours");
    VERIFIER(rendu()->etat == RENDU_REPOS && !rendu_sample() && !rendu_de(son()), "RENDER AGAIN : le rendu oublié");
    rendre_court();
    banc_touche(KEY_B);
    VERIFIER(banc_presente(CIBLE_CASE, 0) && !joue_le_sample() && rendu()->etat == RENDU_REPOS, "B : les réglages");

    banc_titre("export_sample : quitter l'écoute rend le Lab");
    rendre_court();
    banc_touche(KEY_SELECT);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_A);
    VERIFIER(!page_est("export_sample") && !joue_le_sample() && patch_est(&son()->patch) && !phrase_joue(),
             "SELECT : le direct retrouve son son");
    banc_demarrer();
    son_regler(R_TONE_ON, 1);
    banc_ouvrir("export_sample");
    son_regler(R_EXPORT_ZONES, 0);
    banc_touche(KEY_START);             // la phrase jouait : elle continue
    banc_toucher(CIBLE_BOUTON, RENDRE);
    attendre_le_rendu();
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est("export_form") && phrase_joue() && !joue_le_sample(), "la phrase d'avant continue");
    banc_touche(KEY_START);
}

// La source est une prise : le direct lit la prise cuite, l'écoute le sample rendu.
static const int16_t *lu_par_le_synthe(void)
{
    const sample_t *s = &S.pistes[PISTE_LABO].sample;
    return s->nb_zones ? s->zones[0].ech : NULL;
}

static void essai_prise_poussee(void)
{
    banc_titre("export_sample : l'écoute d'une prise poussée");
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise gardée");
    son_regler(R_SPACE_ON, 1);
    son_regler(R_EXPORT_ZONES, 0);
    banc_ouvrir("export_sample");
    banc_attendre(2);
    const int16_t *prise = lu_par_le_synthe();
    VERIFIER(prise && prise_cuite(), "le direct lit la prise");
    banc_toucher(CIBLE_BOUTON, RENDRE);
    attendre_le_rendu();
    const int16_t *rendu_ = rendu_sample() ? rendu_sample()->zones[0].ech : NULL;
    VERIFIER(rendu_ && lu_par_le_synthe() == rendu_, "on entend le sample rendu");
    banc_touche(KEY_X);
    VERIFIER(lu_par_le_synthe() == prise, "X : la prise, par le Lab");
    banc_touche(KEY_X);
    VERIFIER(lu_par_le_synthe() == rendu_, "X : le sample");
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(lu_par_le_synthe() == prise && rendu_de(son()), "quitter : la prise revient, le rendu reste");
    banc_toucher(CIBLE_RAIL, 1);
    VERIFIER(lu_par_le_synthe() == rendu_, "revenir : l'écoute");
    banc_toucher(CIBLE_BOUTON, ENCORE);
    VERIFIER(lu_par_le_synthe() == prise && !rendu_sample(), "RENDER AGAIN : la prise, le rendu oublié");
    // Une autre prise, aux mêmes réglages et de la même longueur.
    banc_toucher(CIBLE_BOUTON, RENDRE);
    attendre_le_rendu();
    banc_toucher(CIBLE_RAIL, 0);
    uint32_t nb = 0;
    prise_gardee(&nb);
    VERIFIER(rendu_de(son()), "le rendu de cette prise");
    prise_place()[nb / 2] ^= 0x100;
    prise_posee(nb);
    VERIFIER(!rendu_de(son()), "les échantillons changés : le rendu ne vaut plus");
}

static void essai(void)
{
    essai_prise_poussee();
    essai_reglages();
    essai_trop_lourd();
    essai_sans_rendu();
    essai_rendu();
    essai_ecoute();
}
ESSAI_PAGE("export_sample", essai)
