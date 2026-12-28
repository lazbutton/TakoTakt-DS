// Ce que montre la grande roue (roue.c), en plus de l'`etat_t` : le set de Live. La page le relève dans le séquenceur (ui/page_jouer.h).
#ifndef DESSINS_ROUE_H
#define DESSINS_ROUE_H
#include "dessins.h"

#define ROUE_CABINES 8

// Les mesures en 1/256 de mesure : jusqu'à 64 mesures.
#define MESURES(m) ECHELLE(m, 256)
typedef struct
{
    uint8_t nb, joue;           // les scènes ; celle qu'on entend
    int8_t suit;                // celle qui la suivra ; -1 : la fin du set
    uint8_t mesures;            // le cycle de celle qui joue
    bool attend;                // elle a été demandée : elle part au bout de `reste`, tout ce qui le dit est en ambre
    int32_t fait, reste;        // où en est le cycle ; ce qu'il reste avant le départ (il peut tomber dans un tour d'après)
    const char *titre;          // en grand
    int16_t compte;             // le nombre, dessous
    const char *unite;          // ce qu'il compte à rebours ; 0 : la mesure où l'on est
    bool ambre;                 // il attend quelque chose
    const char *suite, *quand;  // la suivante, et quand elle part ; `quand` à 0 : `suite` prend toute la place, et `sous` la nomme (un break)
    const char *sous;
    bool arret;                 // rien ne joue : la suivante ne bat plus au kick
} roue_t;

int32_t roue_place(const roue_t *Q);    // de combien elle a tourné, en 1/65536 de cabine

#endif
