// TakoTakt Lab : la grille des neuf types, avant la prise (RECORD de NEW l'ouvre : page_ouvrir), et ce que le Lab entend après (fiche T10 ; posée vide
// par le socle des types, fiche T00). Planches : Types-Choose, Types-Heard.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre. Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "sound_type",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "prise",
};
PAGE(PAGE_)
