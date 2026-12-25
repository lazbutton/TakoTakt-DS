// TakoTakt Lab : un pad par tranche d'une LOOP (fiche T15 ; posée vide
// par le socle des types, fiche T00). Planche : Loop-Slices.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "play_slices",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "SLICES",
    .source = POUR(TYPE_LOOP),
    .module = MODULE_AUCUN,
    .vue = "niveau",
};
PAGE(PAGE_)
