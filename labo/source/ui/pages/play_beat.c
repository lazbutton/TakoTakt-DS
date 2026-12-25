// TakoTakt Lab : le motif d'un KIT, seize pas par coup (fiche T13 ; posée vide
// par le socle des types, fiche T00). Planche : Kit-Beat.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_KIT_HIT, R_PLAY_TEMPO, R_PLAY_SWING, R_PLAY_STEPS,
};

static const page_t PAGE_ =
{
    .nom = "play_beat",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "BEAT",
    .source = POUR(TYPE_KIT),
    .module = MODULE_AUCUN,
    .vue = "niveau",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .cases_y = 120,
};
PAGE(PAGE_)
