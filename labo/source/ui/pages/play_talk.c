// TakoTakt Lab : les syllabes d'un TALK au-dessus du clavier (fiche T18 ; posée vide
// par le socle des types, fiche T00). Planche : Talk-Keys.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "play_talk",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "KEYS",
    .source = POUR(TYPE_TALK),
    .module = MODULE_AUCUN,
    .vue = "parole",
};
PAGE(PAGE_)
