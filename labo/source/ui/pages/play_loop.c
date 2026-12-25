// TakoTakt Lab : une LOOP au tempo de PLAY, et son ordre (fiche T15 ; posée vide
// par le socle des types, fiche T00). Planche : Loop-Play.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_PLAY_TEMPO, R_PLAY_PITCH, R_PLAY_GATE, R_PLAY_SWING,
};

static const page_t PAGE_ =
{
    .nom = "play_loop",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "LOOP",
    .source = POUR(TYPE_LOOP),
    .module = MODULE_AUCUN,
    .vue = "niveau",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
