// TakoTakt Lab : la vitesse d'une TAPE, son lancement et son arrêt (fiche T21 ; posée vide
// par le socle des types, fiche T00). Planche : Tape-Page.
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
    R_TYPE, R_TAPE_SPEED, R_REC_START, R_REC_END,
    R_REC_LOOP, R_TAPE_SPIN, R_TAPE_WOW, R_TAPE_AGE,
};

static const page_t PAGE_ =
{
    .nom = "synth_tape",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TAPE",
    .source = POUR(TYPE_TAPE),
    .module = MODULE_OSC,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
