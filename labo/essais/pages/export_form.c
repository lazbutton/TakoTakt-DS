// TakoTakt Lab : l'essai de la page export_form (fiches L21 et T23), sur la fausse DS.
//
// Planches : Export-Patch, Export-Sample, Export-Note … Export-Tape. Les formes, ce
// que la page dit en haut et en bas pour chaque type, le bouton et les interrupteurs au
// stylet et aux touches. Ce que le fichier garde : essais/carte.c.

#include <stdlib.h>

#include <nds.h>

#include "banc.h"
#include "ds/carte.h"
#include "modele/type.h"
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
             && !strcmp(ui_essai_lecture(5), "is, with its loop."), "en haut : %s, « %s »", ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(banc_presente(CIBLE_BOUTON, ENREGISTRER) && !banc_presente(CIBLE_BOUTON, SUIVANT), "SAVE, pas NEXT");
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
    VERIFIER(!strcmp(ui_essai_lecture(1), "Cloud") && !strcmp(ui_essai_lecture(5), "it gets the take alone.")
             && banc_presente(CIBLE_BOUTON, ENREGISTRER), "en haut : %s, « %s »", ui_essai_lecture(1), ui_essai_lecture(5));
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

// ---------------------------------------------------------------------------
// Les neuf types

const char *export_form_essai(int quoi);    // 0 le mot, 1 quoi, 2 et 3 TakoTakt DS, 4 le poids, 5 la ligne du bas

// Une prise de « s » secondes : n coups, un tous les « tous » secondes, le premier au ras
// du début ; ou, « parle », autant de syllabes.
static void garder_des_coups(double s, int n, double tous, bool parle)
{
    const uint32_t nb = (uint32_t)(s * prise_freq());
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    const faux_fond_t fond = { .souffle = 20, .zero = 0 };
    for (int i = 0; i < n; i++)
    {
        const uint32_t ici = (uint32_t)((0.005 + i * tous) * prise_freq());
        const faux_voix_t voix = { .note = 55 + 2 * (i % 3), .debut = ici, .fin = ici + (uint32_t)(0.7 * tous * prise_freq()),
                                   .attaque = 0.03, .relache = 0.08, .force = 9000 };
        if (parle)
            faux_voix(x, nb, &voix);
        else
            faux_frappe(x, nb, ici, 14000 - 1200 * (i % 3), 60, 180 + 90 * (i % 4));
    }
    faux_convertir(x, nb, &fond, pcm);
    const prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "la prise n'est pas gardée");
    free(x);
    free(pcm);
}

// La page ouverte sur ce type : ce qu'elle dit tient dans l'écran, le poids est celui que
// la carte écrira, et SAVE est là.
static void lire_la_page(const char *quand)
{
    banc_ouvrir("export_form");
    for (int i = 0; i < 600 && type_avance() >= 0; i++)
        banc_attendre(1);
    banc_attendre(8);
    const char *mot = export_form_essai(0), *reste = export_form_essai(5);
    VERIFIER(!strcmp(ui_essai_lecture(0), "FORM") && !strcmp(ui_essai_lecture(1), mot), "%s : en haut %s, en bas %s", quand,
             ui_essai_lecture(1), mot);
    for (int i = 1; i <= 3; i++)
        VERIFIER(export_form_essai(i)[0] && k_largeur(F_TEXTE, export_form_essai(i)) <= LARGE, "%s : « %s » a %d pixels", quand,
                 export_form_essai(i), k_largeur(F_TEXTE, export_form_essai(i)));
    VERIFIER(k_largeur(F_CAP, export_form_essai(4)) <= LARGE, "%s : « %s » a %d pixels", quand, export_form_essai(4),
             k_largeur(F_CAP, export_form_essai(4)));
    VERIFIER(k_largeur(F_PETITE, reste) <= 186 - MARGE, "%s : « %s » a %d pixels", quand, reste, k_largeur(F_PETITE, reste));
    for (int i = 3; i <= 5; i++)
        VERIFIER(k_largeur(F_PETITE, ui_essai_lecture(i)) + k_largeur(F_GRANDE, mot) + 8 <= LARGE, "%s : « %s » passe sur %s", quand,
                 ui_essai_lecture(i), mot);
    uint32_t nappe;
    char poids[12];
    const uint32_t total = carte_poids(son(), &nappe);
    son_texte_poids(nappe ? nappe : total, poids);
    VERIFIER(total && strstr(export_form_essai(4), poids), "%s : « %s », le fichier aura %s", quand, export_form_essai(4), poids);
    // La première ligne aussi, quand le type ne sort pas la prise telle quelle.
    const int type = son_valeur(R_TYPE);
    if (type == TYPE_WAVE || type == TYPE_PLUCK || type == TYPE_TAPE)
        VERIFIER(strstr(ui_essai_lecture(6), poids), "%s : en haut « %s », le fichier aura %s", quand, ui_essai_lecture(6), poids);
    VERIFIER(banc_presente(CIBLE_BOUTON, ENREGISTRER) && !banc_presente(CIBLE_BOUTON, SUIVANT), "%s : SAVE, pas NEXT", quand);
}

static void dit(const char *quand, int quoi, const char *attendu)
{
    VERIFIER(!strcmp(export_form_essai(quoi), attendu), "%s : « %s » au lieu de « %s »", quand, export_form_essai(quoi), attendu);
}

// Sur la DS : ce qui se joue tel quel.
static void essai_types_ds(void)
{
    banc_titre("export_form : NOTE, KIT, LOOP, PLUCK, PAD, TAPE, et ce qu'il faut l'iPhone pour jouer");
    banc_demarrer();
    garder_des_coups(1.5, 6, 0.25, false);
    type_changer(TYPE_KIT);
    lire_la_page("KIT");
    dit("KIT", 0, "Kit");
    dit("KIT", 1, "Six hits, each on its key.");
    dit("KIT", 2, "In TakoTakt DS: one note, one hit.");
    dit("KIT", 5, "");
    VERIFIER(!strncmp(export_form_essai(4), "6 HITS · 16 K · ", 17) && !strcmp(ui_essai_lecture(3), "One file, six zones."),
             "KIT : « %s », « %s »", export_form_essai(4), ui_essai_lecture(3));
    banc_capture("Export-Kit");
    type_detail_ecrire()->coups[2].groupe = 1;
    type_detail_change();
    banc_attendre(3);
    dit("KIT étouffé", 5, "CHOKE stays in the Lab.");
    son_regler(R_SLICE_COUNT, 2);
    banc_attendre(3);
    dit("KIT à deux coups", 1, "Two hits, each on its key.");
    // Lu en nuage (REC › GRAIN) : la page le dit.
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    lire_la_page("KIT en nuage");
    dit("KIT en nuage", 2, "The iPhone plays them as clouds of");

    // Deux mesures à 124 : 3,87 s, un coup par croche.
    banc_demarrer();
    garder_des_coups(3.87, 16, 0.2419, false);
    type_changer(TYPE_LOOP);
    prise_tempo_poser(124000, 8);
    son_regler(R_SLICE_COUNT, 8);
    lire_la_page("LOOP");
    dit("LOOP", 0, "Loop");
    dit("LOOP", 1, "Two bars, cut in eight.");
    dit("LOOP", 2, "TakoTakt DS plays it at its own tempo,");
    VERIFIER(!strncmp(export_form_essai(4), "2 BARS AT 124 BPM · ", 21) && !strcmp(ui_essai_lecture(5), "124. It keeps time."),
             "LOOP : « %s », « %s »", export_form_essai(4), ui_essai_lecture(5));
    banc_capture("Export-Loop");
    son_regler(R_LOOP_TEMPO, 985);
    son_regler(R_LOOP_BARS, 0);
    banc_attendre(3);
    dit("LOOP d'une mesure", 1, "One bar, cut in eight.");
    VERIFIER(!strncmp(export_form_essai(4), "1 BAR AT 98.5 BPM · ", 21), "LOOP à 98,5 : « %s »", export_form_essai(4));

    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise gardée");
    lire_la_page("NOTE");
    dit("NOTE", 0, "Sample");
    dit("NOTE", 1, "One note, on every key.");
    dit("NOTE", 2, "TakoTakt DS: a synth track plays it");
    dit("NOTE", 5, "");
    banc_capture("Export-Note");
    son_regler(R_REC_LOOP, REC_LOOP_OFF);
    banc_attendre(3);
    VERIFIER(!strcmp(ui_essai_lecture(5), "is. It has no loop."), "NOTE sans boucle : « %s »", ui_essai_lecture(5));
    son_regler(R_REC_LOOP, REC_LOOP_ON);

    // La corde se calcule encore : ni zones ni poids à dire, ceux d'avant ne partiront pas.
    type_changer(TYPE_PLUCK);
    banc_ouvrir("export_form");
    dit("PLUCK, la corde en route", 4, "THE STRING IS TUNING");
    lire_la_page("PLUCK");
    dit("PLUCK", 1, "A string, struck by your hit.");
    VERIFIER(strstr(export_form_essai(4), "4 ZONES OF 2.4 S · "), "PLUCK : « %s »", export_form_essai(4));
    banc_capture("Export-Pluck");

    type_changer(TYPE_TAPE);
    son_regler(R_TAPE_AGE, 20);
    lire_la_page("TAPE");
    dit("TAPE", 0, "Tape");
    dit("TAPE", 2, "In TakoTakt DS a note sets its speed:");
    dit("TAPE", 5, "SPIN and AGE stay in the Lab.");
    banc_capture("Export-Tape");
    son_regler(R_TAPE_AGE, 0);
    banc_attendre(3);
    dit("TAPE sans AGE", 5, "SPIN stays in the Lab.");
    son_regler(R_TAPE_SPIN, 0);
    banc_attendre(3);
    dit("TAPE sans rien", 5, "");

    // La nappe : pas faite, puis faite.
    type_changer(TYPE_PAD);
    lire_la_page("PAD pas fait");
    dit("PAD pas fait", 1, "The pad is not made yet.");
    uint32_t nb;
    const int16_t *g = prise_gardee(&nb);
    VERIFIER(prise_faite_poser(g, nb, TYPE_PAD), "la nappe d'essai");
    prise_recuire();
    lire_la_page("PAD");
    dit("PAD", 0, "Sample");
    dit("PAD", 1, "An endless pad, with no seam.");
    VERIFIER(strstr(export_form_essai(4), " S LOOP · 16 K · "), "PAD : « %s »", export_form_essai(4));
    banc_capture("Export-Pad");
    prise_faite_oter();

    // Ce que la DS ne calcule pas : la page le dit.
    type_changer(TYPE_CLOUD);
    lire_la_page("CLOUD sur la DS");
    dit("CLOUD sur la DS", 0, "Cloud");
    dit("CLOUD sur la DS", 3, "The DS plays the take straight.");
    dit("CLOUD sur la DS", 5, "The iPhone can add a pad for the DS.");
    banc_capture("Export-Cloud-DS");
    type_changer(TYPE_TALK);
    lire_la_page("TALK sur la DS");
    dit("TALK sur la DS", 0, "Talk");
    type_changer(TYPE_WAVE);
    banc_ouvrir("export_form");
    dit("WAVE, la table en route", 4, "CUTTING THE CYCLES");
    lire_la_page("WAVE sur la DS");
    dit("WAVE sur la DS", 1, "Sixty-four cycles of your take.");
    son_regler(R_WAVE_SMOOTH, 0);           // chaque cycle quatre fois dans la table : ils sont toujours soixante-quatre
    lire_la_page("WAVE sans SMOOTH");
    dit("WAVE sans SMOOTH", 1, "Sixty-four cycles of your take.");

    // SAVE, au stylet et par A, d'un type comme d'un autre.
    type_changer(TYPE_KIT);
    banc_ouvrir("export_form");
    banc_touche(KEY_A);
    VERIFIER(page_est("export_save"), "SAVE par A : %s", ui_essai_page());
    banc_ouvrir("export_form");
    banc_toucher(CIBLE_BOUTON, ENREGISTRER);
    VERIFIER(page_est("export_save"), "SAVE au stylet : %s", ui_essai_page());

    // Plusieurs prises : chacune autour de sa note, puis chacune sur sa touche.
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise gardée");
    VERIFIER(prises_ajouter(essai_prendre(FAUX_VOIX, DEPART_TENU)) == PRISE_AJOUTEE, "une prise de plus");
    lire_la_page("NOTE à deux prises");
    dit("NOTE à deux prises", 1, "Two takes, each around its note.");
    VERIFIER(!strncmp(export_form_essai(4), "2 TAKES · 16 K · ", 18), "NOTE à deux prises : « %s »", export_form_essai(4));
    son_regler(R_TAKES_LAYOUT, TAKES_KIT);
    lire_la_page("NOTE en kit");
    dit("NOTE en kit", 1, "Two takes, each on its key.");
}

// Sur l'iPhone : le nuage et sa nappe, la table, la parole ; et trop lourd pour une DS.
static void essai_types_iphone(void)
{
    banc_titre("export_form : CLOUD et sa nappe, WAVE et sa table, TALK, un son trop lourd pour une DS");
    banc_demarrer();
    labo_puissance(true);
    garder_des_coups(2.6, 5, 0.5, true);
    type_changer(TYPE_CLOUD);
    lire_la_page("CLOUD");
    dit("CLOUD", 0, "Cloud");
    dit("CLOUD", 1, "The take, and its grains.");
    dit("CLOUD", 2, "The iPhone plays the cloud as it is.");
    dit("CLOUD", 5, "");
    VERIFIER(strstr(export_form_essai(4), " PAD FOR THE DS") && !strcmp(ui_essai_lecture(5), "it gets the pad."), "CLOUD : « %s », « %s »",
             export_form_essai(4), ui_essai_lecture(5));
    banc_capture("Export-Cloud");
    // Une boucle plus courte (EXPORT › LOOP) : une nappe plus légère.
    uint32_t avant, apres;
    carte_poids(son(), &avant);
    son_regler(R_EXPORT_LOOP, 0);
    lire_la_page("CLOUD, une boucle d'une seconde");
    carte_poids(son(), &apres);
    VERIFIER(apres && apres < avant / 2, "la nappe : %u puis %u octets", (unsigned)avant, (unsigned)apres);
    // Des tranches : une seule fenêtre ne vaudrait pas pour toutes.
    son_regler(R_SLICE_MODE, SLICE_HITS);
    lire_la_page("CLOUD en tranches");
    dit("CLOUD en tranches", 3, "The DS plays them straight.");
    dit("CLOUD en tranches", 5, "For a DS, render it first.");
    son_regler(R_SLICE_MODE, SLICE_OFF);

    type_changer(TYPE_TALK);
    lire_la_page("TALK");
    dit("TALK", 1, "Your words, on any key.");
    VERIFIER(strstr(export_form_essai(4), "SYLLABLE") && strstr(export_form_essai(4), "2.6 S"), "TALK : « %s »", export_form_essai(4));
    banc_capture("Export-Talk");

    // La table, faite par la page CLOUD (d'ici celle de WAVE).
    banc_demarrer();
    labo_puissance(true);
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise gardée");
    type_changer(TYPE_WAVE);
    banc_ouvrir("export_grain");
    banc_toucher(CIBLE_BOUTON, 2);          // WAVETABLE
    for (int i = 0; i < 2000 && !(rendu_sample() && rendu_sample()->cycle); i++)
        banc_attendre(1);
    lire_la_page("WAVE");
    dit("WAVE", 0, "Wave");
    dit("WAVE", 1, "Sixty-four cycles of your take.");
    dit("WAVE", 2, "TakoTakt DS plays it as an oscillator:");
    VERIFIER(!strncmp(export_form_essai(4), "64 CYCLES · ", 13), "WAVE : « %s »", export_form_essai(4));
    banc_capture("Export-Wave");

    // Quarante secondes à 32 kHz : l'iPhone les tient, pas une DS.
    banc_demarrer();
    labo_puissance(true);
    garder_des_coups(40, 40, 0.9, false);
    lire_la_page("quarante secondes");
    dit("quarante secondes", 5, "Too big for a DS: it holds 2 048 K.");
    banc_capture("Export-Note-Too-Big");
    labo_puissance(false);
}

static void essai(void)
{
    essai_patch();
    essai_sample();
    essai_prise_brute();
    essai_prise_en_nuage();
    essai_types_ds();
    essai_types_iphone();
}
ESSAI_PAGE("export_form", essai)
