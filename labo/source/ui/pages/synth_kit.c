// TakoTakt Lab : un coup du KIT à la fois (fiche T12 ; posée vide
// par le socle des types, fiche T00). Planche : Kit-Page.
//
// Sans dessin, elle n'est dans aucun rail, et rien ne la montre ; son type n'est
// pas livré non plus : ni la grille ni la case TYPE ne l'offrent. Lui donner un
// dessin, c'est livrer le type et prendre le premier onglet de SYNTH pour ses
// prises (REC passe alors dans le tour de l'onglet). Le mode d'emploi :
// labo/LISEZMOI.md, « Les types de sampling ».

#include "ui/pages.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_KIT_HIT, R_KIT_START, R_KIT_END,
    R_KIT_TUNE, R_KIT_LEVEL, R_KIT_CHOKE, R_KIT_CUTS,
};

static const page_t PAGE_ =
{
    .nom = "synth_kit",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "KIT",
    .source = POUR(TYPE_KIT),
    .module = MODULE_OSC,
    .vue = "coup",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
