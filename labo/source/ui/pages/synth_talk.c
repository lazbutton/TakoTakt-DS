// TakoTakt Lab : les mots d'un TALK, et la note qu'on leur donne (fiche T18 ; posée vide
// par le socle des types, fiche T00). Planche : Talk-Page.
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
    R_TYPE, R_TALK_FLATTEN, R_TALK_FORMANT, R_TALK_ADVANCE,
    R_TALK_SPEED, R_TALK_GLIDE, R_TALK_BREATH, R_TALK_CUTS,
};

static const page_t PAGE_ =
{
    .nom = "synth_talk",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TALK",
    .source = POUR(TYPE_TALK),
    .module = MODULE_OSC,
    .vue = "parole",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
};
PAGE(PAGE_)
