// TakoTakt Lab : ce que se partagent la grille des types et le micro (fiche T10).

#ifndef SOUND_TYPE_H
#define SOUND_TYPE_H

#include "modele/type.h"

// « a kit » ; dans une phrase, ou en grand (« A kit »).
const char *type_un(int type);
const char *type_un_grand(int type);

// Une tuile touchée : la page record s'ouvre, réglée pour ce type (R_MICRO_TYPE).
// Changer de type pose ses valeurs de départ (LENGTH, START, GAIN… : ses
// planches) ; reprendre le même garde ce qu'on y a réglé. (record.c)
void record_pour(int type);

// La prise d'un fichier importé est chargée : la grille s'ouvre pour dire ce
// qu'elle est. Le type choisi, la page de SYNTH de ce type s'ouvre ; partir sans
// choisir la laisse une NOTE.
void sound_type_importee(void);

#endif
