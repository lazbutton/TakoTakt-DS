// TakoTakt Lab : la part de la prise dont on fait un PAD, et MAKE (fiche T20 ; posée vide
// par le socle des types, fiche T00). Planches : Pad-Page, Pad-Made.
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
    R_TYPE, R_PAD_FROM, R_PAD_SPAN, R_PAD_SMEAR,
    R_PAD_LENGTH, R_PAD_TONE, R_PAD_TUNE,
};

static const page_t PAGE_ =
{
    .nom = "synth_pad",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "PAD",
    .source = POUR(TYPE_PAD),
    .module = MODULE_OSC,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
