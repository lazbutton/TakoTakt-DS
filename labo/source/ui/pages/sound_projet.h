// TakoTakt Lab : d'où la page sound_projet lit les projets (fiche L14).

#ifndef SOUND_PROJET_H
#define SOUND_PROJET_H

#include "ds/carte.h"

// La carte du Lab par défaut (carte_prete, carte_projets, carte_projet). Les
// essais en donnent une autre ; la page repart alors de la liste. NULL : la
// carte.
typedef struct
{
    bool (*prete)(void);
    int (*lister)(fiche_projet_lab_t *liste, int max);
    bool (*lire)(const char *fichier, projet_t *p);
    int (*compter)(void);       // les projets à ouvrir pour les lister ; NULL : on ne sait pas
} source_projets_t;

void sound_projet_source(const source_projets_t *s);

#endif
