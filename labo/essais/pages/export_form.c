// TakoTakt Lab : l'essai de la page export_form (fiche L21), sur la fausse DS.
//
// Planches : Export-Patch, Export-Sample, Export-Recording. Les trois formes, ce
// que la page dit en haut, le bouton et les interrupteurs au stylet et aux
// touches.

#include <nds.h>

#include "banc.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"

#define ENREGISTRER 1
#define SUIVANT 2
#define MODULE(j) (3 + (j))
#define STACK 0
#define SPACE 3

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static void essai_patch(void)
{
    banc_titre("export_form : un patch");
    banc_demarrer();
    son_regler(P_COUPURE, 70);
    VERIFIER(banc_ouvrir("export_form"), "la page ne s'ouvre pas");
    VERIFIER(!strcmp(haut_vue_nom(), "onde"), "la vue d'un patch : %s", haut_vue_nom());
    VERIFIER(!strcmp(ui_essai_lecture(0), "FORM") && !strcmp(ui_essai_lecture(1), "Patch")
             && !strcmp(ui_essai_lecture(3), "The Lab decides:") && !strcmp(ui_essai_lecture(4), "nothing in PUSH is on."),
             "en haut : %s, %s, « %s », « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(3),
             ui_essai_lecture(4));
    VERIFIER(banc_presente(CIBLE_BOUTON, ENREGISTRER) && !banc_presente(CIBLE_BOUTON, SUIVANT), "SAVE, pas NEXT");
    banc_capture("Export-Patch");
    banc_toucher(CIBLE_BOUTON, ENREGISTRER);
    VERIFIER(page_est("export_save"), "SAVE au stylet : %s", ui_essai_page());
    banc_ouvrir("export_form");
    banc_touche(KEY_A);
    VERIFIER(page_est("export_save"), "SAVE par A : %s", ui_essai_page());
    // ← → ne changent rien sans interrupteur.
    banc_ouvrir("export_form");
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(page_est("export_save"), "← puis A : SAVE");
}

static void essai_sample(void)
{
    banc_titre("export_form : un sample, ses interrupteurs au stylet et aux touches");
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    banc_ouvrir("export_form");
    banc_attendre(4);
    VERIFIER(!strcmp(haut_vue_nom(), "champ"), "la vue d'un sample : %s", haut_vue_nom());
    VERIFIER(!strcmp(ui_essai_lecture(1), "Sample") && !strcmp(ui_essai_lecture(4), "two PUSH modules")
             && !strcmp(ui_essai_lecture(5), "are on."), "en haut : %s, « %s », « %s »", ui_essai_lecture(1),
             ui_essai_lecture(4), ui_essai_lecture(5));
    VERIFIER(banc_presente(CIBLE_BOUTON, SUIVANT) && banc_presente(CIBLE_BOUTON, MODULE(STACK))
             && banc_presente(CIBLE_BOUTON, MODULE(SPACE)) && !banc_presente(CIBLE_BOUTON, MODULE(1)), "NEXT et deux interrupteurs");
    banc_capture("Export-Sample");

    banc_toucher(CIBLE_BOUTON, SUIVANT);
    VERIFIER(page_est("export_sample"), "NEXT au stylet : %s", ui_essai_page());
    banc_ouvrir("export_form");
    banc_touche(KEY_A);
    VERIFIER(page_est("export_sample") && son_pousse(son(), STACK) && son_pousse(son(), SPACE),
             "NEXT par A, les modules intacts : %s", ui_essai_page());

    // Le stylet : l'interrupteur s'éteint et reste à l'écran ; il se rallume.
    banc_ouvrir("export_form");
    banc_toucher(CIBLE_BOUTON, MODULE(STACK));
    VERIFIER(!son_pousse(son(), STACK) && son_modifie() && banc_presente(CIBLE_BOUTON, MODULE(STACK)), "STACK éteint");
    VERIFIER(!strcmp(ui_essai_lecture(4), "one PUSH module") && !strcmp(ui_essai_lecture(5), "is on."), "un seul : « %s %s »",
             ui_essai_lecture(4), ui_essai_lecture(5));
    banc_capture("Export-Sample-un-eteint");
    banc_toucher(CIBLE_BOUTON, MODULE(STACK));
    VERIFIER(son_pousse(son(), STACK), "STACK rallumé");
    banc_toucher(CIBLE_BOUTON, MODULE(STACK));
    banc_toucher(CIBLE_BOUTON, MODULE(SPACE));
    VERIFIER(son_forme(son()) == FORME_PATCH && !strcmp(ui_essai_lecture(1), "Patch")
             && banc_presente(CIBLE_BOUTON, ENREGISTRER) && !banc_presente(CIBLE_BOUTON, MODULE(SPACE)),
             "tous éteints : la page d'un patch (%s)", ui_essai_lecture(1));

    // Les touches : ← → d'un interrupteur à l'autre puis au bouton, A bascule.
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    banc_ouvrir("export_form");
    banc_touche(KEY_RIGHT);             // du bouton au premier
    banc_touche(KEY_A);
    VERIFIER(!son_pousse(son(), STACK) && son_pousse(son(), SPACE) && page_est("export_form"), "→ puis A : STACK éteint");
    banc_touche(KEY_A);
    VERIFIER(son_pousse(son(), STACK), "A : rallumé");
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(!son_pousse(son(), SPACE), "le deuxième : SPACE");
    banc_touche(KEY_A);
    banc_touche(KEY_RIGHT);             // au bouton
    banc_touche(KEY_A);
    VERIFIER(page_est("export_sample") && son_pousse(son(), STACK) && son_pousse(son(), SPACE), "puis NEXT : %s", ui_essai_page());
    banc_ouvrir("export_form");
    banc_touche(KEY_LEFT);              // du bouton au dernier
    banc_capture("Export-Sample-croix");
    banc_touche(KEY_A);
    VERIFIER(!son_pousse(son(), SPACE), "← : le dernier");

    // Cinq modules : le nom passe dans la pastille.
    banc_demarrer();
    for (int j = 0; j < 5; j++)
        son_regler(reglage_inter(j), 1);
    banc_ouvrir("export_form");
    for (int j = 0; j < 5; j++)
        VERIFIER(banc_presente(CIBLE_BOUTON, MODULE(j)), "l'interrupteur %d sur cinq", j);
    VERIFIER(!strcmp(ui_essai_lecture(4), "five PUSH modules"), "« %s »", ui_essai_lecture(4));
    banc_toucher(CIBLE_BOUTON, MODULE(4));
    VERIFIER(!son_pousse(son(), 4) && son_pousse(son(), 3), "TONE seul s'éteint");
    banc_capture("Export-Sample-cinq");
    // Les six (GRAIN, le sampler) : un peu plus serrés, chacun sa cible.
    banc_demarrer();
    for (int j = 0; j < NB_MODULES_PUSH; j++)
        son_regler(reglage_inter(j), 1);
    banc_ouvrir("export_form");
    for (int j = 0; j < NB_MODULES_PUSH; j++)
        VERIFIER(banc_presente(CIBLE_BOUTON, MODULE(j)), "l'interrupteur %d sur six", j);
    VERIFIER(!strcmp(ui_essai_lecture(4), "six PUSH modules"), "« %s »", ui_essai_lecture(4));
    banc_toucher(CIBLE_BOUTON, MODULE(5));
    VERIFIER(!son_pousse(son(), 5) && son_pousse(son(), 4), "GRAIN seul s'éteint");
    banc_toucher(CIBLE_BOUTON, MODULE(5));
    banc_attendre(2);
    banc_capture("Export-Sample-six");
}

static void essai_prise_brute(void)
{
    banc_titre("export_form : une prise que rien ne pousse");
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise gardée");
    banc_ouvrir("export_form");
    banc_attendre(8);
    VERIFIER(!strcmp(haut_vue_nom(), "prise"), "la vue d'une prise : %s", haut_vue_nom());
    VERIFIER(!strcmp(ui_essai_lecture(1), "Sample") && !strcmp(ui_essai_lecture(3), "Nothing in PUSH is on:")
             && !strcmp(ui_essai_lecture(5), "out as it is."), "en haut : %s, « %s »", ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(banc_presente(CIBLE_BOUTON, ENREGISTRER) && !banc_presente(CIBLE_BOUTON, SUIVANT), "SAVE, pas NEXT");
    banc_capture("Export-Recording");
    banc_touche(KEY_A);
    VERIFIER(page_est("export_save"), "SAVE par A : %s", ui_essai_page());
    banc_ouvrir("export_form");
    banc_toucher(CIBLE_BOUTON, ENREGISTRER);
    VERIFIER(page_est("export_save"), "SAVE au stylet : %s", ui_essai_page());
    // Poussée, elle se rend : NEXT.
    son_regler(R_TONE_ON, 1);
    banc_ouvrir("export_form");
    VERIFIER(banc_presente(CIBLE_BOUTON, SUIVANT) && !strcmp(ui_essai_lecture(4), "one PUSH module"), "une prise poussée : NEXT");
}

// Lue en nuage : elle part avec lui ; rendue, c'est son rendu qui part.
static void essai_prise_en_nuage(void)
{
    banc_titre("export_form : une prise en nuage, puis son rendu");
    banc_demarrer();
    labo_puissance(true);
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise gardée");
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    son_regler(R_EXPORT_HEAD, 0);
    son_regler(R_EXPORT_LOOP, 0);
    banc_ouvrir("export_form");
    banc_attendre(8);
    VERIFIER(!strcmp(ui_essai_lecture(5), "out with its cloud.") && banc_presente(CIBLE_BOUTON, ENREGISTRER), "en haut : « %s »",
             ui_essai_lecture(5));
    VERIFIER(rendu_commencer(son()), "le nuage ne se rend pas");
    for (int i = 0; i < 4000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    banc_attendre(8);
    VERIFIER(rendu_de(son()) && !strcmp(ui_essai_lecture(4), "rendered: the render") && !strcmp(haut_vue_nom(), "rendu")
             && banc_presente(CIBLE_BOUTON, ENREGISTRER), "rendue : « %s »", ui_essai_lecture(4));
    banc_attendre(30);
    banc_capture("Export-Recording-Rendered");
    // Ses touches : TAKES dit que le rendu ne les suivra pas.
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    const prise_t *p = essai_prendre(FAUX_VOIX, DEPART_TENU);
    VERIFIER(prises_ajouter(p) == PRISE_AJOUTEE, "une prise de plus");
    banc_ouvrir("synth_rec_prises");
    banc_attendre(8);
    banc_capture("Synth-Rec-Takes-nuage");
    son_regler(R_TONE_ON, 1);
    banc_attendre(2);
    banc_capture("Synth-Rec-Takes-push");
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    son_regler(R_SLICE_COUNT, 16);
    banc_ouvrir("synth_rec_tranches");
    banc_attendre(4);
    banc_capture("Synth-Rec-Slice-push");
}

static void essai(void)
{
    essai_patch();
    essai_sample();
    essai_prise_brute();
    essai_prise_en_nuage();
}
ESSAI_PAGE("export_form", essai)
