// TakoTakt Lab : la fenêtre, la place et les grains d'un CLOUD (fiche T19 ; posée vide
// par le socle des types, fiche T00). Planche : Cloud-Page.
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
    R_TYPE, R_CLOUD_PRESET, R_CLOUD_POSITION, R_CLOUD_WINDOW,
    R_CLOUD_SIZE, R_CLOUD_DENSITY, R_CLOUD_SPRAY_POS, R_CLOUD_DRIFT,
};

static const page_t PAGE_ =
{
    .nom = "synth_cloud",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "CLOUD",
    .source = POUR(TYPE_CLOUD),
    .module = MODULE_OSC,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
