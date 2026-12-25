// TakoTakt Lab : un CLOUD sous le stylet (fiche T19 ; posée vide
// par le socle des types, fiche T00). Planche : Cloud-Touch.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "play_touch",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "TOUCH",
    .source = POUR(TYPE_CLOUD),
    .module = MODULE_AUCUN,
    .vue = "niveau",
};
PAGE(PAGE_)
