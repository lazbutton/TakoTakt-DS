// TakoTakt Lab, essais : la carte du son (SELECT) et le retour (B), fiche T05.
//
//   make -C labo/essais navigation && (cd labo/essais && ./navigation)
//
// Toutes les pages y sont, celles du tour d'un onglet comprises, et elles seules ;
// de chaque page la carte mène à chaque autre en deux gestes et B en revient ; la
// croix, A, SELECT, L et R ; ce que dit l'écran du haut ; ce que la page tenait se
// lâche ; START, X et Y ; les sous-pages, l'accueil de PUSH, une source qui change.
// Les trois planches : captures/Map-….png.

#include "banc.h"
#include "coeur/synthe.h"
#include "ds/autre_jeu.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "faux_pince.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "prise_essai.h"

#define BLANC_ (K_BLANC | 0x8000)
#define MARQUE_ (K_MARQUE | 0x8000)

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

static bool lit(int quoi, const char *texte)
{
    return !strcmp(ui_essai_lecture(quoi), texte);
}

static bool vise(const char *nom)
{
    return plan_case() && !strcmp(plan_case()->nom, nom);
}

static couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

// Deux pages d'ici : une sous-page qui note ce qu'elle reçoit, une page du tour de
// NEW posée vide.
static int leves, dedans, pinces_levees;

static void essai_toucher(const stylet_t *s)
{
    leves += s->phase == STYLET_LEVE;
    dedans += s->phase == STYLET_LEVE && s->dedans;
}

static void essai_pincer(const pince_t *p)
{
    pinces_levees += p->phase == STYLET_LEVE;
}

static void essai_dessiner(void)
{
    k_bouton(1, 100, 100, 60, 22, "HOLD", BOUTON_CONTOUR);
}

static const page_t SOUS_PAGE =
{
    .nom = "essai_sous_page", .lieu = LIEU_SOUND, .rang = 3, .module = MODULE_AUCUN,
    .dessiner = essai_dessiner, .toucher = essai_toucher, .pincer = essai_pincer,
};
static const page_t VIDE = { .nom = "essai_vide", .lieu = LIEU_SOUND, .rang = 3, .rail = "EMPTY", .tour = 5, .module = MODULE_AUCUN };

static void __attribute__((constructor)) inscrire(void)
{
    pages_inscrire(&SOUS_PAGE);
    pages_inscrire(&VIDE);
}

// Toucher la case d'une page dans la carte ouverte.
static bool toucher_page(const char *nom)
{
    int id = plan_essai_id(page_nommee(nom)), x, y;
    if (id < 0 || !kit_centre(CIBLE_ONGLET, id, &x, &y))
        return false;
    banc_stylet(x, y);
    return true;
}

// Là pour le son du banc (des oscillateurs, ou une prise et son type) : c'est le socle qui le dit.
static bool pour(const page_t *p, bool prise)
{
    (void)prise;
    return page_pour_ce_son(p);
}

static void preparer(bool prise)
{
    banc_demarrer();
    if (prise)
        banc_prise(210);
}

// La case de l'autre ROM : celle qui n'est à aucune page.
#define AUTRE_ID (PLAN_CASE + 6 * 12)
#define B_FEUILLE_NON 0xF00             // pages.c

static void charger_net(void)
{
    son_t s;
    son_usine(&s, 0);
    son_charger(&s, "essai");
}

// ---------------------------------------------------------------------------

static void essai_planches(void)
{
    banc_titre("les planches : Map-Open, Map-Hidden, Map-Back");
    preparer(true);
    son_regler(R_SPACE_ON, 1);
    son_regler(P_COUPURE, 60);
    banc_ouvrir("play_keys");
    banc_ouvrir("synth_filter");
    page_focus_poser(1);
    banc_touche(KEY_SELECT);
    VERIFIER(plan_ouvert() && vise("synth_filter") && page_est("synth_filter"), "la carte, la croix où l'on est : %s", ui_essai_page());
    VERIFIER(lit(0, "MAP") && lit(1, "Filter") && lit(2, "SYNTH") && lit(3, "You are here. Touch a")
             && lit(4, "page, or move with the") && lit(5, "cross and press A."), "en haut : %s %s, « %s »", ui_essai_lecture(1),
             ui_essai_lecture(2), ui_essai_lecture(3));
    VERIFIER(!banc_presente(CIBLE_RAIL, 0) && !banc_presente(CIBLE_LIEU, 0) && !banc_presente(CIBLE_CASE, 0), "ni rail, ni page, ni barre");
    banc_capture("Map-Open");
    // Les traits : blanc sous FILTER (56 à 104), gris sous KEYS ; le point de SPACE.
    int x, y;
    VERIFIER(point(80, 93 + 19) == BLANC_ && point(71, 93 + 20) == BLANC_, "le trait blanc de la page");
    kit_centre(CIBLE_ONGLET, plan_essai_id(page_nommee("play_keys")), &x, &y);
    VERIFIER(point(x, 163 + 19) == MARQUE_, "le trait gris de celle où mène B");
    kit_centre(CIBLE_ONGLET, plan_essai_id(page_nommee("push_space")), &x, &y);
    VERIFIER(point(x, 128 + 3) == BLANC_, "le point de SPACE");
    kit_centre(CIBLE_ONGLET, plan_essai_id(page_nommee("push_tone")), &x, &y);
    VERIFIER(point(x, 128 + 3) != BLANC_, "TONE est éteint");
    // La croix : ↑ la source, → jusqu'à TOOLS.
    banc_touche(KEY_UP);
    for (int k = 0; k < 6 && !vise("synth_rec_outils"); k++)
        banc_touche(KEY_RIGHT);
    VERIFIER(vise("synth_rec_outils") && lit(1, "Tools") && lit(2, "SYNTH") && lit(3, "Stretch, pitch, clean:")
             && lit(4, "they rewrite the take.") && lit(5, "HISTORY undoes them."), "TOOLS : %s, « %s »", ui_essai_lecture(1),
             ui_essai_lecture(3));
    banc_capture("Map-Hidden");
    banc_touche(KEY_B);
    VERIFIER(!plan_ouvert() && page_est("synth_filter") && page_focus() == 1 && lit(0, "CUTOFF"), "B referme : %s, %s",
             ui_essai_page(), ui_essai_lecture(0));

    preparer(false);
    son_regler(R_STACK_ON, 1);
    son_regler(R_SPACE_ON, 1);
    banc_ouvrir("push_space");
    banc_ouvrir("play_keys");
    banc_touche(KEY_SELECT);
    VERIFIER(lit(3, "You are here. Touch a"), "à l'arrivée : « %s »", ui_essai_lecture(3));
    banc_touche(KEY_LEFT);
    VERIFIER(vise("play_phrase"), "← : PHRASE");
    banc_touche(KEY_RIGHT);
    VERIFIER(vise("play_keys") && lit(1, "Keys") && lit(2, "PLAY") && lit(3, "B goes back to SPACE,") && lit(4, "where you came from.")
             && lit(5, "B again: back here."), "la croix revenue : « %s »", ui_essai_lecture(3));
    banc_capture("Map-Back");
    banc_touche(KEY_B);
    banc_touche(KEY_B);
    VERIFIER(page_est("push_space"), "B, puis B : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("play_keys"), "et de nouveau : %s", ui_essai_page());
}

static void essai_contenu(void)
{
    for (int prise = 0; prise < 2; prise++)
    {
        banc_titre(prise ? "la carte d'une prise : toutes ses pages, elles seules" : "la carte d'oscillateurs : toutes ses pages, elles seules");
        preparer(prise);
        banc_touche(KEY_SELECT);
        int la = 0;
        for (int i = 0; i < pages_nb(); i++)
        {
            const page_t *p = pages_n(i);
            bool voulue = p->rail && p->rang >= 0 && p->dessiner && pour(p, prise);
            int id = plan_essai_id(p);
            VERIFIER((id >= 0) == voulue, "%s : %s", p->nom, id >= 0 ? "ne devrait pas y être" : "n'y est pas");
            if (id < 0)
                continue;
            la++;
            VERIFIER(banc_presente(CIBLE_ONGLET, id), "%s : pas de cible", p->nom);
            // Le mot tient dans sa case, sans toucher son voisin.
            for (int c = 0; c < kit_nb_cibles(); c++)
            {
                int g, j, x, y, l, h;
                kit_cible_n(c, &g, &j, &x, &y, &l, &h);
                if (g == CIBLE_ONGLET && j == id)
                    VERIFIER(k_largeur(F_CAP, page_mot(p)) + 4 <= l && x >= MARGE && x + l <= MARGE + LARGE, "%s : %d dans %d, à %d", p->nom,
                             k_largeur(F_CAP, page_mot(p)), l, x);
            }
        }
        // (Et TAKOTAKT DS, qui n'en est pas une.)
        VERIFIER(la + 1 == kit_nb_cibles(), "%d pages, %d cibles", la, kit_nb_cibles());
        static const char *const TOUR[] = { "synth_rec_grain", "synth_rec_outils", "synth_rec_tranches", "synth_rec_prises",
                                             "sound_import", "export_grain" };
        for (int k = prise ? 0 : 4; k < 6; k++)
            VERIFIER(plan_essai_id(page_nommee(TOUR[k])) >= 0, "%s, qui était derrière un onglet, n'y est pas", TOUR[k]);
        printf("  %d pages\n", la);
    }
}

// De chaque page, la carte mène à chaque autre en deux gestes ; B en revient, B y retourne.
static void essai_partout(void)
{
    for (int prise = 0; prise < 2; prise++)
    {
        banc_titre(prise ? "de chaque page à chaque autre, et retour : une prise" : "de chaque page à chaque autre, et retour : des oscillateurs");
        preparer(prise);
        int trajets = 0, avant = banc_echecs;
        for (int a = 0; a < pages_nb(); a++)
            for (int b = 0; b < pages_nb() && banc_echecs < avant + 5; b++)
            {
                const page_t *de = pages_n(a), *vers = pages_n(b);
                if (a == b || !de->rail || !vers->rail || !de->dessiner || !vers->dessiner || !pour(de, prise) || !pour(vers, prise))
                    continue;
                banc_ouvrir(de->nom);
                banc_touche(KEY_SELECT);
                VERIFIER(toucher_page(vers->nom) && page() == vers && !plan_ouvert(), "de %s à %s : %s", de->nom, vers->nom, ui_essai_page());
                trajets++;
                // SAVE garde B : c'est le CANCEL de son clavier.
                if (!strcmp(vers->nom, "export_save"))
                    continue;
                banc_touche(KEY_B);
                VERIFIER(page() == de, "B de %s : %s au lieu de %s", vers->nom, ui_essai_page(), de->nom);
                if (!strcmp(de->nom, "export_save"))
                    continue;
                banc_touche(KEY_B);
                VERIFIER(page() == vers, "B de nouveau, de %s : %s au lieu de %s", de->nom, ui_essai_page(), vers->nom);
            }
        VERIFIER(!son_modifie() && trajets > 400, "%d trajets, le son %s", trajets, son_modifie() ? "a changé" : "n'a pas changé");
    }
}

static void essai_croix(void)
{
    banc_titre("aux touches : la croix passe par toutes les cases, A ouvre, SELECT, L et R sautent");
    preparer(true);
    banc_touche(KEY_SELECT);
    // ↑ jusqu'en haut, puis chaque ligne en rond, de haut en bas.
    static bool vues[64];
    memset(vues, 0, sizeof(vues));
    for (int k = 0; k < 6; k++)
        banc_touche(KEY_UP);
    VERIFIER(plan_autre(plan_case()), "le haut : TAKOTAKT DS");
    banc_touche(KEY_DOWN);
    VERIFIER(plan_case()->lieu == LIEU_SOUND, "puis SOUND");
    for (int ligne = 0; ligne < 5; ligne++)
    {
        const page_t *premiere = plan_case();
        int n = 0;
        do
        {
            for (int i = 0; i < pages_nb(); i++)
                vues[i] |= pages_n(i) == plan_case();
            banc_touche(KEY_RIGHT);
        } while (plan_case() != premiere && ++n < 16);
        VERIFIER(plan_case() == premiere, "la ligne %d n'est pas en rond", ligne);
        banc_touche(KEY_LEFT);
        banc_touche(KEY_RIGHT);
        VERIFIER(plan_case() == premiere, "← puis →, ligne %d", ligne);
        banc_touche(KEY_DOWN);
    }
    for (int i = 0; i < pages_nb(); i++)
        VERIFIER(vues[i] == (plan_essai_id(pages_n(i)) >= 0), "%s : la croix n'y passe pas", pages_n(i)->nom);
    VERIFIER(plan_case()->lieu == LIEU_PLAY || plan_case()->lieu == LIEU_EXPORT, "le bas");
    banc_touche(KEY_B);
    // La colonne se garde : d'AMP, par la source qui n'a qu'OSC, à IMPORT, et retour.
    preparer(false);
    banc_ouvrir("synth_amp");
    banc_touche(KEY_SELECT);
    banc_touche(KEY_UP);
    VERIFIER(vise("synth_osc"), "↑ d'AMP : %s", plan_case()->nom);
    banc_touche(KEY_UP);
    VERIFIER(vise("sound_import"), "↑ : %s", plan_case()->nom);
    banc_touche(KEY_DOWN);
    banc_touche(KEY_DOWN);
    VERIFIER(vise("synth_amp"), "↓ ↓ : %s", plan_case()->nom);
    banc_touche(KEY_B);

    // SELECT et R vont au lieu d'après, L à celui d'avant, sur leur dernière page.
    banc_ouvrir("sound_history");
    banc_ouvrir("export_grain");
    banc_ouvrir("synth_env");
    banc_touche(KEY_SELECT);
    static const char *const LIEUX_[] = { "push_stack", "play_phrase", "export_grain", "sound_history", "synth_env" };
    for (int k = 0; k < 5; k++)
    {
        banc_touche(k & 1 ? KEY_R : KEY_SELECT);
        VERIFIER(vise(LIEUX_[k]), "le lieu d'après, %d : %s", k, plan_case()->nom);
    }
    for (int k = 3; k >= 0; k--)
    {
        banc_touche(KEY_L);
        VERIFIER(vise(LIEUX_[k]), "L : %s au lieu de %s", plan_case()->nom, LIEUX_[k]);
    }
    VERIFIER(page_est("synth_env"), "la page n'a pas bougé");
    banc_touche(KEY_A);
    VERIFIER(page_est("push_stack") && !plan_ouvert(), "A : %s", ui_essai_page());

    // A n'appuie que sur la carte : ni la page quittée, ni celle qui s'ouvre ne le voient.
    banc_ouvrir("sound_library");
    son_regler(P_RESO, 99);
    son_t s = *son();
    banc_ouvrir("synth_filter");
    page_focus_poser(0);                // TYPE : A seul y passerait au choix suivant
    banc_ouvrir("push_stack");
    banc_touche(KEY_SELECT);
    while (!vise("synth_filter"))
        banc_touche(vise("synth_env") ? KEY_LEFT : KEY_L);
    banc_tenir(KEY_A, 30);
    banc_attendre(3);
    VERIFIER(page_est("synth_filter") && !memcmp(&s.patch, &son()->patch, sizeof(s.patch)), "A tenu a réglé %s", ui_essai_page());
    banc_touche(KEY_SELECT);
    banc_touche(KEY_L);
    banc_tenir(KEY_A, 30);
    banc_attendre(3);
    VERIFIER(page_est("sound_library") && !feuille_ouverte() && !memcmp(&s.patch, &son()->patch, sizeof(s.patch)), "A a chargé un son");
    // Le suivant sert de nouveau.
    banc_ouvrir("synth_filter");
    int type = son_valeur(page()->cases[0]);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(page()->cases[0]) != type, "A, ensuite, sert de nouveau");
    // La page où l'on est, touchée : la carte se referme, sans faire le tour de l'onglet.
    banc_ouvrir("export_sample");
    banc_touche(KEY_SELECT);
    toucher_page("export_sample");
    VERIFIER(page_est("export_sample") && !plan_ouvert(), "sa propre case : %s", ui_essai_page());
    // Ailleurs que sur une case : rien.
    banc_touche(KEY_SELECT);
    banc_stylet(120, 10);
    banc_stylet(150, 66);
    VERIFIER(plan_ouvert() && page_est("export_sample"), "à côté des cases");
}

static void essai_dessous(void)
{
    banc_titre("la carte par-dessus : START, X et Y, et ce que la page tenait se lâche");
    preparer(false);
    son_regler(P_COUPURE, 90);
    banc_ouvrir("synth_filter");
    banc_touche(KEY_SELECT);
    banc_touche(KEY_START);
    VERIFIER(phrase_joue() && plan_ouvert(), "START joue la phrase");
    banc_touche(KEY_START);
    VERIFIER(!phrase_joue(), "START l'arrête");
    banc_tenir(KEY_X, 3);
    VERIFIER(historique_ecoute_depart() && plan_ouvert() && strstr(ui_essai_lecture(7), "as loaded"), "X : le départ, son bandeau");
    banc_attendre(2);
    VERIFIER(!historique_ecoute_depart() && lit(0, "MAP"), "X lâché");
    banc_tenir(KEY_Y, 10);
    VERIFIER(labo_voix() > 0, "Y : l'accord");
    banc_attendre(2);
    VERIFIER(plan_ouvert(), "la carte est restée");
    banc_touche(KEY_B);

    // Une page qui prend la croix et A pour elle (KEYS : OCTAVE, HOLD) ne les voit pas.
    banc_ouvrir("play_keys");
    int octave = son_valeur(R_PLAY_OCTAVE);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_LEFT);
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == octave, "la croix de la carte règle OCTAVE : %d", son_valeur(R_PLAY_OCTAVE));
    banc_touche(KEY_A);
    VERIFIER(page_est("play_phrase") && !son_valeur(R_PLAY_HOLD), "A de la carte : %s, HOLD %d", ui_essai_page(), son_valeur(R_PLAY_HOLD));
    banc_ouvrir("synth_filter");

    // Un réglage tenu : son geste se ferme, et le reste ne règle rien.
    page_focus_poser(1);
    int lignes = historique_nb_lignes(), avant = son_valeur(P_COUPURE);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_tenir(KEY_A | KEY_SELECT, 1);
    VERIFIER(plan_ouvert() && !son_geste_en_cours() && son_valeur(P_COUPURE) == avant + 1 && historique_nb_lignes() == lignes + 1,
             "A tenu : coupure %d, %d lignes de plus", son_valeur(P_COUPURE), historique_nb_lignes() - lignes);
    banc_tenir(KEY_A, 2);
    banc_attendre(2);
    VERIFIER(plan_ouvert() && page_est("synth_filter"), "A tenu depuis avant n'ouvre rien");
    banc_touche(KEY_B);
    int x, y;
    kit_centre(CIBLE_CASE, 1, &x, &y);
    banc_image(0, true, x, y);
    banc_image(0, true, x + 9, y);
    avant = son_valeur(P_COUPURE);
    banc_image(KEY_SELECT, true, x + 9, y);
    banc_image(0, true, x + 30, y);
    banc_image(0, false, x + 30, y);
    VERIFIER(plan_ouvert() && son_valeur(P_COUPURE) == avant && !son_geste_en_cours(), "le stylet sous la carte règle encore");
    banc_touche(KEY_B);

    // Une page reçoit un lever, hors de sa cible ; ses doigts aussi ; puis plus rien.
    banc_ouvrir("essai_sous_page");
    leves = dedans = pinces_levees = 0;
    kit_centre(CIBLE_BOUTON, 1, &x, &y);
    banc_image(0, true, x, y);
    banc_image(KEY_SELECT, true, x, y);
    VERIFIER(leves == 1 && dedans == 0, "le stylet : %d levers, %d sur la cible", leves, dedans);
    banc_image(0, true, x, y);
    banc_image(0, false, x, y);
    VERIFIER(leves == 1 && plan_ouvert() && vise("sound_new"), "un seul lever ; la croix sur l'onglet de la sous-page");
    banc_touche(KEY_B);
    faux_pince(true, 100, 60, 256);
    banc_attendre(2);
    banc_touche(KEY_SELECT);
    VERIFIER(pinces_levees == 1 && plan_ouvert() && !son_geste_en_cours(), "le pincement : %d levers", pinces_levees);
    faux_pince(false, 0, 0, 256);
    banc_attendre(2);
    faux_pince(true, 100, 60, 256);
    banc_attendre(2);
    faux_pince(false, 0, 0, 256);
    banc_attendre(2);
    VERIFIER(pinces_levees == 1 && !son_geste_en_cours(), "pincer la carte ne va pas à la page");

    // Une question ferme la carte, et B y répond non.
    static const feuille_t F = { .sur = "A QUESTION", .titre = "Yes or no?" };
    feuille_ouvrir(&F);
    banc_attendre(1);
    VERIFIER(feuille_ouverte() && !plan_ouvert(), "la question par-dessus la carte");
    banc_touche(KEY_SELECT);
    VERIFIER(!plan_ouvert(), "SELECT sous une question");
    banc_touche(KEY_B);
    VERIFIER(!feuille_ouverte() && page_est("essai_sous_page"), "B : non, sans quitter la page (%s)", ui_essai_page());
}

static void essai_retour(void)
{
    banc_titre("B : les sous-pages, l'accueil de PUSH, une source qui change");
    preparer(false);
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_library") && !page_retour(), "au démarrage, nulle part où revenir");
    // Record : à NEW, puis à la page d'avant NEW, jamais à Record.
    banc_ouvrir("synth_filter");
    banc_ouvrir("sound_new");
    banc_ouvrir("record");
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new"), "de Record : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("synth_filter"), "de NEW : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new"), "de FILTER : %s", ui_essai_page());
    // Une sous-page quittée pour une autre page : B saute par-dessus.
    banc_ouvrir("sound_projet");
    banc_ouvrir("synth_lfo");
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new"), "une sous-page ne se rouvre pas : %s", ui_essai_page());
    // Par la barre, par le rail, par R : B en revient aussi.
    banc_toucher(CIBLE_LIEU, LIEU_PLAY);
    banc_touche(KEY_R);
    banc_touche(KEY_B);
    VERIFIER(page_est("play_phrase"), "après R : %s", ui_essai_page());
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    banc_touche(KEY_B);
    VERIFIER(page_est("play_phrase"), "après la barre : %s", ui_essai_page());
    // L'accueil de PUSH : B en sort, et ne le rouvre pas.
    banc_toucher(CIBLE_LIEU, LIEU_PUSH);
    VERIFIER(page_est("push_accueil"), "l'accueil");
    banc_touche(KEY_SELECT);
    VERIFIER(vise("push_stack") && !lit(3, "You are here. Touch a"), "sur l'accueil, la croix part de STACK");
    banc_touche(KEY_B);
    banc_touche(KEY_B);
    VERIFIER(page_est("play_phrase"), "de l'accueil : %s", ui_essai_page());
    son_regler(R_SPACE_ON, 1);
    banc_ouvrir("push_accueil");
    VERIFIER(page_est("push_space"), "un module allumé : l'accueil laisse sa place (%s)", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("play_phrase"), "B passe l'accueil : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("push_space"), "et revient : %s", ui_essai_page());
    // OSC n'est plus là pour une prise : B mène à NOTE, qui a sa place.
    preparer(false);
    banc_ouvrir("synth_osc");
    banc_ouvrir("synth_amp");
    banc_prise(150);
    VERIFIER(page_retour() == page_nommee("synth_note"), "le trait gris irait à %s", page_retour() ? page_retour()->nom : "rien");
    banc_touche(KEY_B);
    VERIFIER(page_est("synth_note"), "d'AMP, une prise venue : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("synth_amp"), "et retour : %s", ui_essai_page());
    // La page à l'écran remplacée : B mène où il menait.
    preparer(false);
    banc_ouvrir("synth_lfo");
    banc_ouvrir("synth_osc");
    banc_prise(150);
    VERIFIER(page_est("synth_note"), "NOTE à la place d'OSC : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("synth_lfo"), "B : %s", ui_essai_page());
}

// Ce que chaque page dit d'elle : trois lignes, à côté de son nom sans passer dessous.
static void essai_phrases(void)
{
    for (int prise = 0; prise < 2; prise++)
    {
        banc_titre("ce que l'écran du haut dit de chaque page : écrit, et qui tient");
        preparer(prise);
        for (int i = 0; i < pages_nb(); i++)
        {
            const page_t *p = pages_n(i);
            // Une page posée vide (sa fiche pas encore passée) n'est nulle part : elle le dira en arrivant.
            if (p == &SOUS_PAGE || p == &VIDE || !p->dessiner)
                continue;
            VERIFIER(p->quoi[0] && p->quoi[1], "%s ne dit pas ce qu'elle est", p->nom);
            for (int k = 0; k < 3 && p->quoi[k]; k++)
                VERIFIER(strlen(p->quoi[k]) <= 24, "%s : « %s »", p->nom, p->quoi[k]);
        }
        // De deux pages : la sienne se dit autrement, à l'arrivée puis la croix revenue.
        for (int i = 0; i < pages_nb(); i++)
        {
            const page_t *p = pages_n(i);
            if (!p->rail || !p->dessiner || !pour(p, prise))
                continue;
            for (int fois = 0; fois < 3; fois++)
            {
                banc_ouvrir(p == page_nommee("sound_history") ? "sound_card" : "sound_history");
                if (fois)
                    banc_ouvrir(p->nom);
                banc_touche(KEY_SELECT);
                // Du haut, chaque ligne en rond puis celle d'en dessous.
                for (int k = 0; k < 6 && fois != 1; k++)
                    banc_touche(KEY_UP);
                for (int k = 0; k < 72 && (plan_case() != p || (fois == 2 && !plan_bouge())); k++)
                    banc_touche(k % 12 == 11 ? KEY_DOWN : KEY_RIGHT);
                VERIFIER(plan_case() == p, "%s : la croix n'y arrive pas", p->nom);
                int nom = MARGE + k_largeur(F_GRANDE, ui_essai_lecture(1)) + 4, bout = nom + k_largeur(F_TITRE, ui_essai_lecture(2));
                for (int k = 4; k <= 5; k++)
                    VERIFIER(MARGE + LARGE - k_largeur(F_PETITE, ui_essai_lecture(k)) >= bout + 4, "%s : « %s » passe sous %s %s (%d)",
                             p->nom, ui_essai_lecture(k), ui_essai_lecture(1), ui_essai_lecture(2), bout);
                banc_touche(KEY_B);
            }
        }
    }
}

// La case TAKOTAKT DS : l'autre ROM, sur la DS (ui/tako.c).
static void essai_takotakt(void)
{
    banc_titre("TAKOTAKT DS : passer à l'autre jeu");
    faux_carte(true);
    faux_autre_jeu(false, true, AUTRE_PRET);
    preparer(false);
    banc_ouvrir("sound_library");
    banc_touche(KEY_SELECT);
    VERIFIER(!banc_presente(CIBLE_ONGLET, AUTRE_ID), "une case sur l'iPhone");
    banc_touche(KEY_UP);
    VERIFIER(vise("sound_library"), "↑ de la première ligne : %s", plan_case()->nom);
    banc_touche(KEY_B);

    // À la croix : ↑ de SOUND, en haut à droite ; ce que dit l'écran du haut.
    faux_autre_jeu(true, true, AUTRE_PRET);
    const int departs = faux_autre_jeu_departs();
    banc_touche(KEY_SELECT);
    VERIFIER(banc_presente(CIBLE_ONGLET, AUTRE_ID), "pas de case sur la DS");
    banc_touche(KEY_UP);
    VERIFIER(plan_autre(plan_case()) && lit(1, "TakoTakt") && lit(2, "DS"), "↑ : %s, %s %s", plan_case()->nom,
             ui_essai_lecture(1), ui_essai_lecture(2));
    // Ses trois lignes tiennent à côté de son nom.
    for (int k = 3; k <= 5; k++)
        VERIFIER(MARGE + LARGE - k_largeur(F_PETITE, ui_essai_lecture(k)) >= MARGE + k_largeur(F_GRANDE, "TakoTakt") + 4 + k_largeur(F_TITRE, "DS") + 4,
                 "« %s » passe sous son nom", ui_essai_lecture(k));
    banc_capture("Map-TakoTakt");
    banc_touche(KEY_DOWN);
    VERIFIER(plan_case()->lieu == LIEU_SOUND, "↓ : %s", plan_case()->nom);
    banc_touche(KEY_UP);
    banc_touche(KEY_SELECT);
    VERIFIER(!plan_autre(plan_case()), "SELECT saute à un lieu");
    // SELECT, L et R ne passent jamais par elle.
    for (int k = 0; k < 12; k++)
    {
        banc_touche(k < 6 ? KEY_R : KEY_L);
        VERIFIER(!plan_autre(plan_case()), "L et R mènent à TAKOTAKT DS");
    }
    while (!plan_autre(plan_case()) && banc_images() < 100000)
        banc_touche(KEY_UP);

    // Rien à perdre : on part, le bandeau l'a dit, et la phrase s'est tue.
    phrase_lancer();
    banc_touche(KEY_A);
    VERIFIER(!plan_ouvert() && !feuille_ouverte() && !phrase_joue() && lit(7, "Back here: Réglages › Écran"), "A : « %s »",
             ui_essai_lecture(7));
    banc_touche(KEY_START);
    VERIFIER(!phrase_joue(), "START pendant qu'on part");
    banc_attendre(12);
    son_t s;
    VERIFIER(faux_autre_jeu_departs() == departs + 1 && carte_reprise(&s) && !strcmp(s.nom, son()->nom), "%d départs, %s",
             faux_autre_jeu_departs() - departs, son()->nom);

    // Des changements : la question d'abord. B reste, DROP part.
    son_regler(P_COUPURE, 33);
    for (int k = 0; k < 2; k++)
    {
        int x, y;
        banc_touche(KEY_SELECT);
        VERIFIER(kit_centre(CIBLE_ONGLET, AUTRE_ID, &x, &y), "pas de case");
        banc_stylet(x, y);
        VERIFIER(feuille_ouverte() && faux_autre_jeu_departs() == departs + 1, "au stylet : pas de question");
        if (k)
            banc_toucher(CIBLE_BOUTON, B_FEUILLE_NON);
        else
            banc_touche(KEY_B);
        banc_attendre(12);
        VERIFIER(faux_autre_jeu_departs() == departs + 1 + k && son_valeur(P_COUPURE) == 33, "%s : %d départs",
                 k ? "DROP" : "B", faux_autre_jeu_departs() - departs);
    }

    // Ce qui empêche de partir : une feuille le dit, le son n'a pas bougé.
    charger_net();
    static const struct { bool la; int lu; } REFUS[] = { { false, AUTRE_PRET }, { true, AUTRE_ILLISIBLE }, { true, AUTRE_MEMOIRE } };
    for (int k = 0; k < 4; k++)
    {
        faux_carte(k < 3);
        carte_init();
        if (k < 3)
            faux_autre_jeu(true, REFUS[k].la, REFUS[k].lu);
        tako_demander();
        banc_attendre(12);
        VERIFIER(feuille_ouverte() && lit(7, "") && faux_autre_jeu_departs() == departs + 2, "refus %d : rien ne le dit", k);
        if (k == 0)
            banc_capture("TakoTakt-Not-There");
        banc_touche(KEY_B);
        VERIFIER(!feuille_ouverte(), "refus %d : B", k);
    }
    // Un son de trois prises, enregistré : lâché pour faire de la place, il revient de la carte.
    faux_carte(true);
    carte_init();
    faux_autre_jeu(true, true, AUTRE_MEMOIRE);
    essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU));
    const bool trois = prises_ajouter(essai_prendre(FAUX_COUPS, DEPART_TENU)) == PRISE_AJOUTEE
                       && prises_ajouter(essai_prendre(FAUX_VOIX, DEPART_TENU)) == PRISE_AJOUTEE;
    char f[FICHIER_MAX];
    son_regler(R_TYPE, TYPE_KIT);
    son_nommer("Heavy");
    VERIFIER(trois && carte_enregistrer(son(), f), "un son de trois prises");
    son_marquer(false);
    const uint32_t version = prise_version();
    tako_demander();
    banc_attendre(12);
    VERIFIER(feuille_ouverte() && prise_version() != version && !strcmp(son()->nom, "Heavy") && prises_nb(son()) == 3 && !son_modifie(),
             "revenu : %s, %d prises", son()->nom, prises_nb(son()));
    banc_touche(KEY_B);

    // TRY AGAIN, la ROM copiée : on part.
    faux_carte(true);
    carte_init();
    faux_autre_jeu(true, false, AUTRE_PRET);
    tako_demander();
    faux_autre_jeu(true, true, AUTRE_PRET);
    banc_touche(KEY_A);
    banc_attendre(12);
    VERIFIER(faux_autre_jeu_departs() == departs + 3, "TRY AGAIN : %d départs", faux_autre_jeu_departs() - departs);
    carte_reprise(&s);
    // La fausse carte est un dossier que tous les programmes d'essai se partagent : Heavy,
    // laissé là, changerait ce que rencontrent les gestes au hasard d'interface.
    faux_carte_vider();
}

int main(void)
{
    essai_takotakt();
    essai_planches();
    essai_contenu();
    essai_croix();
    essai_dessous();
    essai_retour();
    essai_phrases();
    essai_partout();
    return banc_bilan("navigation");
}
