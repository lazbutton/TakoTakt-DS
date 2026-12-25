// TakoTakt Lab : un pad par coup d'un KIT (fiche T13 ; posée vide
// par le socle des types, fiche T00). Planche : Kit-Pads.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "play_pads",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "PADS",
    .source = POUR(TYPE_KIT),
    .module = MODULE_AUCUN,
    .vue = "niveau",
};
PAGE(PAGE_)
