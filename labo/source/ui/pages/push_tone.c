// TakoTakt Lab : la page push_tone (fiche L17).
//
// Planche : Push-Tone. À faire : la courbe à trois poignées.
// Posée par le socle avec sa signature ; L17 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_TONE_LOW, R_TONE_MID, R_TONE_MID_AT, R_TONE_HIGH, R_TONE_DRIVE, R_TONE_LEVEL,
};

// L'interrupteur du module : allumé, le son devient un sample.
#define INTER 4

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
    .nom = "push_tone",
    .lieu = LIEU_PUSH,
    .rang = 4,
    .rail = "TONE",
    .source = POUR_TOUTES,
    .module = MODULE_TONE,
    .vue = "spectre",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
