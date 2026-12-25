// TakoTakt Lab : l'essai de la page synth_pad (fiche T20), sur la fausse DS. Planches :
// Pad-Page, Pad-Made.

#include <stdlib.h>

#include "../prise_essai.h"
#include "banc.h"
#include "modele/cuire_pad.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "ui/kit.h"

enum { B_FAIRE, B_ANNULER };
enum { CASE_FROM = 1, CASE_SPAN, CASE_SMEAR };

// La prise de la planche : 2,1 s, une voix qui s'éteint, un peu de silence devant.
static void prendre(void)
{
    const uint32_t f = prise_freq(), nb = 21 * f / 10;
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(8);
    faux_voix(x, nb, &(faux_voix_t){ .note = 57, .debut = f / 5, .fin = nb - f / 10, .attaque = 0.03, .relache = 0.1, .chute = 9,
                                     .vibrato = 20, .force = 26000 });
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 60 }, pcm);
    const prise_t p = { .pcm = pcm, .nb = nb, .debut = 0, .fin = nb, .note = 57 };
    VERIFIER(essai_garder(&p), "pas gardée");
    son_regler(R_REC_ROOT, 57);
    free(pcm);
    free(x);
}

static bool dit(int quoi, const char *texte) { return !strcmp(ui_essai_lecture(quoi), texte); }

static int attendre(void)
{
    int n = 0;
    while (pad_avance() >= 0 && n < 1000)
    {
        banc_attendre(1);
        n++;
    }
    banc_attendre(30);                      // les deux ondes se relèvent
    return n;
}

static void ouvrir(bool forte)
{
    banc_demarrer();
    labo_puissance(forte);
    prendre();
    type_changer(TYPE_PAD);
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(30);
}

static void essai(void)
{
    uint32_t nb;
    banc_titre("synth_pad : PAD est livré, et sa page a l'onglet de SYNTH");
    ouvrir(true);
    VERIFIER(type_livre(TYPE_PAD) && !strcmp(ui_essai_page(), "synth_pad") && !strcmp(page_mot(page()), "PAD"), "SYNTH ouvre %s",
             ui_essai_page());

    banc_titre("synth_pad : la planche, SMEAR tenu, la nappe pas faite");
    son_regler(R_PAD_FROM, 63);
    son_regler(R_PAD_SPAN, 31);
    son_regler(R_PAD_TONE, -10);
    page_focus_poser(CASE_SMEAR);
    banc_attendre(4);
    VERIFIER(dit(1, "80") && dit(2, "%") && dit(3, "How far the take is"), "en haut : %s %s", ui_essai_lecture(1), ui_essai_lecture(2));
    VERIFIER(banc_presente(CIBLE_BOUTON, B_FAIRE) && banc_presente(CIBLE_POIGNEE, 0) && banc_presente(CIBLE_POIGNEE, 1), "MAKE, les carrés");
    banc_capture("Pad-Page");

    banc_titre("synth_pad : les deux carrés, au stylet");
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "pas de carré");
    banc_stylet(x, y);
    VERIFIER(son_valeur(R_PAD_FROM) == 63 && page_focus() == CASE_FROM, "un toucher a réglé FROM : %d", son_valeur(R_PAD_FROM));
    banc_glisser(x, y, x + 40, y);
    VERIFIER(abs(son_valeur(R_PAD_FROM) - 98) <= 1 && son_valeur(R_PAD_SPAN) == 31, "FROM %d, SPAN %d", son_valeur(R_PAD_FROM),
             son_valeur(R_PAD_SPAN));
    banc_attendre(2);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 1, &x, &y), "pas de carré");
    banc_glisser(x, y, x + 200, y);
    VERIFIER(abs(son_valeur(R_PAD_FROM) + son_valeur(R_PAD_SPAN) - 210) <= 1 && page_focus() == CASE_SPAN, "SPAN %d", son_valeur(R_PAD_SPAN));
    banc_attendre(2);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 1, &x, &y), "pas de carré");
    banc_poser(x, y);
    banc_capture("Pad-Page-Held");
    banc_lever();

    banc_titre("synth_pad : CANCEL au stylet, puis B, arrêtent MAKE");
    banc_toucher(CIBLE_BOUTON, B_FAIRE);
    VERIFIER(pad_avance() >= 0, "MAKE ne part pas");
    banc_attendre(3);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ANNULER) && dit(0, "PAD") && dit(2, "%"), "en route : %s %s", ui_essai_lecture(0),
             ui_essai_lecture(1));
    banc_capture("Pad-Making");
    banc_toucher(CIBLE_BOUTON, B_ANNULER);
    VERIFIER(pad_avance() < 0 && !pad_boucle(&nb), "CANCEL");
    page_focus_poser(CASE_SMEAR);
    banc_touche(KEY_A);                     // A sur une case à course : le bouton plein
    VERIFIER(pad_avance() >= 0, "A : MAKE ne part pas");
    banc_touche(KEY_B);
    VERIFIER(pad_avance() < 0 && !strcmp(ui_essai_page(), "synth_pad"), "B : %d, %s", pad_avance(), ui_essai_page());

    banc_titre("synth_pad : MAKE jusqu'au bout, la planche Pad-Made");
    son_regler(R_PAD_FROM, 63);
    son_regler(R_PAD_SPAN, 31);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, B_FAIRE);
    const int images = attendre();
    VERIFIER(images > 5 && images < 120 && pad_boucle(&nb) && pad_a_jour(), "%d images", images);
    VERIFIER(page_focus() < 0 && dit(1, "Made") && dit(3, "Eight seconds that turn") && dit(5, "a setting, then AGAIN."), "en haut : %s, « %s »",
             ui_essai_lecture(1), ui_essai_lecture(3));
    VERIFIER(kit_cible_pleine() < 0, "AGAIN est plein sans rien de changé");
    banc_capture("Pad-Made");

    banc_titre("synth_pad : un réglage changé, AGAIN se remplit ; remis, il se vide");
    son_regler(R_PAD_SMEAR, 60);
    banc_attendre(3);
    VERIFIER(kit_cible_pleine() == B_FAIRE, "AGAIN n'est pas plein");
    banc_capture("Pad-Again");
    son_regler(R_PAD_SMEAR, 80);
    banc_attendre(3);
    VERIFIER(kit_cible_pleine() < 0, "remis, AGAIN reste plein");
    page_focus_poser(CASE_SMEAR);
    banc_attendre(3);
    VERIFIER(dit(0, "SMEAR"), "la case reprend l'écran du haut : %s", ui_essai_lecture(0));
    son_regler(R_PAD_LENGTH, 0);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, B_FAIRE);
    attendre();
    VERIFIER(dit(3, "Two seconds that turn") && pad_a_jour(), "deux secondes : « %s »", ui_essai_lecture(3));

    banc_titre("synth_pad : quitter la page n'arrête pas ce qui se fait");
    son_regler(R_PAD_SMEAR, 10);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, B_FAIRE);
    lieu_ouvrir(LIEU_PLAY);
    banc_attendre(4);
    VERIFIER(pad_avance() >= 0 && pad_boucle(&nb) && !pad_a_jour(), "en partant : %d", pad_avance());
    attendre();
    VERIFIER(pad_boucle(&nb) && pad_a_jour() && !strcmp(ui_essai_page(), "play_phrase"), "faite de %s", ui_essai_page());
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "synth_pad") && dit(1, "Made"), "au retour : %s", ui_essai_lecture(1));

    banc_titre("synth_pad : la case TYPE mène ailleurs, et revient");
    son_regler(R_TYPE, TYPE_NOTE);
    banc_attendre(4);
    VERIFIER(strcmp(ui_essai_page(), "synth_pad"), "toujours la page PAD");
    son_regler(R_TYPE, TYPE_PAD);
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "synth_pad") && prise_cuite()->zones[0].boucle, "au retour : %s", ui_essai_page());

    banc_titre("synth_pad : sur la DS, MAKE demande l'iPhone");
    ouvrir(false);
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_FAIRE) && dit(1, "Not here") && dit(4, "the iPhone. Here, it"), "en haut : %s",
             ui_essai_lecture(1));
    banc_capture("Pad-Page-DS");
}
ESSAI_PAGE("synth_pad", essai)
