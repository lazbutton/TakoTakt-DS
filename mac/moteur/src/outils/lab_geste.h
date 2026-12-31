// Le geste de TakoTakt Lab, sans écran (S752) : un WAV importé, « WHAT IS THIS FILE? », la page du type, SAVE. Ce sont les
// appels de ses pages, dans leur ordre ; rien n'est recalculé ici. labo/essais/atelier.c joue le même geste dans le Lab et
// compare les deux fichiers, octet pour octet.
#ifndef LAB_GESTE_H
#define LAB_GESTE_H

#include "coeur/projet.h"

typedef enum
{
    CUIT_FAIT,
    CUIT_ILLISIBLE,    // pas un WAV que le Lab sait lire
    CUIT_COURT,        // trop court pour une prise, ou pour une nappe
    CUIT_PLEIN,        // la mémoire, ou la carte
} cuit_t;

// « fichier » : un WAV de takotakt/import/, sur la carte que rend carte_monter. « type » : TYPE_PLUCK, TYPE_TALK, TYPE_PAD
// ou TYPE_TAPE. « cible » reçoit le nom du son écrit dans takotakt/sons/, sans « .son ». Le Lab est supposé allumé
// (lab_allumer).
cuit_t lab_geste(const char *fichier, int type, char cible[FICHIER_MAX]);

// Le Lab comme l'iPhone l'allume (ios/TakoTaktDS/console.c) : toutes les voix, le calcul fin, « Pad chaud » chargé.
void lab_allumer(void);

#endif
