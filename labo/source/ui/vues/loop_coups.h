// TakoTakt Lab : une LOOP et ses coupes, ce que se partagent les pages LOOP et
// SLICES de PLAY (fiche T15) et la vue « loop_coups » de l'écran du haut.
//
// Les tranches sont celles du sample cuit : ce que jouent les notes, quoi que le
// type en ait fait (modele/cuire_loop.c). Leurs places sont rendues à la prise
// telle qu'elle est dessinée, de START à END.

#ifndef VUES_LOOP_COUPS_H
#define VUES_LOOP_COUPS_H

#include "modele/prise.h"

#define LOOP_TRANCHES 16
#define LOOP_PETITS 24          // crêtes par tranche (0 à 255)

typedef struct
{
    int n;                                  // les tranches ; 0 : pas de boucle à montrer
    int note;                               // la touche de la première, les autres à la suite
    uint32_t bords[LOOP_TRANCHES + 1];      // dans la prise gardée, en trames
    uint32_t total;                         // les trames de la prise
    uint8_t petits[LOOP_TRANCHES][LOOP_PETITS];
} loop_coupes_t;

// Les relever, et mesurer un peu de leur onde : à chaque image, depuis tache.
void loop_coupes_tache(void);
const loop_coupes_t *loop_coupes(void);
// Ce que ces crêtes valent, pour une signature de dessin.
uint32_t loop_coupes_sig(uint32_t g, int tranche);
// La mesure et le temps où commence la tranche, pour une boucle de tant de
// mesures ; « plus » : entre deux temps.
void loop_coupes_place(int tranche, int mesures, int *mesure, int *temps, bool *plus);

// Ce que dit la vue : son titre, sa précision à droite, la tranche en blanc (−1 :
// aucune).
void loop_coups_dire(const char *titre, const char *droite, int choisie);

#endif
