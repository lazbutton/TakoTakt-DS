// TakoTakt Lab : l'essai de la page sound_history (fiche L15), sur la fausse DS.
//
// Planches : Sound-History, Sound-Unsaved (et Synth-Compare, le bandeau de X).
// Chaque geste au stylet et aux touches ; la question avant de perdre.

#include "banc.h"
#include "modele/hasard.h"
#include "modele/historique.h"
#include "modele/phrase.h"

// La planche : la coupure de 552 à 780 Hz, la pile (déjà allumée) de trois à
// cinq voix, SPACE.
static void trois_gestes(void)
{
    son_t s = *son();
    son_ecrire(&s, R_STACK_ON, 1);
    son_charger(&s, "Pad chaud loaded");
    son_regler(P_COUPURE, 67);
    son_regler(R_STACK_VOICES, 5);
    son_regler(R_SPACE_ON, 1);
}

static bool lit(int quoi, const char *attendu)
{
    return !strcmp(ui_essai_lecture(quoi), attendu);
}

// Le point plein est sur cette rangée : ses pixels, à gauche de la ligne.
static bool point_sur(int rangee)
{
    for (int y = 0; y < 4; y++)
        for (int x = 0; x < 4; x++)
            if ((dessin_image(BAS)[(42 + rangee * 23 + 9 + y) * LARGEUR + 13 + x] | 0x8000) == (K_NOIR | 0x8000))
                return false;
    return true;
}

static void essai_liste(void)
{
    banc_titre("sound_history : les lignes de la planche, toucher, la croix et A");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_history"), "la page ne s'ouvre pas");
    VERIFIER(lit(0, "NOW") && lit(1, "As loaded"), "sans geste : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(banc_presente(CIBLE_LIGNE, 1) && !banc_presente(CIBLE_LIGNE, 2), "deux lignes");
    banc_capture("Sound-History-Empty");

    trois_gestes();
    son_t depart = *historique_son_depart();
    son_t fin = *son();
    banc_ouvrir("synth_filter");
    banc_ouvrir("sound_history");
    VERIFIER(lit(0, "NOW") && lit(1, "3 changes"), "trois gestes : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(banc_presente(CIBLE_LIGNE, 4) && point_sur(0) && !point_sur(2), "cinq lignes, le point sur Now");

    // La croix : le cadre descend, le haut dit où mène la ligne ; rien ne change.
    banc_touche(KEY_DOWN);
    banc_touche(KEY_DOWN);
    banc_touche(KEY_DOWN);
    banc_attendre(1);
    VERIFIER(lit(0, "GO BACK TO") && lit(1, "Before cutoff") && lit(3, "Touch a line: the sound"), "la planche : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(!memcmp(son(), &fin, sizeof(son_t)), "la croix ne change pas le son");
    banc_tenir(KEY_Y, 90);
    banc_capture("Sound-History");
    // A : y revenir.
    banc_touche(KEY_A);
    banc_attendre(1);
    VERIFIER(!memcmp(son(), &depart, sizeof(son_t)) && historique_ici() == 3 && !son_modifie(), "A : avant la coupure");
    VERIFIER(point_sur(3) && !point_sur(0), "le point a suivi");
    banc_capture("Sound-History-Back");
    VERIFIER(!son_geste_en_cours(), "A n'ouvre pas de geste");

    // Au stylet : une autre ligne, puis Now.
    banc_toucher(CIBLE_LIGNE, 1);
    VERIFIER(historique_ici() == 1 && son_valeur(R_STACK_VOICES) == 5 && !son_valeur(R_SPACE_ON), "toucher « SPACE On » : avant lui");
    VERIFIER(lit(1, "Before space"), "en haut : %s", ui_essai_lecture(1));
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(!memcmp(son(), &fin, sizeof(son_t)) && lit(1, "3 changes"), "Now : le dernier son");
    banc_toucher(CIBLE_LIGNE, 4);
    VERIFIER(!memcmp(son(), &depart, sizeof(son_t)) && historique_changements() == 0 && lit(1, "The start"), "le départ : %s",
             ui_essai_lecture(1));

    // Un geste d'ailleurs, après ce retour : la suite n'est plus là.
    banc_ouvrir("synth_filter");
    page_focus_poser(1);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_attendre(1);
    banc_ouvrir("sound_history");
    VERIFIER(historique_nb_lignes() == 3 && lit(1, "1 change"), "un seul geste : %d lignes, %s", historique_nb_lignes(),
             ui_essai_lecture(1));

    banc_titre("sound_history : soixante-quatre gestes, le stylet et la croix font défiler");
    banc_demarrer();
    for (int k = 0; k < 80; k++)
        son_regler(P_COUPURE, 10 + k);
    son_t s = *son();
    banc_ouvrir("sound_history");
    banc_capture("Sound-History-Long");
    // Glisser vers le haut de trois lignes : on défile, on ne revient pas.
    banc_glisser(100, 130, 100, 130 - 3 * 23);
    VERIFIER(!memcmp(son(), &s, sizeof(s)) && historique_ici() == 0, "défiler ne change pas le son");
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(historique_ici() == 3, "la première à l'écran est la troisième : %d", historique_ici());
    banc_glisser(100, 60, 100, 190);
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(historique_ici() == 0, "revenu en haut : %d", historique_ici());
    // La croix jusqu'au bout, et A.
    for (int k = 0; k < 14; k++)
        banc_touche(KEY_RIGHT);
    banc_attendre(1);
    banc_capture("Sound-History-End");
    VERIFIER(lit(1, "The start"), "le bout de la liste : %s", ui_essai_lecture(1));
    banc_touche(KEY_UP);
    banc_touche(KEY_A);
    VERIFIER(historique_ici() == HISTORIQUE_MAX && son_valeur(P_COUPURE) == 25, "la plus ancienne : %d, coupure %d", historique_ici(),
             son_valeur(P_COUPURE));
    for (int k = 0; k < 80; k++)
        banc_touche(KEY_UP);
    VERIFIER(lit(0, "GO BACK TO") && lit(1, "Now"), "la première ligne, d'où l'on n'est pas : %s", ui_essai_lecture(1));
    // Les autres gestes communs passent : X, START, SELECT.
    banc_tenir(KEY_X, 2);
    VERIFIER(historique_ecoute_depart(), "X");
    banc_attendre(1);
    banc_touche(KEY_START);
    VERIFIER(phrase_joue(), "START");
    banc_touche(KEY_START);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_page(), "synth_osc"), "SELECT : %s", ui_essai_page());
}

static int suites;
static void suite(void)
{
    suites++;
    son_t s;
    son_usine(&s, prereglage_nomme("Cordes"));
    son_charger(&s, "Cordes loaded");
    haut_dire("LOADED", "Cordes", "", "", "", "", -1);
}

static void essai_question(void)
{
    enum { NON = 0xF00, OUI = 0xF01 };      // les deux boutons de la feuille (pages.c)
    banc_titre("sound_perdre : la planche, DROP, SAVE FIRST, B");
    banc_demarrer();
    suites = 0;
    sound_perdre("LOADING CORDES", suite);
    VERIFIER(suites == 1 && !feuille_ouverte(), "rien à perdre : pas de question");

    banc_demarrer();
    trois_gestes();
    son_t s = *son();
    banc_tenir(KEY_Y, 60);
    sound_perdre("LOADING CORDES", suite);
    banc_tenir(KEY_Y, 30);
    VERIFIER(feuille_ouverte() && suites == 1, "la question");
    VERIFIER(lit(0, "NOT SAVED") && lit(1, "3 changes") && lit(3, "Cutoff, Stack, Space.") && lit(4, "See HISTORY."),
             "en haut : %s, %s, %s", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(!strcmp(haut_vue_nom(), "spectre"), "la vue : %s", haut_vue_nom());
    banc_capture("Sound-Unsaved");

    // B : on revient, rien n'est perdu, l'écran du haut redevient celui de la page.
    banc_touche(KEY_B);
    banc_attendre(1);
    VERIFIER(!feuille_ouverte() && suites == 1 && !memcmp(son(), &s, sizeof(s)) && historique_changements() == 3, "B ne perd rien");
    VERIFIER(lit(0, "LOADED") && !strcmp(haut_vue_nom(), "portrait"), "le haut de la page : %s, %s", ui_essai_lecture(0), haut_vue_nom());

    // SAVE FIRST, au stylet et par A : la page de l'enregistrement, le son intact.
    for (int k = 0; k < 2; k++)
    {
        banc_ouvrir("sound_library");
        sound_perdre("LOADING CORDES", suite);
        banc_attendre(2);
        if (k)
            banc_touche(KEY_A);
        else
            banc_toucher(CIBLE_BOUTON, OUI);
        VERIFIER(!feuille_ouverte() && suites == 1 && !strcmp(ui_essai_page(), "export_save") && !memcmp(son(), &s, sizeof(s)),
                 "SAVE FIRST : %s", ui_essai_page());
    }
    // Enregistré : plus de question.
    son_marquer(false);
    banc_ouvrir("sound_library");
    sound_perdre("LOADING CORDES", suite);
    VERIFIER(suites == 2 && !feuille_ouverte(), "enregistré : pas de question");

    // DROP.
    trois_gestes();
    sound_perdre("LOADING CORDES", suite);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, NON);
    banc_attendre(1);
    VERIFIER(suites == 3 && !strcmp(son()->nom, "Cordes") && historique_nb_lignes() == 2 && !son_modifie(), "DROP : Cordes chargé");
    VERIFIER(lit(1, "Cordes"), "ce que dit la page chargée reste : %s", ui_essai_lecture(1));

    // Un seul changement, un tirage, un nom long.
    son_t t = *son();
    uint32_t graine = 3;
    VERIFIER(hasard_tirer(&t, &graine), "un tirage");
    son_charger(&t, "Random rolled");
    sound_perdre("ROLLING AGAIN", suite);
    VERIFIER(suites == 4, "un tirage pas touché se retire sans question");
    son_nommer("Un nom qui n'en finit pas");
    son_regler(P_RESO, 99);
    sound_perdre("KEEPING THE TAKE", NULL);
    banc_attendre(2);
    VERIFIER(lit(1, "1 change") && lit(3, "Resonance."), "un seul : %s, %s", ui_essai_lecture(1), ui_essai_lecture(3));
    banc_capture("Sound-Unsaved-Long");
    banc_toucher(CIBLE_BOUTON, NON);
    VERIFIER(!feuille_ouverte(), "sans suite : la feuille se ferme");
    // Beaucoup : la liste compte le reste.
    for (int id = P_FA; id <= P_AR; id++)
        son_regler(id, 77);
    sound_perdre("LOADING CORDES", suite);
    banc_attendre(2);
    banc_capture("Sound-Unsaved-Many");
    banc_touche(KEY_B);
    VERIFIER(suites == 4, "B");
}

static void essai_x(void)
{
    banc_titre("X tenu : le bandeau de la planche Synth-Compare");
    banc_demarrer();
    son_regler(P_COUPURE, 67);
    banc_ouvrir("synth_filter");
    page_focus_poser(1);
    banc_touche(KEY_START);
    banc_attendre(80);
    banc_tenir(KEY_X, 20);
    VERIFIER(synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 60 && son_valeur(P_COUPURE) == 67, "on entend le départ");
    banc_capture("Synth-Compare-historique");
    // Régler une case sous X : le son change, on entend toujours le départ.
    banc_tenir(KEY_X | KEY_A, 1);
    banc_tenir(KEY_X | KEY_A | KEY_RIGHT, 1);
    banc_tenir(KEY_X, 1);
    VERIFIER(son_valeur(P_COUPURE) == 68 && synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 60, "réglé sous X : %d", son_valeur(P_COUPURE));
    banc_attendre(1);
    VERIFIER(synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 68, "X lâché");
    banc_touche(KEY_START);
}

static void essai(void)
{
    essai_liste();
    essai_question();
    essai_x();
}
ESSAI_PAGE("sound_history", essai)
