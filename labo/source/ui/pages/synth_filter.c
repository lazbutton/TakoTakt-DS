// TakoTakt Lab : la page synth_filter (fiche L11).
//
// Planches : Synth-Filter, Synth-Filter-Held, Synth-Compare. À faire : la courbe du filtre et le carré qu'on tire.
// Posée par le socle avec sa signature ; L11 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    P_FILTRE, P_COUPURE, P_RESO, P_ENV_FILTRE, P_SUIVI, P_VELOCITE, P_SATURATION,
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
    .nom = "synth_filter",
    .lieu = LIEU_SYNTH,
    .rang = 2,
    .rail = "FILTER",
    .source = POUR_TOUTES,
    .module = MODULE_FILTER,
    .vue = "spectre",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
