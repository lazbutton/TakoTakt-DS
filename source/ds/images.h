// TakoTakt DS : images (fabriquées par outils/images.swift, ne pas modifier).

#ifndef IMAGES_H
#define IMAGES_H

#include <stdint.h>

// Un glyphe : x, y du coin haut gauche par rapport au stylo et à la ligne de
// base (y vers le haut), taille, avance, début dans les pixels (4 bits).
typedef struct
{
    int8_t x, y;
    uint8_t l, h, avance;
    uint16_t debut;
} glyphe_t;

typedef struct
{
    uint8_t ascendante, descendante;
    uint8_t nb_extra;
    const uint16_t *extra;      // points de code au-delà de l'ASCII
    const glyphe_t *glyphes;    // ASCII 32 à 126, puis les extra
    const uint8_t *pixels;
} police_t;

extern const police_t POLICE_PETITE, POLICE_TEXTE, POLICE_FORTE, POLICE_TITRE, POLICE_GRANDE, POLICE_CAPITALE;

typedef struct
{
    uint8_t l, h;
    const uint8_t *pixels;      // 4 bits par pixel
} icone_t;

enum
{
    ICONE_LECTURE,
    ICONE_ARRET,
    ICONE_ROND,
    ICONE_PLUS,
    ICONE_MOINS,
    ICONE_CORBEILLE,
    ICONE_ECOUTE,
    ICONE_WIFI,
    ICONE_GAUCHE,
    ICONE_DROITE,
    ICONE_PAS,
    ICONE_ACCORDS,
    ICONE_SON,
    ICONE_REGLAGES,
    ICONE_MIDI,
    ICONE_HAUT,
    ICONE_BAS,
    ICONE_EFFACER,
    ICONE_COPIER,
    ICONE_WIFI_12,
    ICONE_MIDI_12,
    ICONE_CORBEILLE_12,
    ICONE_GAUCHE_10,
    ICONE_DROITE_10,
    ICONE_JOUER,
    ICONE_SCENES,
    ICONE_GESTES,
    ICONE_MIXAGE,
    ICONE_PRECEDENTE,
    ICONE_SUIVANTE,
    ICONE_ECHANGER_12,
    ICONE_GARDER_12,
    ICONE_REVENIR_12,
    ICONE_LECTURE_10,
    ICONE_CADENAS,
    ICONE_CLAVIER,
    ICONE_SUITE,
    ICONE_HAUT_10,
    ICONE_BAS_10,
    NB_ICONES
};

extern const icone_t ICONES[NB_ICONES];

#define POTARD_TAILLE 24
extern const uint8_t POTARD_ALPHA[POTARD_TAILLE * POTARD_TAILLE];
extern const uint8_t POTARD_ANGLE[POTARD_TAILLE * POTARD_TAILLE];

extern const uint8_t COINS[9][64];

#endif
