// TakoTakt Lab : le tempo, les mesures et les coupes d'une LOOP (fiche T14 ; posée vide
// par le socle des types, fiche T00). Planche : Loop-Page.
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
    R_TYPE, R_LOOP_TEMPO, R_LOOP_BARS, R_LOOP_CUTS,
    R_LOOP_FOLLOW, R_REC_START, R_REC_END, R_REC_REVERSE,
};

static const page_t PAGE_ =
{
    .nom = "synth_loop",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "LOOP",
    .source = POUR(TYPE_LOOP),
    .module = MODULE_OSC,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
