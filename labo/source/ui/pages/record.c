// TakoTakt Lab : la page record (fiche L19).
//
// Planches : Record-Ready, Record-Recording, Record-Take, Record-Too-Loud. À faire : le micro de la DS : le bouton tenu, la prise, AGAIN, KEEP.
// Posée par le socle avec sa signature ; L19 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_MICRO_LENGTH, R_MICRO_START, R_MICRO_GAIN,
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
    .nom = "record",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = NULL,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .cases_y = 107,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
