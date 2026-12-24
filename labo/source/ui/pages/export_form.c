// TakoTakt Lab : la page export_form (fiche L21).
//
// Planches : Export-Patch, Export-Sample, Export-Recording. À faire : ce que le son devient, et pourquoi.
// Posée par le socle avec sa signature ; L21 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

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
    .nom = "export_form",
    .lieu = LIEU_EXPORT,
    .rang = 0,
    .rail = "FORM",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
