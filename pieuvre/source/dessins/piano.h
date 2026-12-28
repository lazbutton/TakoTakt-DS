// Ce que le piano de la page Son montre (piano.c) : les notes à la main de la pieuvre.
#ifndef DESSIN_PIANO_H
#define DESSIN_PIANO_H
#include <stdint.h>

#define PIANO_NOTES 8

typedef struct
{
    uint8_t nb;                     // combien de notes : celles qui sonnent, sinon la dernière jouée (ses mains y attendent)
    uint8_t tenues;                 // un bit par note : elle sonne, sa touche s'enfonce
    uint8_t n[PIANO_NOTES];         // en notes MIDI, de la plus grave à la plus haute
} piano_t;

#endif
