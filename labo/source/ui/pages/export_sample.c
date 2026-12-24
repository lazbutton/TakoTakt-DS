// TakoTakt Lab : la page export_sample (fiche L21).
//
// Planches : Export-Settings, Export-Too-Big, Export-Render, Export-Listen. À faire : l'étendue, les zones, la tête et la boucle ; le rendu ; l'écoute.
// Posée par le socle avec sa signature ; L21 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_EXPORT_LOW, R_EXPORT_HIGH, R_EXPORT_ZONES, R_EXPORT_HEAD, R_EXPORT_LOOP, R_EXPORT_STEREO, R_EXPORT_RATE,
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
    .nom = "export_sample",
    .lieu = LIEU_EXPORT,
    .rang = 1,
    .rail = "SAMPLE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "zones",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .cases_y = 74,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
