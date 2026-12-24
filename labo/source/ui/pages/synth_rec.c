// TakoTakt Lab : la page synth_rec (fiche L20).
//
// Planche : Synth-Rec. À faire : la prise comme source : les poignées de START et END, le crochet de la boucle.
// Posée par le socle avec sa signature ; L20 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_REC_START, R_REC_END, R_REC_ROOT, R_REC_FINE, R_REC_REVERSE, R_REC_LOOP, R_REC_LOOP_AT, R_REC_XFADE,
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
    .nom = "synth_rec",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "REC",
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
