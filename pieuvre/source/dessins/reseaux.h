// Ce que montrent les trois dessins de Réglages › MIDI, Réseaux et Groupe (ficelle, coquillages, canetons), en plus de l'`etat_t`. Leur
// page le relève (ui/page_midi.h, ui/page_groupe.h) et le passe dans `plus`. Les mots viennent tout écrits : un dessin n'en choisit aucun.
//
// `temps` : l'instant qu'ils montrent, en 1/256 de pas. La page dit lequel : celui du morceau en lecture, l'horloge pendant une attente, et
// au repos toujours le même (`REPOS_FICELLE`, 0), celui de la maquette.
#ifndef DESSINS_RESEAUX_H
#define DESSINS_RESEAUX_H
#include "dessins.h"

// Le fil : v[0] de la ficelle. 0, il pend, il n'y a personne ; 1, à demi tendu ; 2, tendu, on se parle.
#define REPOS_FICELLE PAS(3.7333)            // 0,4 seconde à 140 à la noire
typedef struct
{
    uint32_t temps;
    int16_t vibre;              // de -256 à 256 : de combien le fil s'écarte à cet instant ; 0 : immobile
    const char *mot;            // sous le fil ; 0 : rien
} fil_t;

// La plage : quatre réseaux au plus.
typedef struct { uint8_t force; bool ouvert; } coquillage_t;        // 1 à 3
typedef struct
{
    uint32_t temps;
    coquillage_t C[4];
    uint8_t nb;
    int8_t choisi, rejoint;     // -1 : aucun
    bool cherche;               // la mer monte
    bool eteint;                // le titre s'éteint
    const char *titre, *dit;
} plage_t;

// La file.
enum { SEUL, MENE, SUIT, REFLET };
typedef struct
{
    uint32_t temps;
    uint8_t role;
    uint8_t autres;             // combien d'autres dans le groupe ; quatre se dessinent
    bool cherche;               // ceux qu'on attend, en pointillé
    const char *titre, *dit;
} file_t;

#endif
