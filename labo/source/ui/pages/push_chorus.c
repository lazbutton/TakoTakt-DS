// TakoTakt Lab : la page push_chorus (fiche L17).
//
// Planche : Push-Chorus. À faire : les trois retards, à un tiers de tour l'un de l'autre.
// Posée par le socle avec sa signature ; L17 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_CHORUS_TYPE, R_CHORUS_RATE, R_CHORUS_DEPTH, R_CHORUS_WIDTH, R_CHORUS_MIX,
};

// L'interrupteur du module : allumé, le son devient un sample.
#define INTER 2

static void dessiner(void)
{
    k_inter(INTER, 220, 27, son_pousse(son(), INTER));
}

static void toucher(const stylet_t *s)
{
    if (k_appui(s, CIBLE_INTER, INTER))
        son_regler(reglage_inter(INTER), !son_pousse(son(), INTER));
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
    .nom = "push_chorus",
    .lieu = LIEU_PUSH,
    .rang = 2,
    .rail = "CHORUS",
    .source = POUR_TOUTES,
    .module = MODULE_CHORUS,
    .vue = "champ",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
