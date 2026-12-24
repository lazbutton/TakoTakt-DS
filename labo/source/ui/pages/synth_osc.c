// TakoTakt Lab : la page synth_osc (fiche L10).
//
// Planche : Synth-Osc. À faire : les deux ondes dessinées d'après WAVE, WIDTH et MODE.
// Posée par le socle avec sa signature ; L10 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    P_FORME1, P_FORME2, P_DEMITONS, P_DESACCORD, P_LARGEUR, P_MODE, P_FM, P_ENV_MOD,
};

static void dessiner(void)
{
}

static void toucher(const stylet_t *s)
{
    (void)s;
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
    .nom = "synth_osc",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "OSC",
    .source = POUR_OSC,
    .module = MODULE_OSC,
    .vue = "onde",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
