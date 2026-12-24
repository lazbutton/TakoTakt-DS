// TakoTakt Lab : la page push_motion (fiche L17).
//
// Planche : Push-Motion. À faire : les deux courbes sur une boucle.
// Posée par le socle avec sa signature ; L17 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_MOTION_1_TO, R_MOTION_1_SHAPE, R_MOTION_1_TURNS, R_MOTION_1_DEPTH, R_MOTION_2_TO, R_MOTION_2_SHAPE, R_MOTION_2_TURNS, R_MOTION_2_DEPTH,
};

// L'interrupteur du module : allumé, le son devient un sample.
#define INTER 1

static void dessiner(void)
{
    k_inter(INTER, 220, 27, son_pousse(son(), INTER));
}

static void toucher(const stylet_t *s)
{
    if (k_appui(s, CIBLE_INTER, INTER))
        son_regler(reglage_inter(INTER), !son_pousse(son(), INTER));
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)appuyees;
    (void)tenues;
    (void)lachees;
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "push_motion",
    .lieu = LIEU_PUSH,
    .rang = 1,
    .rail = "MOTION",
    .source = POUR_TOUTES,
    .module = MODULE_MOTION,
    .vue = "mouvement",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
