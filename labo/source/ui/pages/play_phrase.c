// TakoTakt Lab : la page play_phrase (fiche L16).
//
// Planche : Play-Phrase. À faire : Chord, Chords, Arp, Bass, Lead ; la phrase dessinée.
// Posée par le socle avec sa signature ; L16 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_PLAY_KEY, R_PLAY_OCTAVE, R_PLAY_TEMPO, R_PLAY_VELOCITY, R_PLAY_LENGTH, R_PLAY_HOLD,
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
    .nom = "play_phrase",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "PHRASE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "niveau",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
