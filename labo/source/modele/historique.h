// TakoTakt Lab : l'historique, le son de départ, la comparaison (fiche L15).
//
// Le socle pose ce fichier avec ce que lui et les pages appellent ; L15 le
// remplit (les lignes, revenir à une ligne, les 64 derniers gestes) et y
// ajoute ce qu'il lui faut. D'ici là : le son de départ est gardé, les gestes
// sont comptés, X tenu fait entendre le départ.

#ifndef MODELE_HISTORIQUE_H
#define MODELE_HISTORIQUE_H

#include "modele/son.h"

// Appelés par le modèle (son.c). Un son vient d'être chargé, tiré ou gardé :
// l'histoire repart de lui, « quoi » est sa première ligne (« Pad chaud
// loaded »). Un geste vient de finir en changeant quelque chose.
void historique_depart(const son_t *s, const char *quoi);
void historique_geste(const geste_t *g);

// Les changements depuis le départ (« 3 changes ») : 0, rien à perdre.
int historique_changements(void);
// Le son tel qu'il a été chargé.
const son_t *historique_son_depart(void);
// X tenu, X lâché (le socle les appelle, et montre le bandeau) : le moteur
// joue le son de départ, puis de nouveau le son en cours.
void historique_ecouter_depart(bool tenu);
bool historique_ecoute_depart(void);

#endif
