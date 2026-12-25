// TakoTakt Lab : l'essai de la page synth_rec_tranches (SLICE, fiche E23 de
// PLAN-SAMPLER.md) : couper une prise, déplacer une coupe au stylet et aux touches,
// entendre une tranche.

#include <stdlib.h>

#include "banc.h"
#include "modele/prise_cuite.h"
#include "../prise_essai.h"

// Quatre frappes d'une demi-seconde.
static void garder_des_coups(void)
{
    const uint32_t nb = 2 * prise_freq();
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(5);
    for (int k = 0; k < 4; k++)
        faux_frappe(x, nb, (uint32_t)k * prise_freq() / 2, k % 2 ? 9000 : 16000, 60, k % 2 ? 0 : 70);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 60 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(x);
    free(pcm);
    banc_attendre(2);
}

static void essai(void)
{
    uint32_t b[TRANCHES_MAX + 1], c[TRANCHES_MAX + 1];
    banc_titre("synth_rec_tranches : sans la prise en mémoire");
    banc_demarrer();
    banc_prise(210);
    VERIFIER(banc_ouvrir("synth_rec_tranches"), "la page ne s'ouvre pas");
    banc_attendre(3);

    banc_titre("synth_rec_tranches : couper aux attaques, au stylet");
    banc_demarrer();
    garder_des_coups();
    banc_ouvrir("synth_rec_tranches");
    banc_capture("Synth-Rec-Slice-off");
    banc_toucher(CIBLE_CASE, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_SLICE_MODE) == SLICE_HITS && prise_tranches(b) == 4, "SLICES touché : %d tranches", prise_tranches(b));
    banc_capture("Synth-Rec-Slice");
    // Une coupe tirée de dix pixels, puis très finement, plus bas.
    int x1 = 8 + (int)((uint64_t)(b[1] - b[0]) * 239 / (b[4] - b[0]));
    banc_poser(x1, 46);
    banc_poser(x1 + 5, 46);
    banc_poser(x1 + 10, 46);
    banc_capture("Synth-Rec-Slice-tirer");
    prise_tranches(c);
    int pixel = (int)((b[4] - b[0]) / 239), loin = (int)(c[1] - b[1]);
    VERIFIER(abs(loin - 10 * pixel) <= pixel / 2 && c[2] == b[2], "tirée de dix pixels : %d trames", loin);
    banc_poser(x1 + 10, 80);
    banc_poser(x1 + 18, 80);
    prise_tranches(c);
    VERIFIER(abs((int)(c[1] - b[1]) - 11 * pixel) <= pixel / 2 + 2, "huit pixels plus bas : %d trames", (int)(c[1] - b[1]) - loin);
    banc_lever();
    VERIFIER(prise_coupes_retouchees() && son_modifie(), "pas retouchée");
    // Toucher une coupe ne la déplace pas ; loin de toutes, rien.
    prise_tranches(b);
    banc_stylet(8 + (int)((uint64_t)(b[2] - b[0]) * 239 / (b[4] - b[0])) + 3, 46);
    banc_glisser(40, 46, 50, 46);
    prise_tranches(c);
    VERIFIER(!memcmp(b, c, 5 * sizeof(b[0])), "une coupe touchée a bougé");
    // L'onde : la troisième tranche s'entend tant que le stylet y est.
    banc_poser(150, 80);
    banc_attendre(0);
    banc_poser(150, 80);
    VERIFIER(prise_tete() >= (int)b[2] && prise_tete() < (int)b[3], "la tranche sous le stylet : la tête à %d", prise_tete());
    banc_capture("Synth-Rec-Slice-ecoute");
    banc_lever();
    banc_toucher(CIBLE_BOUTON, 0);
    banc_attendre(2);
    VERIFIER(!prise_coupes_retouchees() && !banc_presente(CIBLE_BOUTON, 0), "BACK TO AUTO CUTS");

    banc_titre("synth_rec_tranches : aux touches seules");
    page_focus_poser(0);
    banc_touche(KEY_UP);
    VERIFIER(page_focus() < 0, "la croix monte aux coupes");
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(0), "CUT 2 OF 3"), "la dernière tenue au stylet : « %s »", ui_essai_lecture(0));
    banc_touche(KEY_LEFT);
    banc_attendre(1);
    VERIFIER(!strcmp(ui_essai_lecture(0), "CUT 1 OF 3"), "à gauche : « %s »", ui_essai_lecture(0));
    banc_touche(KEY_RIGHT);
    prise_tranches(b);
    banc_tenir(KEY_A, 3);
    VERIFIER(prise_tete() >= (int)b[2] && prise_tete() < (int)b[3], "A : la tranche d'après la coupe, la tête à %d", prise_tete());
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_UP, 1);
    banc_tenir(KEY_A, 1);
    banc_attendre(2);
    prise_tranches(c);
    VERIFIER(abs((int)(c[2] - b[2]) - 11 * (int)prise_freq() / 1000) <= 2, "A + croix : %d trames", (int)(c[2] - b[2]));
    banc_capture("Synth-Rec-Slice-coupe");
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 0, "la croix redescend");
    // Éteindre les tranches sous la croix.
    banc_touche(KEY_UP);
    son_regler(R_SLICE_MODE, SLICE_OFF);
    banc_attendre(2);
    VERIFIER(page_focus() == 0, "plus de coupes : la croix aux cases");
    // Seize tranches : une cible pour toutes.
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    son_regler(R_SLICE_COUNT, 16);
    banc_attendre(3);
    banc_capture("Synth-Rec-Slice-seize");
    // Quitter la page en tenant une tranche ne laisse pas sa note.
    banc_poser(60, 80);
    banc_attendre(0);
    page_ouvrir("synth_filter");
    banc_lever();
    banc_attendre(40);
    VERIFIER(labo_voix() == 0, "une note est restée : %d voix", labo_voix());
}
ESSAI_PAGE("synth_rec_tranches", essai)
