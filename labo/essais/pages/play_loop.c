// TakoTakt Lab : l'essai de la page play_loop (LOOP de PLAY, fiche T15) : les cinq
// ordres au stylet et aux touches, les cases, la boucle qui tourne (conduite par
// modele/motif.h, comme le fera modele/phrase.c) et ce qu'en montrent les deux
// écrans. Planche : Loop-Play.

#include <stdlib.h>
#include <string.h>

#include "banc.h"
#include "modele/motif.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "ui/vues/loop_coups.h"
#include "../prise_essai.h"

// Huit coups, un par temps, deux mesures à 124 : une boucle de huit tranches.
static void garder_la_boucle(void)
{
    const uint32_t nb = (uint32_t)(3.871 * prise_freq());
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(9);
    for (int k = 0; k < 8; k++)
        faux_frappe(x, nb, (uint32_t)k * nb / 8, k % 2 ? 9000 : 16000, 60, k % 2 ? 0 : 70);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 60 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(x);
    free(pcm);
    type_changer(TYPE_LOOP);
    son_regler(R_LOOP_TEMPO, 1240);
    son_regler(R_PLAY_TEMPO, 150);
    banc_attendre(3);
}

// Une image, et la boucle avance d'autant (17 blocs : 1/60 s).
static void tourner(void)
{
    static a_jouer_t notes[A_JOUER_MAX];
    banc_image(0, false, 0, 0);
    const loop_coupes_t *c = loop_coupes();
    boucle_t b = { .ordre = son_valeur(R_PLAY_ORDER), .gate = son_valeur(R_PLAY_GATE), .swing = son_valeur(R_PLAY_SWING),
                   .tempo = son_valeur(R_PLAY_TEMPO), .velocite = son_valeur(R_PLAY_VELOCITY), .note = c->note };
    for (int i = 0; i < 17; i++)
        a_jouer_faire(notes, boucle_bloc(&b, (ordre_yours_t *)type_detail_ecrire()->ordre, notes));
}

static void arreter(void)
{
    static a_jouer_t notes[A_JOUER_MAX];
    a_jouer_faire(notes, boucle_arreter(notes));
}

static void essai(void)
{
    banc_titre("play_loop : les ordres et les cases");
    banc_demarrer();
    arreter();
    garder_la_boucle();
    VERIFIER(banc_ouvrir("play_loop"), "la page ne s'ouvre pas");
    banc_attendre(20);
    VERIFIER(!strcmp(haut_vue_nom(), "loop_coups"), "la vue est « %s »", haut_vue_nom());
    VERIFIER(loop_coupes()->n == 8 && loop_coupes()->note == son_valeur(R_REC_ROOT), "%d tranches, touche %d", loop_coupes()->n,
             loop_coupes()->note);
    VERIFIER(boucle_cases() == 8, "la boucle arrêtée n'est pas coupée : %d cases", boucle_cases());
    VERIFIER(!strcmp(ui_essai_lecture(0), "PLAYS AT") && !strcmp(ui_essai_lecture(1), "150")
             && !strcmp(ui_essai_lecture(3), "Found at 124. Each slice"),
             "en haut : « %s » « %s » « %s »", ui_essai_lecture(0), ui_essai_lecture(1), ui_essai_lecture(3));
    for (int o = NB_ORDRES - 1; o >= 0; o--)
    {
        banc_toucher(CIBLE_ONGLET, o);
        VERIFIER(son_valeur(R_PLAY_ORDER) == o, "l'onglet %d : l'ordre %d", o, son_valeur(R_PLAY_ORDER));
    }
    // Aux touches : la croix vers le haut depuis la première case.
    banc_touche(KEY_UP);
    VERIFIER(son_valeur(R_PLAY_ORDER) == ORDRE_DEMI, "croix haut : l'ordre %d", son_valeur(R_PLAY_ORDER));
    banc_toucher(CIBLE_CASE, 2);
    banc_attendre(2);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    VERIFIER(son_valeur(R_PLAY_GATE) == 99, "GATE à %d", son_valeur(R_PLAY_GATE));
    VERIFIER(!strcmp(ui_essai_lecture(0), "GATE"), "en haut pendant le réglage : « %s »", ui_essai_lecture(0));
    banc_attendre(3);

    // La planche : YOURS, trois cases changées, la sixième joue la cinquième tranche.
    banc_titre("play_loop : la boucle qui tourne");
    banc_demarrer();
    arreter();
    garder_la_boucle();
    static const uint8_t ORDRE[8] = { 1, 1, 3, 4, 5, 5, 5, 8 };
    memcpy(type_detail_ecrire()->ordre, ORDRE, sizeof(ORDRE));
    son_regler(R_PLAY_ORDER, ORDRE_YOURS);
    banc_ouvrir("play_loop");
    banc_attendre(20);
    banc_capture("Loop-Play-arretee");
    boucle_lancer();
    int tranche = -1, images = 0;
    while (boucle_place(&tranche) != 5 && images++ < 300)
        tourner();
    for (int i = 0; i < 6; i++)
        tourner();
    VERIFIER(boucle_place(&tranche) == 5 && tranche == 4, "la case %d joue la tranche %d", boucle_place(NULL), tranche);
    banc_attendre(2);
    banc_capture("Loop-Play");
    // La tête avance avec la boucle, et tient sur ses cases.
    int avant = boucle_tete();
    for (int i = 0; i < 6; i++)
        tourner();
    VERIFIER(boucle_tete() > avant, "la tête : %d puis %d", avant, boucle_tete());

    // Seize tranches, puis les attaques : les cases se serrent sans se chevaucher.
    arreter();
    son_regler(R_PLAY_ORDER, ORDRE_DROIT);
    son_regler(R_SLICE_COUNT, 16);
    banc_attendre(20);
    VERIFIER(loop_coupes()->n == 16, "%d tranches", loop_coupes()->n);
    banc_capture("Loop-Play-seize");
    son_regler(R_SLICE_MODE, SLICE_HITS);
    son_regler(R_SLICE_COUNT, 7);
    banc_attendre(20);
    VERIFIER(loop_coupes()->n >= 2 && loop_coupes()->n <= 7, "aux attaques : %d tranches", loop_coupes()->n);
    banc_capture("Loop-Play-attaques");
    arreter();
}
ESSAI_PAGE("play_loop", essai)
