// TakoTakt Lab : la page sound_new (fiche L14).
//
// Planche : Sound-New. À faire : INIT, RANDOM, FROM A PROJECT, RECORD.
// Posée par le socle avec sa signature ; L14 la remplit (labo/LISEZMOI.md,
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
    .nom = "sound_new",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = "NEW",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
