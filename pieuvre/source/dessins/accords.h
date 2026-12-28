// Ce que montrent la flûte de Pan et le poteau, en plus de l'`etat_t` : la page Accords le relève dans le projet et le séquenceur
// (ui/page_accords.h) et le passe dans `plus`.
#ifndef DESSINS_ACCORDS_H
#define DESSINS_ACCORDS_H
#include "dessins.h"

// La flûte : un tuyau par demi-ton, le do grave à gauche (le bit 0).
#define TUYAUX 31
typedef struct
{
    uint32_t choisi;                        // les tuyaux de l'accord choisi
    uint32_t joue;                          // ceux de l'accord qu'on entend (les mêmes à l'arrêt) : ils soufflent
    uint32_t clairs;                        // ceux de `choisi` qui restent blancs : tous, sauf pendant qu'on règle
    const char *fond, *grand, *reste, *octave;       // « F# », « m » ou « », « 7 » : le nom, à la place des tuyaux courts
    int32_t age;                            // le souffle : depuis quand (1/256 de pas), et de quelle force (0 à 127)
    uint8_t force;
} flute_t;

// Le poteau : l'accord où l'on est, son degré, et une flèche par accord qui vient souvent après lui.
#define FLECHES 4
typedef struct
{
    const char *accord;                     // « BMAJ7 », « G#m »
    const char *degre;                      // « I », « V » ; « » : il n'est pas de la gamme
    struct { const char *nom, *degre; } suites[FLECHES];
    uint8_t nb;
    int8_t vient;                           // la flèche de l'accord déjà écrit à la place suivante ; -1 : aucune
    int32_t place;                          // où en est le morceau (1/256 de pas), pour battre la mesure ; -1 à l'arrêt
} poteau_t;

#endif
