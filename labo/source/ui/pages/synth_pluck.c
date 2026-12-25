// TakoTakt Lab : le coup et la corde d'un PLUCK (fiche T17 ; posée vide
// par le socle des types, fiche T00). Planches : Pluck-Page, Pluck-Feed.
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
    R_TYPE, R_PLUCK_HIT, R_PLUCK_DECAY, R_PLUCK_DAMP,
    R_PLUCK_PICK, R_PLUCK_STIFF, R_PLUCK_BODY, R_PLUCK_FEED,
};

static const page_t PAGE_ =
{
    .nom = "synth_pluck",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "PLUCK",
    .source = POUR(TYPE_PLUCK),
    .module = MODULE_OSC,
    .vue = "corde",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
