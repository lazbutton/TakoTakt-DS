// TakoTakt Lab : le cycle que joue une WAVE, et ce qui parcourt la table (fiche T16 ; posée vide
// par le socle des types, fiche T00). Planches : Wave-Page, Wave-Scan.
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
    R_TYPE, R_WAVE_POSITION, R_WAVE_SCAN, R_WAVE_DEPTH,
    R_WAVE_RATE, R_WAVE_CYCLES, R_WAVE_SMOOTH, R_REC_ROOT,
};

static const page_t PAGE_ =
{
    .nom = "synth_wave",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "WAVE",
    .source = POUR(TYPE_WAVE),
    .module = MODULE_OSC,
    .vue = "table",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
