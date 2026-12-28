// Ce que montrent les dessins de Son › OSC et MORE (balance, patineur, spirographe, colline, ampoule), en plus de l'`etat_t`. La page le
// relève (ui/page_son.h) et le passe dans `plus`.
#ifndef DESSINS_SON_H
#define DESSINS_SON_H
#include "pas.h"

typedef struct
{
    int32_t place;              // où en est le morceau (le patineur : la piste dans son motif), en 1/256 de pas ; -1 à l'arrêt, où chaque
                                // dessin reprend l'instant que montre la maquette
    // La balance
    uint8_t mix;                // 0, le premier oscillateur seul ; 127, le second seul
    uint8_t large;              // la largeur du carré, de 0 (moitié, moitié) à 127
    bool rangee;                // sous elle, une rangée du panneau qui n'est pas la sienne (OSC 1, OSC 2, SEMI, DETUNE) : `actif` en est une case
    const char *noms[4];        // les noms de sa rangée ; 0 : OSC 1, OSC 2, SEMI, DETUNE
    // Le patineur
    const coup_pas_t *notes;    // le motif de la piste, dans l'ordre (pas.h)
    uint8_t nb, longueur;       // combien, et sa longueur en pas
    bool accord;                // en POLY, la piste joue des accords : trois traces
} son_t;
#endif
