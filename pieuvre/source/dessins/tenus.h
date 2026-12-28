// Ce que montre le ruban de Tenir (tenus.c), en plus de l'`etat_t` : ce qu'on tient, et ce qui attend. La page le relève (ui/page_tenir.h).
#ifndef DESSINS_TENUS_H
#define DESSINS_TENUS_H
#include "dessins.h"

typedef struct
{
    bool tenu[4];               // le filtre, la coupure, le roulement, l'écho
    int16_t x, y;               // le stylet sur le filtre, de -256 à 256 : sombre ou clair, en bas ou en haut
    bool retour;                // la coupure est lâchée, mais le kick et la basse ne reviennent qu'au 1 : son bout de ruban attend, en ambre
    uint8_t temps;              // les temps jusqu'au 1, dans la coupure ; 0 : rien
    const char *attend;         // la scène demandée, et dans combien (« CHORUS IN 3 BARS ») ; 0 : aucune
    bool arret;                 // rien ne joue
} tenus_t;

#endif
