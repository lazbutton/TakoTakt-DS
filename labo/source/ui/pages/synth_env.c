// TakoTakt Lab : la page synth_env (fiche L11).
//
// Planche : Synth-Env. À faire : les deux enveloppes l'une sur l'autre, AMP | FILTER.
// Posée par le socle avec sa signature ; L11 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    P_AA, P_AD, P_AS, P_AR, P_FA, P_FD, P_FS, P_FR,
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
    .nom = "synth_env",
    .lieu = LIEU_SYNTH,
    .rang = 3,
    .rail = "ENV",
    .source = POUR_TOUTES,
    .module = MODULE_ENV,
    .vue = "niveau",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
