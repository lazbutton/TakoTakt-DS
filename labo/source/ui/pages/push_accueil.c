// TakoTakt Lab : la page push_accueil (fiche L17).
//
// Planche : Push-Off. À faire : rien n'est poussé : ce que PUSH fait, les cinq modules éteints.
// Posée par le socle avec sa signature ; L17 la remplit (labo/LISEZMOI.md,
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
    .nom = "push_accueil",
    .lieu = LIEU_PUSH,
    .rang = RANG_AUCUN,
    .rail = NULL,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
