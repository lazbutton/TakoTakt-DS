// TakoTakt Lab : une TAPE sous le stylet (fiche T21 ; posée vide
// par le socle des types, fiche T00). Planche : Tape-Play.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "play_tape",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "TAPE",
    .source = POUR(TYPE_TAPE),
    .module = MODULE_AUCUN,
    .vue = "prise",
};
PAGE(PAGE_)
