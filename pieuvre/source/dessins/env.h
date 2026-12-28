// Ce que l'onglet ENV, l'onglet LFO et la sous-page VOICE disent à leurs dessins (montagnes, bateau, phare), en plus de l'`etat_t`,
// dans `plus`. Tout y est aux unités du synthé (synthe.h) : la forme montrée est celle qu'on entend.
#ifndef DESSINS_ENV_H
#define DESSINS_ENV_H
#include "dessins.h"

// --- Les montagnes : une enveloppe ------------------------------------------------------------------------------------------------
typedef struct
{
    uint8_t a, d, s, r;         // l'attaque, le déclin, le maintien, le relâchement, de 0 à 127
    uint8_t tenue;              // en haut, avant le déclin (0 : aucune)
    int8_t courbe;              // de -64 (sèche) à 63 (ronde)
} enveloppe_t;

typedef struct
{
    enveloppe_t ici, autres[2];         // celle qu'on règle ; derrière, en pointillé, les autres que le son entend
    uint8_t nb;                         // combien d'autres
    bool tout;                          // la croix est sur la seconde rangée : elle change toute la voie
    bool arret;                         // rien ne joue : l'instant de repos de la maquette
    uint16_t tempo;                     // en dixièmes
    int32_t lachee;                     // l'âge qu'avait la note quand elle a été lâchée (-1 : elle tient encore ou on ne l'a pas vu)
    const char *noms[4];                // les quatre cases de la rangée où est la croix ; leurs valeurs sont dans `dits`
} montagnes_t;

// --- Le bateau : un LFO -----------------------------------------------------------------------------------------------------------
enum { ONDE_TRI, ONDE_CARRE, ONDE_SCIE, ONDE_HASARD, ONDE_SINUS, ONDE_RAMPE, ONDE_DERIVE, ONDE_POMPE };    // LFO_… du synthé
#define TIRAGES 6
typedef struct
{
    uint8_t forme;
    uint8_t dose;                       // ce qu'elle pousse, de 0 à 127
    uint16_t fondu;                     // la part de son entrée déjà faite ; 256 : tout
    int16_t rang;                       // sa vitesse : 0, huit mesures ; 1 de plus, deux fois plus vite ; 8, un demi-pas. En 1/256
    int32_t phase;                      // où elle en est, en 1/65536 de tour (sous 2^20)
    int16_t tirages[TIRAGES];           // ONDE_HASARD : la valeur de chaque tour, le premier est celui d'avant ; ONDE_DERIVE : celle
} onde_lfo_t;                           // qu'elle a au début de chaque tour. De -16384 à 16384

typedef struct
{
    onde_lfo_t ici, autre;
    bool deux;                          // l'autre mène quelque chose : son onde passe derrière, en pointillé
    bool arret;
    uint8_t numero;                     // 1 ou 2
    const char *vers;                   // ce qu'il mène
} bateau_t;

int rang_lfo(uint32_t tours);           // de tours par pas, en 1/65536, au rang
uint32_t tours_lfo(int rang);           // et l'inverse

// --- Le phare ---------------------------------------------------------------------------------------------------------------------
typedef struct { bool arret; } phare_t;

#endif
