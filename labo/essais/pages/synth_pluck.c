// TakoTakt Lab : l'essai de la page synth_pluck (fiche T17), sur la fausse DS. Planches :
// Pluck-Page, Pluck-Feed.

#include <stdlib.h>

#include "../prise_essai.h"
#include "banc.h"
#include "modele/cuire_pluck.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "ui/kit.h"

// Un coup sec, comme celui de la planche : court, puis presque rien.
static void prendre(void)
{
    const uint32_t nb = prise_freq() / 2;
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(5);
    faux_frappe(x, nb, prise_freq() / 100, 30000, 45, 600);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 40 }, pcm);
    const prise_t p = { .pcm = pcm, .nb = nb, .debut = prise_freq() / 100 - 3 * prise_freq() / 1000, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(pcm);
    free(x);
}

static int attendre(void)
{
    int n = 0;
    while (pluck_avance() >= 0 && n < 3000)
    {
        banc_attendre(1);
        n++;
    }
    banc_attendre(4);
    return n;
}

static void essai(void)
{
    banc_titre("synth_pluck : PLUCK est livré, et sa page a l'onglet de SYNTH");
    banc_demarrer();
    prendre();
    VERIFIER(type_livre(TYPE_PLUCK), "PLUCK n'est pas livré");
    type_changer(TYPE_PLUCK);
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_page(), "synth_pluck") && !strcmp(page_mot(page()), "PLUCK"), "SYNTH ouvre %s", ui_essai_page());
    const int images = attendre();
    VERIFIER(images > 10 && prise_cuite() && prise_cuite()->nb_zones == 4, "%d images", images);

    banc_titre("synth_pluck : la planche, DECAY tenu");
    page_focus_poser(2);
    banc_attendre(3);
    VERIFIER(!strcmp(ui_essai_lecture(1), "2.4") && !strcmp(ui_essai_lecture(2), "s"), "en haut : %s %s", ui_essai_lecture(1),
             ui_essai_lecture(2));
    VERIFIER(banc_presente(CIBLE_POIGNEE, 0) && banc_presente(CIBLE_CASE, 1), "le carré de DECAY, la case HIT");
    banc_capture("Pluck-Page");

    banc_titre("synth_pluck : le carré se tire, et la corde suit");
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "pas de carré");
    banc_glisser(x, y, x + 25, y);
    banc_attendre(2);
    VERIFIER(son_valeur(R_PLUCK_DECAY) == 60 + 25 * 200 / 156 || son_valeur(R_PLUCK_DECAY) == 60 + (25 * 200 + 78) / 156,
             "DECAY %d", son_valeur(R_PLUCK_DECAY));
    VERIFIER(page_focus() == 2, "la case DECAY : %d", page_focus());
    VERIFIER(pluck_avance() >= 0, "rien ne cuit après le carré tiré");
    banc_capture("Pluck-Page-Tuning");
    attendre();
    // Touché sans glisser, il ne bouge pas.
    const int ou = son_valeur(R_PLUCK_DECAY);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "pas de carré");
    banc_stylet(x, y);
    VERIFIER(son_valeur(R_PLUCK_DECAY) == ou, "un toucher a réglé DECAY : %d", son_valeur(R_PLUCK_DECAY));

    banc_titre("synth_pluck : FEED, au stylet, HIT dit All et DECAY n'a plus d'objet");
    son_regler(R_PLUCK_DECAY, 60);
    attendre();
    banc_toucher(CIBLE_CASE, 7);
    banc_attendre(4);
    VERIFIER(son_valeur(R_PLUCK_FEED) == 1, "FEED %d", son_valeur(R_PLUCK_FEED));
    VERIFIER(!banc_presente(CIBLE_CASE, 1) && !banc_presente(CIBLE_POIGNEE, 0), "la case HIT ou le carré répondent encore");
    attendre();
    page_focus_poser(7);
    banc_attendre(3);
    banc_capture("Pluck-Feed");

    banc_titre("synth_pluck : sans FEED, la case HIT revient");
    banc_toucher(CIBLE_CASE, 7);
    banc_attendre(4);
    VERIFIER(son_valeur(R_PLUCK_FEED) == 0 && banc_presente(CIBLE_CASE, 1) && banc_presente(CIBLE_POIGNEE, 0), "FEED %d",
             son_valeur(R_PLUCK_FEED));

    banc_titre("synth_pluck : aux touches, HIT à All");
    page_focus_poser(1);
    for (int i = 0; i < 8; i++)
    {
        banc_tenir(KEY_A, 1);
        banc_tenir(KEY_A | KEY_UP, 1);
        banc_attendre(1);
    }
    attendre();
    VERIFIER(son_valeur(R_PLUCK_HIT) == 100, "HIT %d", son_valeur(R_PLUCK_HIT));
    banc_capture("Pluck-Page-All");

    banc_titre("synth_pluck : la case TYPE mène ailleurs, et revient");
    son_regler(R_TYPE, TYPE_NOTE);
    banc_attendre(4);
    VERIFIER(strcmp(ui_essai_page(), "synth_pluck"), "toujours la page PLUCK");
    son_regler(R_TYPE, TYPE_PLUCK);
    lieu_ouvrir(LIEU_SYNTH);
    banc_attendre(4);
    attendre();
    VERIFIER(!strcmp(ui_essai_page(), "synth_pluck") && prise_cuite()->nb_zones == 4, "au retour : %s", ui_essai_page());
}
ESSAI_PAGE("synth_pluck", essai)
