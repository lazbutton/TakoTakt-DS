// TakoTakt Lab : la page push_space (fiche L17).
//
// Planche : Push-Space. À faire : les premiers échos et la queue.
// Posée par le socle avec sa signature ; L17 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_SPACE_TYPE, R_SPACE_SIZE, R_SPACE_DECAY, R_SPACE_DAMP, R_SPACE_PRE, R_SPACE_MIX,
};

// L'interrupteur du module : allumé, le son devient un sample.
#define INTER 3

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
    .nom = "push_space",
    .lieu = LIEU_PUSH,
    .rang = 3,
    .rail = "SPACE",
    .source = POUR_TOUTES,
    .module = MODULE_SPACE,
    .vue = "niveau",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
