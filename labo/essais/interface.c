// TakoTakt Lab, essais : toute l'interface sur la fausse DS.
//
// À chaque image, les invariants du banc (banc.h) : chaque écran égal à un
// dessin complet, la mémoire vidéo à jour, aucune cible sous 24 × 22. Puis :
// chaque page du plan est là, s'ouvre au stylet et aux touches ; les gestes
// communs (la croix, A tenu + croix, A seul, le stylet sur une case, B, L et
// R, SELECT, X et Y tenus, START ; la carte et le retour ont leur programme,
// navigation.c) ; l'écran du haut ; la feuille ; des gestes
// au hasard ; puis l'essai de chaque page (pages/<page>.c). Les captures vont
// dans captures/, au nom de la planche.

#include <stdlib.h>

#include "banc.h"
#include "modele/historique.h"
#include "modele/phrase.h"

extern const char *const PAGES_DU_PLAN[];

static bool page_est(const char *nom)
{
    return !strcmp(ui_essai_page(), nom);
}

// La carte, le lieu d'après, sa dernière page.
static void lieu_suivant(void)
{
    banc_touche(KEY_SELECT);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_A);
}

static void essai_demarrage(void)
{
    banc_titre("le démarrage : SOUND › LIBRARY, « Pad chaud » chargé");
    banc_demarrer();
    VERIFIER(page_est("sound_library") && ui_essai_lieu() == LIEU_SOUND, "la page au démarrage : %s", ui_essai_page());
    VERIFIER(!strcmp(son()->nom, "Pad chaud") && son_forme(son()) == FORME_PATCH && !son_modifie(), "le son : %s", son()->nom);
    VERIFIER(!strcmp(ui_essai_lecture(0), "LOADED") && !strcmp(ui_essai_lecture(1), "Pad chaud"), "en haut : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(banc_presente(CIBLE_RAIL, 0) && banc_presente(CIBLE_RAIL, 3), "le rail de SOUND : quatre pages");
    for (int l = 0; l < NB_LIEUX; l++)
        VERIFIER(banc_presente(CIBLE_LIEU, l), "le lieu %d dans la barre", l);
    VERIFIER(banc_presente(CIBLE_LECTURE, 0), "le bouton de lecture");
}

static void essai_pages(void)
{
    banc_titre("les pages : toutes celles du plan sont là, chacune a sa vue");
    banc_demarrer();
    int attendues = 0;
    for (int i = 0; PAGES_DU_PLAN[i]; i++, attendues++)
    {
        const page_t *p = page_nommee(PAGES_DU_PLAN[i]);
        VERIFIER(p != NULL, "la page %s n'est pas inscrite", PAGES_DU_PLAN[i]);
        if (!p)
            continue;
        VERIFIER(p->lieu < NB_LIEUX && p->rang < RAIL_MAX && p->nb_cases <= CASES_MAX, "%s : lieu %d, rang %d, %d cases",
                 p->nom, p->lieu, p->rang, p->nb_cases);
        VERIFIER(p->vue && haut_vue(p->vue), "%s : la vue « %s » n'est pas inscrite", p->nom, p->vue ? p->vue : "");
        for (int k = 0; k < p->nb_cases; k++)
            VERIFIER(p->cases[k] == R_AUCUN || (p->cases[k] >= 0 && p->cases[k] < NB_REGLAGES), "%s : la case %d", p->nom, k);
    }
    VERIFIER(attendues == 48 && pages_nb() >= attendues, "%d pages attendues, %d inscrites", attendues, pages_nb());
    // Chaque réglage du son a sa case quelque part (PHRASE se choisit par ses onglets).
    for (int id = 0; id < NB_REGLAGES; id++)
    {
        // (Une page posée vide, sans dessin, n'est nulle part : ses cases ne comptent pas.)
        int n = 0;
        for (int i = 0; i < pages_nb(); i++)
            for (int k = 0; pages_n(i)->dessiner && k < pages_n(i)->nb_cases; k++)
                n += pages_n(i)->cases[k] == id;
        bool inter = false;
        for (int j = 0; j < NB_MODULES_PUSH; j++)
            inter = inter || reglage_inter(j) == id;
        // Le nuage de la prise a vingt-cinq cases sur quatre feuilles : la page n'en
        // montre qu'une à la fois. TEMPO est dans PHRASE, à côté de FIT dans
        // TOOLS, et dans ce qui prend la place de PHRASE : BEAT et LOOP.
        bool nuage = reglage_du_nuage(id);
        if (inter || id == R_PLAY_PHRASE)
            VERIFIER(n == 0, "%s ne devrait pas avoir de case", REGLAGES[id].nom);
        else if (id == R_PLAY_TEMPO)
            VERIFIER(n == 4, "TEMPO est dans %d cases", n);
        else if (nuage)
        {
            // Quatre de ses réglages sont aussi des cases de la page CLOUD.
            const bool cloud = id == R_CLOUD_POSITION || id == R_CLOUD_SIZE || id == R_CLOUD_DENSITY || id == R_CLOUD_SPRAY_POS;
            VERIFIER(n <= 1 + cloud, "%s est dans %d cases", REGLAGES[id].nom, n);
        }
        // Les types (PLAN-TYPES.md) : leurs réglages n'ont de case qu'une fois leur page
        // livrée, et le micro par type qu'avec T10 ; la page d'un type reprend aussi des
        // cases de REC et de PLAY.
        else if (reglage_de_type(id) || (id >= R_JEU && id < R_MICRO_LENGTH) || id >= R_MICRO_TYPE)
            VERIFIER(n <= NB_TYPES, "%s est dans %d cases", REGLAGES[id].nom, n);
        // Ceux de la version 10 des projets : TakoTakt DS les règle, le Lab les garde.
        else if (id >= NB_PARAMS_V9 && id < NB_PARAMS)
            VERIFIER(n == 0, "%s est dans %d cases", REGLAGES[id].nom, n);
        else if (reglage_de_rec(id) || reglage_de_play(id))
            VERIFIER(n >= 1, "%s n'a pas de case", REGLAGES[id].nom);
        else
            VERIFIER(n == 1, "%s est dans %d cases", REGLAGES[id].nom, n);
    }

    banc_titre("les pages : chacune ouverte, ses écrans égaux à un dessin complet");
    for (int i = 0; i < pages_nb(); i++)
    {
        const page_t *p = pages_n(i);
        if (!page_pour_ce_son(p) || !p->dessiner)
            continue;       // celles d'une prise : plus bas, avec une prise ; les pages posées vides : avec leur fiche
        VERIFIER(banc_ouvrir(p->nom), "%s ne s'ouvre pas (%s)", p->nom, ui_essai_page());
        VERIFIER(!strcmp(haut_vue_nom(), p->vue), "%s : la vue est « %s »", p->nom, haut_vue_nom());
        banc_attendre(2);
    }

    banc_titre("les lieux et le rail au stylet, SELECT, L et R");
    banc_demarrer();
    static const char *const PREMIERES[NB_LIEUX] = { "sound_library", "synth_osc", "push_accueil", "play_phrase", "export_form" };
    static const int NB_RAIL[NB_LIEUX] = { 4, 6, 6, 2, 3 };
    for (int l = NB_LIEUX - 1; l >= 0; l--)
    {
        banc_toucher(CIBLE_LIEU, l);
        VERIFIER(ui_essai_lieu() == l && page_est(PREMIERES[l]), "le lieu %d s'ouvre sur %s", l, ui_essai_page());
        // (Au moins celles du plan : une page de plus dans un rail se pose sans passer par ici.)
        VERIFIER(banc_presente(CIBLE_RAIL, NB_RAIL[l] - 1), "le rail du lieu %d", l);
        for (int r = NB_RAIL[l] - 1; r >= 0; r--)
        {
            banc_toucher(CIBLE_RAIL, r);
            VERIFIER(page() && page()->lieu == l && page()->rang == r && page()->rail, "lieu %d, rang %d : %s", l, r,
                     ui_essai_page());
        }
    }
    // Un lieu retrouve sa dernière page.
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    banc_toucher(CIBLE_RAIL, 2);
    banc_toucher(CIBLE_LIEU, LIEU_PLAY);
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    VERIFIER(page_est("synth_filter"), "SYNTH retrouve FILTER : %s", ui_essai_page());
    // SELECT, SELECT, A : le lieu suivant, en rond.
    for (int k = 1; k <= NB_LIEUX; k++)
    {
        lieu_suivant();
        VERIFIER(ui_essai_lieu() == (LIEU_SYNTH + k) % NB_LIEUX, "SELECT : lieu %d", ui_essai_lieu());
    }
    // R : les douze modules dans l'ordre de la chaîne, puis de nouveau OSC ; L : à rebours.
    static const char *const CHAINE[NB_MODULES] = { "synth_osc", "synth_mix", "synth_filter", "synth_env", "synth_lfo",
                                                    "synth_amp", "push_stack", "push_motion", "push_chorus", "push_space",
                                                    "push_tone", "push_grain" };
    banc_ouvrir("synth_osc");
    for (int k = 1; k <= NB_MODULES; k++)
    {
        banc_touche(KEY_R);
        VERIFIER(page_est(CHAINE[k % NB_MODULES]), "R : %s au lieu de %s", ui_essai_page(), CHAINE[k % NB_MODULES]);
    }
    for (int k = NB_MODULES - 1; k >= 0; k--)
    {
        banc_touche(KEY_L);
        VERIFIER(page_est(CHAINE[k]), "L : %s au lieu de %s", ui_essai_page(), CHAINE[k]);
    }
    // L'accueil de PUSH, entre AMP et STACK.
    banc_ouvrir("push_accueil");
    banc_touche(KEY_R);
    VERIFIER(page_est("push_stack"), "R depuis l'accueil de PUSH : %s", ui_essai_page());
    banc_ouvrir("push_accueil");
    banc_touche(KEY_L);
    VERIFIER(page_est("synth_amp"), "L depuis l'accueil de PUSH : %s", ui_essai_page());
    // Ailleurs, l'onglet d'avant, d'après, en rond, sans changer de lieu.
    static const char *const RAILS[][5] =
    {
        { "sound_library", "sound_card", "sound_history", "sound_new", "sound_import" }, { "play_phrase", "play_keys" },
        { "export_form", "export_sample", "export_grain", "export_save" },      // IMPORT dans le tour de NEW, CLOUD dans celui de SAMPLE
    };
    static const int NB_ONGLETS[] = { 5, 2, 4 };
    for (int l = 0; l < 3; l++)
    {
        int n = NB_ONGLETS[l];
        banc_ouvrir(RAILS[l][0]);
        for (int k = 1; k <= 2 * n; k++)
        {
            banc_touche(KEY_R);
            VERIFIER(page_est(RAILS[l][k % n]), "R : %s au lieu de %s", ui_essai_page(), RAILS[l][k % n]);
        }
        for (int k = 2 * n - 1; k >= 0; k--)
        {
            // (L arrive sur la page du rail d'un onglet, pas au bout de son tour.)
            if (page_nommee(RAILS[l][k % n])->tour)
                continue;
            banc_touche(KEY_L);
            VERIFIER(page_est(RAILS[l][k % n]), "L : %s au lieu de %s", ui_essai_page(), RAILS[l][k % n]);
        }
    }
    // Aux touches seules, le lieu suivant puis R : chaque onglet de chaque lieu.
    banc_demarrer();
    int vues = 0;
    for (int l = 0; l < NB_LIEUX; l++)
    {
        for (int r = 0; r < NB_RAIL[l]; r++)
        {
            for (int k = 0; k < NB_RAIL[l] + 1 && !(ui_essai_lieu() == l && page()->rang == r); k++)
                banc_touche(KEY_R);
            vues += ui_essai_lieu() == l && page()->rang == r;
        }
        lieu_suivant();
    }
    VERIFIER(vues == 21, "%d onglets sur 21 aux touches", vues);
    // D'une sous-page : les voisins de son onglet.
    banc_ouvrir("record");
    banc_touche(KEY_L);
    VERIFIER(page_est("sound_history"), "L depuis Record : %s", ui_essai_page());
    banc_ouvrir("record");
    banc_touche(KEY_R);
    VERIFIER(page_est("sound_library"), "R depuis Record : %s", ui_essai_page());
    // B : d'une sous-page à la page du rail qui a son rang.
    banc_ouvrir("synth_env");
    banc_ouvrir("record");
    VERIFIER(page_est("record") && page()->rang == 3, "Record sous NEW");
    banc_touche(KEY_B);
    VERIFIER(page_est("sound_new"), "B revient à NEW : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(page_est("synth_env"), "B d'une page du rail : celle d'avant (%s)", ui_essai_page());

    banc_titre("une prise comme source : la page de sa note prend la place d'OSC");
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est("synth_osc"), "des oscillateurs : OSC");
    banc_prise(200);
    VERIFIER(page_est("synth_note") && !strcmp(haut_vue_nom(), "prise"), "la prise gardée : %s", ui_essai_page());
    banc_toucher(CIBLE_RAIL, 1);
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est("synth_note"), "le premier rang de SYNTH : %s", ui_essai_page());
    banc_touche(KEY_L);
    banc_touche(KEY_R);
    VERIFIER(page_est("synth_note"), "L puis R : %s", ui_essai_page());
    banc_capture("Synth-Note-socle");
    banc_toucher(CIBLE_RAIL, 1);
    VERIFIER(son_sans_objet(son(), P_MIX), "MIX sans objet sur une prise");
    banc_capture("Synth-Mix-Take-socle");
}

// La place (x, y) du centre d'une case.
static void centre_case(int place, int *x, int *y)
{
    VERIFIER(kit_centre(CIBLE_CASE, place, x, y), "la case %d n'est pas là", place);
}

static void essai_cases(void)
{
    banc_titre("les cases : la croix, A tenu + croix, A seul, le stylet");
    banc_demarrer();
    banc_ouvrir("synth_filter");
    // TYPE, CUTOFF, RESO, ENV / KEY, VELO, DRIVE.
    VERIFIER(page_focus() == 0, "la croix tient la première case : %d", page_focus());
    VERIFIER(!strcmp(ui_essai_lecture(0), "FILTER TYPE") && !strcmp(ui_essai_lecture(1), "Low"), "en haut : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    banc_touche(KEY_RIGHT);
    VERIFIER(page_focus() == 1, "→ : %d", page_focus());
    VERIFIER(!strcmp(ui_essai_lecture(0), "CUTOFF") && !strcmp(ui_essai_lecture(1), "552") && !strcmp(ui_essai_lecture(2), "Hz")
             && !strcmp(ui_essai_lecture(3), "26 Hz to 16.7 kHz"), "en haut : %s, %s %s, « %s »", ui_essai_lecture(0),
             ui_essai_lecture(1), ui_essai_lecture(2), ui_essai_lecture(3));
    banc_capture("Synth-Filter-socle");
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 5, "↓ : %d", page_focus());
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 6, "↓ au bas : %d", page_focus());
    banc_touche(KEY_RIGHT);
    VERIFIER(page_focus() == 0, "→ au bout : %d", page_focus());
    banc_touche(KEY_LEFT);
    VERIFIER(page_focus() == 6, "← au début : %d", page_focus());
    banc_touche(KEY_UP);
    VERIFIER(page_focus() == 2, "↑ : %d", page_focus());
    banc_touche(KEY_UP);
    VERIFIER(page_focus() == 2, "↑ en haut : %d", page_focus());
    page_focus_poser(3);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 3, "pas de case sous ENV : %d", page_focus());

    // A tenu + croix : ±1, ±10, un seul geste.
    page_focus_poser(1);
    int avant = historique_changements();
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_tenir(KEY_A, 1);
    VERIFIER(son_valeur(P_COUPURE) == 61, "A + → : %d", son_valeur(P_COUPURE));
    banc_tenir(KEY_A | KEY_UP, 1);
    banc_tenir(KEY_A, 1);
    VERIFIER(son_valeur(P_COUPURE) == 71, "A + ↑ : %d", son_valeur(P_COUPURE));
    banc_tenir(KEY_A | KEY_LEFT, 1);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_DOWN, 1);
    VERIFIER(son_valeur(P_COUPURE) == 60, "A + ←, A + ↓ : %d", son_valeur(P_COUPURE));
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    VERIFIER(page_focus() == 1 && historique_changements() == avant, "la croix ne bouge pas, le geste dure");
    banc_attendre(2);
    VERIFIER(son_valeur(P_COUPURE) == 61 && historique_changements() == avant + 1 && son_modifie(), "A lâché : un geste (%d)",
             historique_changements() - avant);
    // Aux bornes.
    for (int k = 0; k < 9; k++)
    {
        banc_tenir(KEY_A | KEY_UP, 1);
        banc_tenir(KEY_A, 1);
    }
    banc_attendre(1);
    VERIFIER(son_valeur(P_COUPURE) == 127, "au plus haut : %d", son_valeur(P_COUPURE));
    // A seul sur une case à choix : le suivant, en rond.
    page_focus_poser(0);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(P_FILTRE) == 1, "A seul sur TYPE : %d", son_valeur(P_FILTRE));
    for (int k = 0; k < REGLAGES[P_FILTRE].max; k++)
        banc_touche(KEY_A);
    VERIFIER(son_valeur(P_FILTRE) == 0, "et en rond : %d", son_valeur(P_FILTRE));
    // A tenu + croix sur une case à choix : un cran, pas deux (ce n'est pas A seul).
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(P_FILTRE) == 1, "A + → sur TYPE : %d", son_valeur(P_FILTRE));
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_LEFT, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(P_FILTRE) == 0, "A + ← : %d", son_valeur(P_FILTRE));
    // A seul sur une case à course : rien ne change.
    page_focus_poser(2);
    int reso = son_valeur(P_RESO);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(P_RESO) == reso, "A seul sur RESO : %d", son_valeur(P_RESO));

    // Le stylet : toucher une case la donne à la croix ; glisser la règle (à
    // droite ou en haut : plus), en un geste ; en haut, ce qu'elle valait.
    int x, y;
    centre_case(2, &x, &y);
    avant = historique_changements();
    banc_stylet(x, y);
    VERIFIER(page_focus() == 2 && son_valeur(P_RESO) == reso && historique_changements() == avant, "un toucher : la croix y va");
    banc_poser(x, y);
    banc_image(0, true, x + 20, y);
    VERIFIER(son_valeur(P_RESO) == reso + 20 && son_geste_en_cours(), "glissé à droite : %d", son_valeur(P_RESO));
    VERIFIER(!strcmp(ui_essai_lecture(3), "Was 20.") && !strcmp(ui_essai_lecture(4), "Lift the stylus:"), "en haut : « %s »",
             ui_essai_lecture(3));
    banc_image(0, true, x + 20, y - 15);
    VERIFIER(son_valeur(P_RESO) == reso + 35, "et vers le haut : %d", son_valeur(P_RESO));
    banc_image(0, true, x - 300, y);
    VERIFIER(son_valeur(P_RESO) == 0, "loin à gauche : %d", son_valeur(P_RESO));
    banc_image(0, true, x + 10, y);
    banc_image(0, false, x + 10, y);
    VERIFIER(son_valeur(P_RESO) == reso + 10 && historique_changements() == avant + 1 && !son_geste_en_cours(),
             "levé : %d, un geste", son_valeur(P_RESO));
    VERIFIER(!strcmp(ui_essai_lecture(3), "0 to 127"), "l'aide revient : « %s »", ui_essai_lecture(3));
    // Toucher une case à choix : le suivant.
    centre_case(0, &x, &y);
    banc_stylet(x, y);
    VERIFIER(son_valeur(P_FILTRE) == 1 && page_focus() == 0, "un toucher sur TYPE : %d", son_valeur(P_FILTRE));
    banc_glisser(x, y, x + 30, y);
    VERIFIER(son_valeur(P_FILTRE) == 3, "glissé de 30 : deux crans plus loin (%d)", son_valeur(P_FILTRE));

    banc_titre("une case sans objet : un tiret, rien ne la règle");
    banc_demarrer();
    banc_ouvrir("synth_osc");
    // WAVE 1, WAVE 2, SEMI, FINE / WIDTH, MODE, FM, ENV MOD : deux scies en Mix.
    page_focus_poser(4);
    banc_attendre(1);
    VERIFIER(!strcmp(ui_essai_lecture(0), "PULSE WIDTH") && !strcmp(ui_essai_lecture(1), "–"), "WIDTH sans objet : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_UP, 1);
    banc_attendre(2);
    centre_case(4, &x, &y);
    banc_glisser(x, y, x + 40, y);
    VERIFIER(son_valeur(P_LARGEUR) == 0 && !son_modifie(), "rien n'a bougé : %d", son_valeur(P_LARGEUR));
    banc_capture("Synth-Osc-socle");
    // Un carré : la largeur a un objet.
    page_focus_poser(0);
    banc_touche(KEY_A);
    centre_case(4, &x, &y);
    banc_glisser(x, y, x + 40, y);
    VERIFIER(son_valeur(P_FORME1) == 1 && son_valeur(P_LARGEUR) == 40, "un carré : WIDTH à %d", son_valeur(P_LARGEUR));

    banc_titre("chaque texte tient dans sa case, chaque nom aussi");
    for (int id = 0; id < NB_REGLAGES; id++)
    {
        const reglage_t *r = &REGLAGES[id];
        VERIFIER(k_largeur(F_CAP, r->nom) <= CASE_L + 4, "le nom « %s » fait %d pixels", r->nom, k_largeur(F_CAP, r->nom));
        int pire = 0, a = r->min;
        for (int v = r->min; v <= r->max; v++)
        {
            char t[TEXTE_CASE];
            reglage_texte_case(id, v, t);
            if (k_largeur(F_FORTE, t) > pire)
            {
                pire = k_largeur(F_FORTE, t);
                a = v;
            }
        }
        char t[TEXTE_CASE];
        reglage_texte_case(id, a, t);
        VERIFIER(pire <= CASE_L + 3, "%s : « %s » fait %d pixels, la case %d", r->nom, t, pire, CASE_L + 3);
        // En haut : l'aide tient à droite de la valeur.
        for (int k = 0; k < 3; k++)
            VERIFIER(k_largeur(F_PETITE, r->aide[k]) <= 124, "%s : l'aide « %s » fait %d pixels", r->nom, r->aide[k],
                     k_largeur(F_PETITE, r->aide[k]));
    }
}

static void essai_jeu(void)
{
    banc_titre("jouer : Y tenu, START, le bouton de lecture ; X tenu : le son de départ");
    banc_demarrer();
    VERIFIER(labo_voix() == 0 && !phrase_joue(), "au repos");
    banc_tenir(KEY_Y, 6);
    VERIFIER(phrase_essai_tenu() && labo_voix() >= 3, "Y tenu : %d voix", labo_voix());
    banc_attendre(1);
    VERIFIER(!phrase_essai_tenu(), "Y lâché");
    banc_touche(KEY_START);
    VERIFIER(phrase_joue(), "START lance");
    banc_capture("Lecture-socle");
    banc_touche(KEY_START);
    VERIFIER(!phrase_joue(), "START arrête");
    banc_toucher(CIBLE_LECTURE, 0);
    VERIFIER(phrase_joue(), "le bouton lance");
    banc_toucher(CIBLE_LECTURE, 0);
    VERIFIER(!phrase_joue(), "le bouton arrête");
    // START et Y marchent d'où qu'on soit.
    banc_ouvrir("export_form");
    banc_touche(KEY_START);
    banc_tenir(KEY_Y, 3);
    VERIFIER(phrase_joue() && phrase_essai_tenu(), "dans EXPORT aussi");
    banc_touche(KEY_START);

    banc_ouvrir("synth_filter");
    page_focus_poser(1);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_UP, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(P_COUPURE) == 70, "la coupure changée : %d", son_valeur(P_COUPURE));
    banc_tenir(KEY_X, 3);
    VERIFIER(historique_ecoute_depart() && synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 60 && son_valeur(P_COUPURE) == 70,
             "X tenu : on entend le départ, le son en cours ne change pas");
    banc_capture("Synth-Compare-socle");
    banc_attendre(2);
    VERIFIER(!historique_ecoute_depart() && synthe_lire_patch(PISTE_LABO)->p[P_COUPURE] == 70, "X lâché");
    VERIFIER(!strcmp(ui_essai_lecture(0), "CUTOFF"), "le réglage revient en haut : %s", ui_essai_lecture(0));
    // Un autre son chargé pendant que X est tenu : le bandeau dit celui-là.
    banc_tenir(KEY_X, 3);
    VERIFIER(!strcmp(ui_essai_lecture(7), "Pad chaud, as loaded"), "le bandeau : « %s »", ui_essai_lecture(7));
    son_t s;
    son_usine(&s, 1);
    son_charger(&s, "chargé");
    banc_tenir(KEY_X, 3);
    char attendu[40];
    snprintf(attendu, sizeof(attendu), "%s, as loaded", s.nom);
    VERIFIER(historique_ecoute_depart() && !strcmp(ui_essai_lecture(7), attendu), "un autre son sous X : « %s »",
             ui_essai_lecture(7));
    banc_attendre(2);
    VERIFIER(!historique_ecoute_depart() && !ui_essai_lecture(7)[0], "X lâché : « %s »", ui_essai_lecture(7));
}

static void essai_push(void)
{
    banc_titre("PUSH : l'interrupteur au stylet et par A, la forme qui devient SAMPLE");
    banc_demarrer();
    banc_toucher(CIBLE_LIEU, LIEU_PUSH);
    VERIFIER(page_est("push_accueil"), "PUSH s'ouvre sur son accueil : %s", ui_essai_page());
    banc_capture("Push-Off-socle");
    banc_toucher(CIBLE_RAIL, 0);
    VERIFIER(page_est("push_stack") && banc_presente(CIBLE_INTER, 0), "STACK et son interrupteur");
    VERIFIER(son_forme(son()) == FORME_PATCH, "rien d'allumé : un patch");
    banc_toucher(CIBLE_INTER, 0);
    VERIFIER(son_pousse(son(), 0) && son_forme(son()) == FORME_SAMPLE && son_modifie(), "STACK allumé : un sample");
    banc_capture("Push-Stack-socle");
    // A seul : sur une case à course, l'interrupteur.
    page_focus_poser(1);
    banc_touche(KEY_A);
    VERIFIER(!son_pousse(son(), 0) && son_forme(son()) == FORME_PATCH, "A seul sur DETUNE : éteint");
    banc_touche(KEY_A);
    VERIFIER(son_pousse(son(), 0), "et rallumé");
    // A tenu + croix règle la case, et ne compte pas comme A seul : l'interrupteur ne bouge pas.
    int ecart = son_valeur(R_STACK_DETUNE);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(R_STACK_DETUNE) == ecart + 1 && son_pousse(son(), 0), "A + → sur DETUNE : %d, STACK %s",
             son_valeur(R_STACK_DETUNE), son_pousse(son(), 0) ? "allumé" : "éteint");
    // Sur une case à choix : le choix suivant, pas l'interrupteur.
    page_focus_poser(0);
    int voix = son_valeur(R_STACK_VOICES);
    banc_touche(KEY_A);
    VERIFIER(son_pousse(son(), 0) && son_valeur(R_STACK_VOICES) == voix + 1, "A seul sur VOICES : %d voix",
             son_valeur(R_STACK_VOICES));
    for (int j = 1; j < NB_MODULES_PUSH; j++)
    {
        banc_toucher(CIBLE_RAIL, j);
        VERIFIER(page() && page()->module == MODULE_STACK + j && banc_presente(CIBLE_INTER, j), "le module %d", j);
        banc_toucher(CIBLE_INTER, j);
        VERIFIER(son_pousse(son(), j), "le module %d s'allume", j);
        if (j == MODULE_TONE - MODULE_STACK)
            banc_capture("Push-Tone-socle");
    }
    VERIFIER(son_nb_pousses(son()) == NB_MODULES_PUSH, "les six allumés");
}

static int reponses, derniere;

static void repondre(bool oui)
{
    reponses++;
    derniere = oui;
}

static void essai_feuille(void)
{
    banc_titre("la feuille : une question, deux boutons, rien d'autre ne répond");
    banc_demarrer();
    banc_ouvrir("synth_filter");
    static const feuille_t F =
    {
        .sur = "BEFORE LOADING CORDES", .titre = "Pad chaud has changes.",
        .lignes = { "Save them first?", "Dropped changes do not come back:", "HISTORY starts again with the new sound." },
        .non = "DROP", .oui = "SAVE FIRST", .reponse = repondre,
    };
    reponses = 0;
    feuille_ouvrir(&F);
    banc_attendre(2);
    VERIFIER(feuille_ouverte() && !banc_presente(CIBLE_CASE, 0), "la feuille a pris la place de la page");
    banc_capture("Feuille-socle");
    // Le rail, la barre, la croix, SELECT : rien.
    int x, y;
    kit_centre(CIBLE_RAIL, 0, &x, &y);
    banc_stylet(x, y);
    kit_centre(CIBLE_LIEU, LIEU_PLAY, &x, &y);
    banc_stylet(x, y);
    banc_touche(KEY_SELECT);
    banc_touche(KEY_R);
    VERIFIER(feuille_ouverte() && page_est("synth_filter") && reponses == 0, "elle tient : %s", ui_essai_page());
    banc_toucher(CIBLE_BOUTON, 0xF01);
    VERIFIER(!feuille_ouverte() && reponses == 1 && derniere == 1, "le bouton plein : oui");
    banc_attendre(1);
    VERIFIER(banc_presente(CIBLE_CASE, 0), "la page revient");
    feuille_ouvrir(&F);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, 0xF00);
    VERIFIER(!feuille_ouverte() && reponses == 2 && derniere == 0, "l'autre : non");
    feuille_ouvrir(&F);
    banc_attendre(2);
    banc_touche(KEY_A);
    VERIFIER(reponses == 3 && derniere == 1, "A : oui");
    feuille_ouvrir(&F);
    banc_attendre(2);
    banc_touche(KEY_B);
    VERIFIER(reponses == 4 && derniere == 0 && !feuille_ouverte(), "B : non");
    // Posé sur un bouton, levé ailleurs : pas de réponse.
    feuille_ouvrir(&F);
    banc_attendre(2);
    kit_centre(CIBLE_BOUTON, 0xF01, &x, &y);
    banc_image(0, true, x, y);
    banc_image(0, true, x - 100, y - 60);
    banc_image(0, false, x - 100, y - 60);
    VERIFIER(feuille_ouverte() && reponses == 4, "levé ailleurs : elle reste");
    banc_touche(KEY_B);
    // Ouverte pendant que le stylet tient une case : ce contact n'y répond
    // pas, et ne règle plus rien.
    int reso = son_valeur(P_RESO), avant = reponses;
    kit_centre(CIBLE_CASE, 2, &x, &y);
    banc_image(0, true, x, y);
    feuille_ouvrir(&F);
    banc_image(0, true, x + 30, y);
    banc_image(0, true, 213, 150);      // sur le bouton plein de la feuille
    banc_image(0, false, 213, 150);
    VERIFIER(feuille_ouverte() && reponses == avant && son_valeur(P_RESO) == reso && !son_geste_en_cours(),
             "une feuille ouverte sous le stylet : pas de réponse, rien de réglé (%d)", son_valeur(P_RESO));
    banc_touche(KEY_A);
    VERIFIER(!feuille_ouverte() && reponses == avant + 1, "puis elle répond");

    banc_titre("une page qui change sous le stylet : ce contact ne sert plus");
    banc_demarrer();
    banc_ouvrir("synth_filter");
    kit_centre(CIBLE_CASE, 2, &x, &y);
    banc_image(0, true, x, y);
    banc_image(0, true, x + 10, y);
    VERIFIER(son_valeur(P_RESO) == 30 && son_geste_en_cours(), "RESO glissée : %d", son_valeur(P_RESO));
    banc_image(KEY_R, true, x + 10, y);
    VERIFIER(!strcmp(ui_essai_page(), "synth_env") && !son_geste_en_cours(), "R pendant ce temps : %s, le geste est fermé",
             ui_essai_page());
    int attaque = son_valeur(P_AS);
    banc_image(0, true, x + 40, y);
    banc_image(0, false, x + 40, y);
    VERIFIER(son_valeur(P_RESO) == 30 && son_valeur(P_AS) == attaque, "le reste du contact ne règle rien");
    banc_stylet(x, y);
    VERIFIER(page_focus() == 2, "le contact suivant sert de nouveau : la croix sur la case %d", page_focus());
}

// Ce que l'écran du haut écrit d'un réglage, planche par planche.
static void essai_textes_des_planches(void)
{
    banc_titre("les textes du haut : ceux des planches");
    static const struct
    {
        const char *page;
        int place;
        int16_t avant[3][2];                    // les réglages de la planche
        const char *textes[6];
    } P[] =
    {
        { "synth_osc", 3, { { R_AUCUN } }, { "FINE", "+8", "cents", "–50 to +50", "Osc 2 against osc 1:", "the saws beat slowly." } },
        { "synth_mix", 3, { { P_UNISSON, 1 }, { R_AUCUN } }, { "UNISON", "2", "voices", "1 to 4, played live.", "More than 4:", "PUSH › STACK." } },
        { "synth_filter", 1, { { R_AUCUN } }, { "CUTOFF", "552", "Hz", "26 Hz to 16.7 kHz", "Square: across, cutoff;", "up, resonance." } },
        { "synth_env", 0, { { R_AUCUN } }, { "AMP ATTACK", "331", "ms", "1 ms to 10 s", "Squares: attack, decay", "and sustain, release." } },
        { "synth_lfo", 1, { { R_AUCUN } }, { "RATE", "0.33", "Hz", "0.05 to 20 Hz", "One turn every", "3 seconds." } },
        { "synth_amp", 0, { { R_AUCUN } }, { "VOLUME", "90", "", "0 to 127", "TakoTakt DS keeps", "this volume." } },
        { "push_stack", 0, { { R_STACK_ON, 1 }, { R_STACK_VOICES, 5 }, { R_AUCUN } },
          { "VOICES A NOTE", "5", "voices", "1 to 7", "3 notes: 15 voices.", "TakoTakt DS has 12." } },
        { "push_motion", 2, { { R_MOTION_ON, 1 }, { R_AUCUN } },
          { "MOTION 1 · TURNS", "1", "a loop", "1, 2, 3, 4, 6 or 8", "Whole turns: the loop", "closes without a seam." } },
        { "push_chorus", 1, { { R_CHORUS_ON, 1 }, { R_AUCUN } },
          { "RATE", "0.50", "Hz", "2 turns a loop", "Rates snap to the", "loop, like MOTION." } },
        { "push_space", 2, { { R_SPACE_ON, 1 }, { R_AUCUN } },
          { "DECAY", "3.2", "s", "0.3 to 12 s", "The tail turns in the", "loop. AMP R fades it." } },
        { "push_tone", 1, { { R_TONE_ON, 1 }, { R_TONE_MID, -3 }, { R_AUCUN } },
          { "MID", "–3", "dB", "–12 to +12 dB", "LEVEL Auto: measured,", "set like factory sounds." } },
    };
    for (unsigned i = 0; i < sizeof(P) / sizeof(P[0]); i++)
    {
        banc_demarrer();
        for (int k = 0; k < 3 && P[i].avant[k][0] != R_AUCUN; k++)
            son_regler(P[i].avant[k][0], P[i].avant[k][1]);
        banc_ouvrir(P[i].page);
        page_focus_poser(P[i].place);
        banc_attendre(2);
        for (int k = 0; k < 6; k++)
            VERIFIER(!strcmp(ui_essai_lecture(k), P[i].textes[k]), "%s : « %s », la planche dit « %s »", P[i].page,
                     ui_essai_lecture(k), P[i].textes[k]);
    }
    // Ce que dit le direct quand il ne joue pas toutes les voix demandées.
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    son_regler(R_STACK_VOICES, 7);
    son_regler(R_SPACE_ON, 1);
    banc_ouvrir("push_stack");
    page_focus_poser(0);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(4), "3 notes: 21 voices.") && !strcmp(ui_essai_lecture(5), "Live plays 12 of them."),
             "STACK à 7 et SPACE : « %s %s »", ui_essai_lecture(4), ui_essai_lecture(5));
    // Une prise à l'unisson (planche Synth-Mix-Take), un triangle, un LFO rapide ou lent.
    banc_prise(210);
    son_regler(P_UNISSON, 1);
    banc_ouvrir("synth_mix");
    page_focus_poser(3);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(3), "The take played twice,") && !strcmp(ui_essai_lecture(5), "More than 4: STACK."),
             "une prise à deux voix : « %s »", ui_essai_lecture(3));
    banc_demarrer();
    son_regler(P_FORME2, 2);
    banc_ouvrir("synth_osc");
    page_focus_poser(3);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(5), "the waves beat slowly."), "une scie et un triangle : « %s »", ui_essai_lecture(5));
    banc_ouvrir("synth_lfo");
    page_focus_poser(1);
    for (int v = 0; v <= 127; v++)
    {
        son_regler(P_LFO_VITESSE, v);
        banc_attendre(1);
        double hz = atof(ui_essai_lecture(1)), dit = atof(ui_essai_lecture(!strcmp(ui_essai_lecture(4), "One turn every") ? 5 : 4));
        if (!strcmp(ui_essai_lecture(5), "second."))
            dit = 1;
        double vrai = hz > 1 ? hz : 1 / hz;
        VERIFIER(hz > 0 && dit > vrai * 0.94 && dit < vrai * 1.06, "%s Hz : « %s %s »", ui_essai_lecture(1), ui_essai_lecture(4),
                 ui_essai_lecture(5));
    }
}

static void essai_haut(void)
{
    banc_titre("l'écran du haut : le nom, la forme et le poids, la chaîne, ce qu'une page dit");
    banc_demarrer();
    haut_dire("ON THE CARD", "654", "K", "4 zones · G1 to G4", "370 K left for samples", "in a project.", 640);
    banc_attendre(1);
    VERIFIER(!strcmp(ui_essai_lecture(1), "654") && !strcmp(ui_essai_lecture(4), "370 K left for samples"), "ce que dit la page");
    banc_capture("Haut-dire-socle");
    haut_dire("SAVE AS", "Brume large et longue", "", "takotakt/sons/", "brume_large.son", "", -1);
    banc_attendre(1);
    banc_ouvrir("synth_env");
    VERIFIER(!strcmp(ui_essai_lecture(0), "AMP ATTACK") && !strcmp(ui_essai_lecture(1), "331") && !strcmp(ui_essai_lecture(2), "ms"),
             "une autre page : sa case, %s %s %s", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(2));
    banc_capture("Synth-Env-socle");
    // Une grande majuscule accentuée : son accent n'est pas coupé.
    haut_dire("SAVE AS", "Été", "", "", "", "", -1);
    banc_attendre(2);
    int accent = 0;
    for (int y = 140; y < 144; y++)
        for (int x = MARGE; x < 40; x++)
            accent += (dessin_image(HAUT)[y * LARGEUR + x] | 0x8000) != K_NOIR;
    VERIFIER(accent > 8, "l'accent de « Été » : %d pixels", accent);
    // Un texte à cheval sur la découpe, ou dehors : les pixels de dessin.c.
    static uint16_t voulu[LARGEUR * HAUTEUR];
    uint32_t h = 11;
    int faux = 0;
    dessin_ecran(HAUT);
    for (int k = 0; k < 600; k++)
    {
        const police_t *p = k & 1 ? F_GRANDE : F_CAP;
        int x = (int)(hasard_suivant(&h) % 200), y = 20 + (int)(hasard_suivant(&h) % 130), haut = p == F_GRANDE ? 17 : 7;
        int cx = (int)(hasard_suivant(&h) % 250), cy = (int)(hasard_suivant(&h) % 180);
        for (int passe = 0; passe < 2; passe++)
        {
            d_clip_tout();
            d_rect(0, 0, LARGEUR, HAUTEUR, K_NOIR);
            d_clip(cx, cy, 1 + (int)(h >> 8) % 120, 1 + (int)(h >> 16) % 60);
            if (passe)
                k_texte(x, y, p, K_BLANC, "Égj 10 K");
            else
                d_texte(x, y + haut - p->ascendante, p, K_BLANC, "Égj 10 K");
            if (!passe)
                memcpy(voulu, dessin_image(HAUT), sizeof(voulu));
        }
        faux += memcmp(voulu, dessin_image(HAUT), sizeof(voulu)) != 0;
    }
    d_clip_tout();
    zones_oublier(HAUT);
    VERIFIER(faux == 0, "k_texte sous une découpe : %d textes sur 600 diffèrent", faux);
    haut_dire("NOTE", "tenue", "", "", "", "", -1);
    banc_attendre(1);
    haut_taire();
    banc_attendre(1);
    VERIFIER(!strcmp(ui_essai_lecture(0), "AMP ATTACK"), "haut_taire rend la case : %s", ui_essai_lecture(0));
    // Une vue inconnue : la place reste vide, sans rien casser.
    VERIFIER(!haut_vue("inconnue") && !strcmp(haut_vue_nom(), ""), "une vue qui n'existe pas");
    banc_attendre(2);
    VERIFIER(haut_vue("spectre"), "et une qui existe");
    banc_attendre(2);
    // Un nom long, un son modifié, un sample lourd : tout tient sur la ligne du nom.
    son_nommer("Nuit blanche et longue");
    son_regler(R_SPACE_ON, 1);
    son_regler(R_EXPORT_STEREO, 1);
    banc_attendre(2);
    banc_capture("Haut-nom-long-socle");
}

static void essai_hasard(void)
{
    banc_titre("des gestes au hasard : 4 000 images, les invariants à chacune");
    banc_demarrer();
    uint32_t graine = 20261224;
    static const uint32_t TOUCHES[] = { KEY_A, KEY_B, KEY_X, KEY_Y, KEY_L, KEY_R, KEY_START, KEY_SELECT, KEY_UP, KEY_DOWN,
                                        KEY_LEFT, KEY_RIGHT, KEY_A | KEY_RIGHT, KEY_A | KEY_UP, KEY_A | KEY_LEFT,
                                        KEY_A | KEY_DOWN };
    int avant = banc_echecs;
    for (int i = 0; i < 4000 && banc_echecs == avant; )
    {
        uint32_t h = hasard_suivant(&graine);
        int duree = 1 + (int)(h >> 8) % 4;
        if (h % 3 == 0)
        {
            // Une touche, tenue quelques images.
            uint32_t k = TOUCHES[(h >> 4) % (sizeof(TOUCHES) / sizeof(TOUCHES[0]))];
            banc_tenir(k, duree);
            banc_attendre(1);
            i += duree + 1;
        }
        else if (h % 3 == 1 && kit_nb_cibles() > 0)
        {
            // Une cible, touchée ou glissée.
            int g, id, x, y, l, ht;
            kit_cible_n((int)((h >> 4) % (uint32_t)kit_nb_cibles()), &g, &id, &x, &y, &l, &ht);
            int x0 = x + l / 2, y0 = y + ht / 2;
            if (h & 0x1000)
                banc_stylet(x0, y0);
            else
                banc_glisser(x0, y0, borner(x0 + (int)(hasard_suivant(&graine) % 121) - 60, 0, 255),
                             borner(y0 + (int)(hasard_suivant(&graine) % 81) - 40, 0, 191));
            i += 11;
        }
        else
        {
            // N'importe où, une touche tenue pendant ce temps une fois sur quatre.
            int x = (int)(hasard_suivant(&graine) % 256), y = (int)(hasard_suivant(&graine) % 192);
            uint32_t k = (h & 0x3000) ? 0 : TOUCHES[(h >> 4) % 8];
            banc_image(k, true, x, y);
            banc_image(k, true, x + 3, y);
            banc_image(0, false, x, y);
            i += 3;
        }
        // Le son en cours reste dans ses bornes.
        bool ok = true;
        for (int id = 0; id < NB_REGLAGES && ok; id++)
            ok = son_valeur(id) >= son_min(son(), id) && son_valeur(id) <= son_max(son(), id);
        VERIFIER(ok, "un réglage hors de ses bornes (image %d)", banc_images());
        // Une question peut rester ouverte (charger par-dessus des changements,
        // supprimer un son) : B la referme sans rien perdre, et le hasard reprend.
        if (feuille_ouverte())
            banc_touche(KEY_B);
        VERIFIER(page() != NULL && !feuille_ouverte(), "plus de page (image %d)", banc_images());
    }
}

int main(void)
{
    essai_demarrage();
    essai_pages();
    essai_cases();
    essai_jeu();
    essai_push();
    essai_feuille();
    essai_haut();
    essai_textes_des_planches();
    essai_hasard();
    banc_essais_des_pages();
    return banc_bilan("interface");
}
