// TakoTakt Lab : l'essai de la page export_save (fiche L18), sur la fausse DS.
//
// Planches : Export-Name, Export-Replace, Export-Saved. Nommer et enregistrer au
// stylet et à la croix : un patch, une prise, un sample rendu ; remplacer ; sans
// carte, pas rendu, trop lourd, l'écriture qui échoue.

#include <sys/stat.h>

#include "banc.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "moteur/rendu_sample.h"
#include "prise_essai.h"
#include "ui/clavier.h"

enum { B_REGLER = 1, B_NEUF, B_REGARDER, B_RENDRE };            // ceux de la page
enum { B_CLAVIER_ANNULER_ = 0xE00, B_CLAVIER_OK_ = 0xE01, B_NON = 0xF00, B_OUI = 0xF01 };

static void charger_usine(const char *nom)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (!strcmp(PREREGLAGES[i].nom, nom))
        {
            son_t s;
            son_usine(&s, i);
            son_charger(&s, "essai");
            return;
        }
    VERIFIER(0, "pas de préréglage %s", nom);
}

static void repartir(void)
{
    faux_carte_vider();
    banc_demarrer();
    charger_usine("Pad chaud");
    banc_ouvrir("export_form");
}

// Depuis une page d'EXPORT, comme ses boutons SAVE.
static void ouvrir_page(void)
{
    export_enregistrer();
    banc_attendre(2);
}

static void effacer_nom(void)
{
    for (int i = 0; i < NOM_MAX && clavier_nom()[0]; i++)
        banc_toucher(CIBLE_TOUCHE, 29);
}

// SAVE, ou REPLACE : « Saving… » d'abord, puis l'écriture (trois images).
static void enregistrer_au_stylet(int bouton)
{
    banc_toucher(CIBLE_BOUTON, bouton);
    banc_attendre(3);
}

static void taper_aurora(void)
{
    static const int AURORA[] = { 0, 6, 3, 8, 3, 0 };     // a u r o r a
    effacer_nom();
    for (int i = 0; i < 6; i++)
        banc_toucher(CIBLE_TOUCHE, AURORA[i]);
}

static void rendre(void)
{
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    for (int i = 0; i < 3000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    VERIFIER(rendu()->etat == RENDU_FINI, "rendu : état %d", rendu()->etat);
}

static fiche_son_t liste[16];

// Chercher si un nom est pris ouvre chaque fichier de la carte : une fois par
// enregistrement, la question comprise.
static void une_recherche(void)
{
    banc_titre("export_save : le nom ne se cherche qu'une fois, même pour remplacer");
    repartir();
    static const char *const NOMS[] = { "Aa", "Bb", "Cc", "Dd", "Ee" };
    char fichier[FICHIER_MAX];
    for (int i = 0; i < 5; i++)
    {
        son_nommer(NOMS[i]);
        VERIFIER(carte_enregistrer(son(), fichier), "%s", NOMS[i]);
    }
    son_nommer("Neuf");
    ouvrir_page();
    int avant = carte_essai_recherches();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    VERIFIER(carte_existe("neuf") && carte_essai_recherches() - avant == 5, "un nom neuf : %d fichiers ouverts pour 5",
             carte_essai_recherches() - avant);
    banc_ouvrir("export_form");
    ouvrir_page();
    avant = carte_essai_recherches();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    VERIFIER(feuille_ouverte(), "pas de question");
    enregistrer_au_stylet(B_OUI);
    VERIFIER(!clavier_ouvert() && carte_lister(liste, 16) == 6 && carte_essai_recherches() - avant == 6,
             "remplacé : %d fichiers ouverts pour 6", carte_essai_recherches() - avant);
    // BACK, un autre nom : il se cherche de nouveau, et rien n'écrase Neuf.
    son_regler(P_COUPURE, 33);
    banc_ouvrir("export_form");
    ouvrir_page();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    banc_toucher(CIBLE_BOUTON, B_NON);
    taper_aurora();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    son_t r;
    VERIFIER(carte_existe("aurora") && carte_charger("neuf", &r) && r.patch.p[P_COUPURE] != 33, "BACK puis un autre nom");
}

static void clavier_et_retour(void)
{
    banc_titre("export_save : le clavier, CANCEL et B ramènent à la page d'avant");
    repartir();
    ouvrir_page();
    VERIFIER(!strcmp(ui_essai_page(), "export_save") && clavier_ouvert(), "pas de clavier");
    VERIFIER(!strcmp(clavier_nom(), "Pad chaud"), "le nom « %s »", clavier_nom());
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_ANNULER_);
    VERIFIER(!strcmp(ui_essai_page(), "export_form") && !clavier_ouvert(), "CANCEL : %s", ui_essai_page());
    ouvrir_page();
    banc_touche(KEY_B);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "export_form"), "B : %s", ui_essai_page());
    // Ouverte par le rail : CANCEL revient à FORM.
    banc_ouvrir("export_sample");
    banc_ouvrir("export_save");
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_ANNULER_);
    VERIFIER(!strcmp(ui_essai_page(), "export_form"), "par le rail : %s", ui_essai_page());
    VERIFIER(carte_lister(liste, 16) == 0, "annuler a écrit");
}

static void patch(void)
{
    banc_titre("export_save : un patch, enregistré à la croix, puis KEEP SHAPING et NEW SOUND");
    repartir();
    son_regler(P_COUPURE, 70);
    ouvrir_page();
    VERIFIER(!strcmp(haut_vue_nom(), "portrait"), "vue %s", haut_vue_nom());
    // ↑ : les boutons du haut ; → : SAVE ; A.
    banc_touche(KEY_UP);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    banc_attendre(3);
    VERIFIER(!clavier_ouvert() && carte_existe("pad_chaud"), "pas enregistré à la croix");
    VERIFIER(!son_modifie(), "EDITED après SAVE");
    banc_capture("Export-Saved-patch");
    VERIFIER(banc_presente(CIBLE_BOUTON, B_REGLER) && banc_presente(CIBLE_BOUTON, B_NEUF), "les deux boutons");
    // Retrouvé dans CARD, et rouvert avec sa recette.
    son_t avant = *son(), r;
    VERIFIER(carte_lister(liste, 16) == 1 && liste[0].forme == FORME_PATCH && liste[0].recette,
             "dans la liste");
    VERIFIER(carte_charger("pad_chaud", &r) && r.patch.p[P_COUPURE] == 70
                 && !memcmp(r.lab, avant.lab, NB_REGLAGES_RECETTE * sizeof(r.lab[0])),
             "rouvert");

    // ← : KEEP SHAPING ; → : NEW SOUND ; B : continuer à régler.
    banc_touche(KEY_B);
    banc_attendre(2);
    VERIFIER(page() && page()->lieu == LIEU_SYNTH, "B : %s", ui_essai_page());
    banc_ouvrir("export_form");
    ouvrir_page();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    enregistrer_au_stylet(B_OUI);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(page() && page()->lieu == LIEU_SYNTH, "← A : %s", ui_essai_page());
    banc_ouvrir("export_form");
    ouvrir_page();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    enregistrer_au_stylet(B_OUI);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "A : %s", ui_essai_page());
    banc_ouvrir("export_form");
    ouvrir_page();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    enregistrer_au_stylet(B_OUI);
    banc_toucher(CIBLE_BOUTON, B_REGLER);
    VERIFIER(page() && page()->lieu == LIEU_SYNTH, "KEEP SHAPING : %s", ui_essai_page());
    banc_ouvrir("export_form");
    ouvrir_page();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    enregistrer_au_stylet(B_OUI);
    banc_toucher(CIBLE_BOUTON, B_NEUF);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "NEW SOUND : %s", ui_essai_page());
}

static void sample_des_planches(void)
{
    banc_titre("export_save : un sample rendu, les trois planches");
    repartir();
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    rendre();
    ouvrir_page();
    VERIFIER(clavier_ouvert() && !strcmp(haut_vue_nom(), "rendu"), "vue %s", haut_vue_nom());
    taper_aurora();
    VERIFIER(!strcmp(clavier_nom(), "Aurora"), "« %s »", clavier_nom());
    banc_capture("Export-Name");
    enregistrer_au_stylet(B_CLAVIER_OK_);
    VERIFIER(!feuille_ouverte() && carte_existe("aurora") && !strcmp(son()->nom, "Aurora"), "enregistré");

    // Une deuxième fois sous le même nom : la question.
    charger_usine("Pad chaud");
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    rendre();
    ouvrir_page();
    taper_aurora();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    VERIFIER(feuille_ouverte(), "pas de question");
    banc_capture("Export-Replace");
    banc_toucher(CIBLE_BOUTON, B_NON);
    VERIFIER(!feuille_ouverte() && clavier_ouvert() && !strcmp(clavier_nom(), "Aurora") && !strcmp(son()->nom, "Pad chaud"),
             "BACK : « %s »", son()->nom);
    // À la croix : SAVE, puis B (BACK), SAVE, puis A (REPLACE).
    banc_touche(KEY_UP);
    banc_touche(KEY_UP);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    banc_attendre(3);
    VERIFIER(feuille_ouverte(), "SAVE à la croix");
    banc_touche(KEY_B);
    VERIFIER(!feuille_ouverte() && clavier_ouvert(), "B");
    banc_touche(KEY_A);
    banc_attendre(3);
    banc_touche(KEY_A);
    banc_attendre(3);
    VERIFIER(!clavier_ouvert() && !strcmp(son()->nom, "Aurora") && !son_modifie(), "REPLACE : « %s »", son()->nom);
    banc_attendre(2);
    banc_capture("Export-Saved");
    VERIFIER(carte_lister(liste, 16) == 1 && liste[0].forme == FORME_SAMPLE && liste[0].zones == 4, "%d sons",
             carte_lister(liste, 16));
    son_t r;
    VERIFIER(carte_charger("aurora", &r) && r.lab[R_STACK_ON - NB_PARAMS] == 1 && r.lab[R_SPACE_ON - NB_PARAMS] == 1,
             "rouvert avec sa recette");
}

static void prise(void)
{
    banc_titre("export_save : une prise telle quelle");
    repartir();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas de prise");
    banc_attendre(2);
    ouvrir_page();
    VERIFIER(clavier_ouvert(), "pas de clavier");
    enregistrer_au_stylet(B_CLAVIER_OK_);
    VERIFIER(!clavier_ouvert() && carte_lister(liste, 16) == 1 && liste[0].forme == FORME_SAMPLE && liste[0].zones == 1,
             "la prise enregistrée");
    banc_capture("Export-Saved-prise");
    uint32_t nb;
    const int16_t *p = prise_gardee(&nb);
    static int16_t gardee[GARDEE_MAX];
    memcpy(gardee, p, nb * sizeof(int16_t));
    son_t r;
    VERIFIER(essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_TENU)), "l'autre prise");
    VERIFIER(carte_charger(liste[0].fichier, &r) && r.source == SOURCE_PRISE, "rouverte");
    uint32_t nb2;
    const int16_t *p2 = prise_gardee(&nb2);
    VERIFIER(nb2 == nb && !memcmp(p2, gardee, nb * 2), "la même prise");
}

// Le même La repris trois fois : une zone par prise, SAVE les enregistre.
static void prises_du_meme_la(void)
{
    banc_titre("export_save : trois prises de la même note");
    repartir();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas de prise");
    for (int k = 0; k < 2; k++)
        VERIFIER(prises_ajouter(essai_prendre(FAUX_VOIX, DEPART_TENU)) == PRISE_AJOUTEE, "pas ajoutée");
    banc_attendre(2);
    ouvrir_page();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    banc_attendre(2);
    banc_capture("Export-Saved-takes");
    VERIFIER(!clavier_ouvert() && strcmp(ui_essai_lecture(1), "Failed"), "SAVE : « %s », %s", ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(carte_lister(liste, 16) == 1 && liste[0].zones == 3, "%d sons", carte_lister(liste, 16));
}

static void sans_rendu(void)
{
    banc_titre("export_save : un son poussé pas rendu, ou trop lourd, mène au rendu");
    repartir();
    son_regler(R_SPACE_ON, 1);
    rendu_oublier();
    ouvrir_page();
    VERIFIER(!clavier_ouvert() && banc_presente(CIBLE_BOUTON, B_RENDRE), "pas de RENDER");
    banc_capture("Export-Save-not-rendered");
    banc_toucher(CIBLE_BOUTON, B_RENDRE);
    VERIFIER(!strcmp(ui_essai_page(), "export_sample"), "RENDER : %s", ui_essai_page());
    banc_ouvrir("export_save");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "export_sample"), "A : %s", ui_essai_page());

    son_regler(R_EXPORT_ZONES, 5);
    son_regler(R_EXPORT_HEAD, 3);
    son_regler(R_EXPORT_LOOP, 3);
    VERIFIER(son_poids(son()) > SAMPLES_MAX, "pas trop lourd : %u", (unsigned)son_poids(son()));
    banc_ouvrir("export_save");
    VERIFIER(banc_presente(CIBLE_BOUTON, B_RENDRE), "pas de SAMPLE");
    banc_capture("Export-Save-too-big");
    banc_toucher(CIBLE_BOUTON, B_RENDRE);
    VERIFIER(!strcmp(ui_essai_page(), "export_sample"), "SAMPLE : %s", ui_essai_page());
    VERIFIER(!carte_prete() || carte_lister(liste, 16) == 0, "écrit sans rendu");
}

static void sans_carte(void)
{
    banc_titre("export_save : sans carte, puis la carte revient");
    repartir();
    faux_carte(false);
    carte_regarder();
    ouvrir_page();
    VERIFIER(!clavier_ouvert() && banc_presente(CIBLE_BOUTON, B_REGARDER), "pas de LOOK AGAIN");
    banc_capture("Export-Save-no-card");
    banc_toucher(CIBLE_BOUTON, B_REGARDER);
    VERIFIER(!clavier_ouvert(), "la carte absente revenue");
    banc_touche(KEY_A);
    VERIFIER(!clavier_ouvert(), "A sans carte");
    faux_carte(true);
    banc_toucher(CIBLE_BOUTON, B_REGARDER);
    VERIFIER(clavier_ouvert(), "LOOK AGAIN");
}

static void echec(void)
{
    banc_titre("export_save : l'écriture échoue, le clavier reste, le son garde son nom");
    repartir();
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    FILE *f = fopen(FAUX_CARTE_RACINE "/takotakt/sons", "w");
    fclose(f);
    ouvrir_page();
    taper_aurora();
    enregistrer_au_stylet(B_CLAVIER_OK_);
    VERIFIER(clavier_ouvert() && !strcmp(son()->nom, "Pad chaud"), "l'échec : « %s »", son()->nom);
    banc_capture("Export-Save-failed");
}

static void essai(void)
{
    une_recherche();
    clavier_et_retour();
    patch();
    sample_des_planches();
    prise();
    prises_du_meme_la();
    sans_rendu();
    sans_carte();
    echec();
    faux_carte_vider();
}
ESSAI_PAGE("export_save", essai)
