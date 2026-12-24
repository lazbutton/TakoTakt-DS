// TakoTakt Lab : la page synth_amp (fiche L12).
//
// Planche : Synth-Amp. À faire : le carré du volume et du pano, l'envoi à l'écho.
// Posée par le socle avec sa signature ; L12 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    P_VOLUME, P_PAN, P_ECHO, P_GLISSE, P_JEU,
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
    .nom = "synth_amp",
    .lieu = LIEU_SYNTH,
    .rang = 5,
    .rail = "AMP",
    .source = POUR_TOUTES,
    .module = MODULE_AMP,
    .vue = "niveau",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
