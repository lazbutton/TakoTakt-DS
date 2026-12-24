// TakoTakt Lab, essais : la carte du Mac (faux_carte.c).

#ifndef FAUX_CARTE_LAB_H
#define FAUX_CARTE_LAB_H

// La racine de la carte, depuis labo/essais/ (make clean l'emporte).
#define FAUX_CARTE_RACINE "build/carte"

// Vide la carte : ni son, ni projet, ni dossier. Ne la remet pas si elle n'y
// est pas (faux_carte de la fausse DS dit si elle y est).
void faux_carte_vider(void);

#endif
