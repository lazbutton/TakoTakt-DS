// TakoTakt Lab : la page synth_mix (fiche L10).
//
// Planches : Synth-Mix, Synth-Mix-Take. À faire : le dosage des deux oscillateurs, SUB et NOISE, UNISON.
// Posée par le socle avec sa signature ; L10 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    P_MIX, P_SUB, P_BRUIT, P_UNISSON, P_ECART, P_STEREO,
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
    .nom = "synth_mix",
    .lieu = LIEU_SYNTH,
    .rang = 1,
    .rail = "MIX",
    .source = POUR_TOUTES,
    .module = MODULE_MIX,
    .vue = "champ",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
