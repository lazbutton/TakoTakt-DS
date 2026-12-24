// TakoTakt Lab : la page push_stack (fiche L17).
//
// Planche : Push-Stack. À faire : les voix de la pile en points.
// Posée par le socle avec sa signature ; L17 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_STACK_VOICES, R_STACK_DETUNE, R_STACK_WIDTH, R_STACK_DRIFT, R_STACK_LOW_OCT, R_STACK_HIGH_OCT, R_STACK_PHASE,
};

// L'interrupteur du module : allumé, le son devient un sample.
#define INTER 0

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
    .nom = "push_stack",
    .lieu = LIEU_PUSH,
    .rang = 0,
    .rail = "STACK",
    .source = POUR_TOUTES,
    .module = MODULE_STACK,
    .vue = "champ",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
