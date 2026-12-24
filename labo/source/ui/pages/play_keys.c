// TakoTakt Lab : la page play_keys (fiche L16).
//
// Planche : Play-Keys. À faire : deux octaves au stylet, plus haut sur la touche plus fort, HOLD, OCTAVE.
// Posée par le socle avec sa signature ; L16 la remplit (labo/LISEZMOI.md,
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
    .nom = "play_keys",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "KEYS",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
