// TakoTakt Lab : la prise d'une NOTE, et ses autres prises (fiche T11 ; posée vide
// par le socle des types, fiche T00). Planche : Note-Page.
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
    R_TYPE, R_REC_START, R_REC_END, R_REC_ROOT,
    R_REC_LOOP, R_REC_LOOP_AT, R_REC_XFADE, R_NOTE_TAKE,
};

static const page_t PAGE_ =
{
    .nom = "synth_note",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "NOTE",
    .source = POUR(TYPE_NOTE),
    .module = MODULE_OSC,
    .vue = "zones",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
