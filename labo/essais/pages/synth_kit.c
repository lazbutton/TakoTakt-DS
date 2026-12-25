// TakoTakt Lab : l'essai de la page synth_kit (fiche T12), sur la fausse DS. Planche :
// Kit-Page.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/cuire_kit.h"
#include "modele/historique.h"
#include "modele/type.h"
#include "prise_essai.h"

// Les six coups de la planche, dans une prise de 2,4 s.
static void prendre(void)
{
    static const double PLACES[] = { 0.07, 0.21, 0.36, 0.52, 0.66, 0.82 }, FORCES[] = { 0.95, 0.6, 0.85, 0.5, 0.9, 0.62 };
    const uint32_t nb = 24 * prise_freq() / 10;
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(9);
    for (int k = 0; k < 6; k++)
        faux_frappe(x, nb, (uint32_t)(PLACES[k] * nb), 30000 * FORCES[k], 70, 190);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 60 }, pcm);
    const prise_t p = { .pcm = pcm, .nb = nb, .debut = nb / 20, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(pcm);
    free(x);
}

static int colonne(int bord)
{
    return 7 + (int)(((uint64_t)kit_bords()[bord] * 240 + son()->prise_trames / 2) / son()->prise_trames);
}

static bool sonne(int coup)
{
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE && S.voix[i].zone == coup + 1)
            return true;
    return false;
}

static void essai(void)
{
    banc_titre("synth_kit : la planche");
    banc_demarrer();
    prendre();
    VERIFIER(type_livre(TYPE_KIT), "KIT n'est pas livré");
    type_changer(TYPE_KIT);
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "synth_kit") && !strcmp(page_mot(page()), "KIT"), "SYNTH ouvre %s", ui_essai_page());
    VERIFIER(kit_nb() == 6 || kit_nb() == 7, "%d coups", kit_nb());
    const int gestes = historique_changements();
    int de, a;
    kit_centiemes(0, &de, &a);
    VERIFIER(son_valeur(R_KIT_START) == de && son_valeur(R_KIT_END) == a, "les cases START %d et END %d", son_valeur(R_KIT_START),
             son_valeur(R_KIT_END));
    VERIFIER(historique_changements() == gestes, "ouvrir la page a fait un geste");

    banc_titre("synth_kit : toucher un coup le choisit et le fait entendre");
    const int trois = kit_nb() - 4;         // le troisième de la planche (un début de prise peut compter pour un)
    banc_poser((colonne(trois) + colonne(trois + 1)) / 2, 50);
    VERIFIER(son_valeur(R_KIT_HIT) == trois && page_focus() == 1 && sonne(trois), "HIT %d", son_valeur(R_KIT_HIT));
    banc_lever();
    VERIFIER(!sonne(trois), "il sonne encore, le stylet levé");
    kit_centiemes(trois, &de, &a);
    VERIFIER(son_valeur(R_KIT_START) == de && son_valeur(R_KIT_END) == a, "START %d, END %d", son_valeur(R_KIT_START), son_valeur(R_KIT_END));
    son_regler(R_KIT_LEVEL, 2);
    son_regler(R_KIT_CHOKE, 1);
    banc_attendre(8);
    char touche[8], attendu[32];
    texte_note(kit_note(trois), touche);
    snprintf(attendu, sizeof(attendu), "It plays whole, on %s.", touche);
    VERIFIER(!strcmp(ui_essai_lecture(0), "HIT") && atoi(ui_essai_lecture(1)) == trois + 1 && !strcmp(ui_essai_lecture(3), attendu)
             && !strcmp(ui_essai_lecture(4), "CHOKE A: it cuts short"), "en haut : %s, %s", ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(strstr(ui_essai_lecture(6), "· KIT "), "l'étiquette : %s", ui_essai_lecture(6));
    banc_capture("Kit-Page");

    banc_titre("synth_kit : un carré tiré déplace sa coupe, et passe CUTS à Hand");
    const uint32_t avant = kit_bords()[trois], suivant = kit_bords()[trois + 1];
    const int x = colonne(trois);
    banc_glisser(x, 91, x + 10, 91);
    banc_attendre(2);
    VERIFIER(son_valeur(R_KIT_CUTS) == KIT_HAND && abs((int)(kit_bords()[trois] - avant) - (int)(son()->prise_trames / 24)) <= prise_freq() / 100
             && kit_bords()[trois + 1] == suivant, "la coupe : de %u à %u", (unsigned)avant, (unsigned)kit_bords()[trois]);
    VERIFIER(page_focus() == 2, "la case START : %d", page_focus());
    // Poussé contre l'autre : il s'arrête, et la case dit où.
    banc_glisser(colonne(trois), 91, 250, 91);
    banc_attendre(2);
    kit_centiemes(trois, &de, &a);
    VERIFIER(kit_bords()[trois] < kit_bords()[trois + 1] && son_valeur(R_KIT_START) == de, "START dit %d, la coupe %d", son_valeur(R_KIT_START), de);
    banc_capture("Kit-Page-Hand");

    banc_titre("synth_kit : aux touches");
    page_focus_poser(1);
    banc_tenir(KEY_A, 2);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_tenir(KEY_A, 2);
    banc_attendre(3);
    VERIFIER(son_valeur(R_KIT_HIT) == trois + 1, "A + droite : HIT %d", son_valeur(R_KIT_HIT));
    kit_centiemes(trois + 1, &de, &a);
    VERIFIER(son_valeur(R_KIT_START) == de && son_valeur(R_KIT_END) == a, "ses bords");
    page_focus_poser(3);
    banc_tenir(KEY_A, 2);
    banc_tenir(KEY_A | KEY_LEFT, 1);
    banc_tenir(KEY_A, 2);
    banc_attendre(3);
    VERIFIER(son_valeur(R_KIT_END) == a - 1 && kit_bords()[trois + 2] == (uint32_t)(a - 1) * prise_freq() / 100, "A + gauche : END %d", son_valeur(R_KIT_END));

    banc_titre("synth_kit : en parts égales, les bords du dedans ne se tirent pas");
    son_regler(R_KIT_CUTS, KIT_EQUAL);
    page_focus_poser(3);
    banc_attendre(3);
    VERIFIER(!banc_presente(CIBLE_POIGNEE, 0) && !banc_presente(CIBLE_POIGNEE, 1), "un carré à un bord qui ne se tire pas");
    VERIFIER(!strcmp(ui_essai_lecture(4), "holds. CUTS on Hand"), "en haut : %s", ui_essai_lecture(4));
    a = son_valeur(R_KIT_END);
    banc_tenir(KEY_A, 2);
    banc_tenir(KEY_A | KEY_LEFT, 1);
    banc_tenir(KEY_A, 2);
    banc_attendre(3);
    VERIFIER(son_valeur(R_KIT_END) == a, "END est passé à %d", son_valeur(R_KIT_END));
    banc_capture("Kit-Page-Equal");

    banc_titre("synth_kit : X tenu, seize coups, une prise qui n'est plus là");
    banc_tenir(KEY_X, 4);
    banc_attendre(3);
    son_regler(R_SLICE_COUNT, 16);
    son_regler(R_KIT_HIT, 15);
    banc_attendre(4);
    VERIFIER(kit_nb() == 16 && son_valeur(R_KIT_HIT) == 15, "%d coups", kit_nb());
    banc_capture("Kit-Page-16");

    banc_titre("synth_kit : un son d'avant, regardé, n'a pas changé");
    banc_demarrer();
    prendre();
    son_regler(R_SLICE_MODE, SLICE_HITS);
    son_marquer(false);
    static uint8_t un[RECETTE_TYPES_MAX], deux[RECETTE_TYPES_MAX];
    const int n = son_recette_ecrire(son(), un, sizeof(un));
    banc_ouvrir("synth_kit");
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "synth_kit") && son_valeur(R_KIT_END) < 800 && !son_modifie(), "la page : %s", ui_essai_page());
    banc_ouvrir("synth_filter");
    VERIFIER(son_recette_ecrire(son(), deux, sizeof(deux)) == n && !memcmp(un, deux, (size_t)n) && !son_modifie(), "sa recette a changé");

    banc_demarrer();
    banc_prise(210);
    type_changer(TYPE_KIT);
    banc_ouvrir("synth_kit");
    banc_attendre(4);
    VERIFIER(!kit_nb() && !banc_presente(CIBLE_SURFACE, 0), "sans prise");
}
ESSAI_PAGE("synth_kit", essai)
