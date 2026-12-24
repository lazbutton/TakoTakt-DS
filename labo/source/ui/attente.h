// TakoTakt Lab : un mot à l'écran avant ce qui le fige.
//
// Lire la carte arrête l'écran (chaque fichier s'ouvre, une prise se vérifie en
// entier) ; le son, lui, se remplit entre deux morceaux. La page demande : le mot
// s'affiche, et le travail part trois images plus tard, quand il est devant les
// yeux (la ROM dessine un écran par image et l'envoie à la suivante).
//
// La page passe la main tant que attente_en_cours() : attente_tache dans sa
// tache, attente_dessiner à la place de son dessin, KEY_TOUTES pour ses touches ;
// et attente_oublier en se fermant : le travail pas encore parti ne part plus.

#ifndef ATTENTE_H
#define ATTENTE_H

#include <stdbool.h>

#include <nds.h>

#define KEY_TOUTES (KEY_A | KEY_B | KEY_X | KEY_Y | KEY_L | KEY_R | KEY_START | KEY_SELECT | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT)
// Jusqu'à tant de fichiers, une liste se lit sans qu'on ait le temps de lire un mot.
#define FICHIERS_VITE 8

void attente_demander(const char *mot, void (*faire)(void));    // « Loading… »
bool attente_en_cours(void);
void attente_tache(void);
void attente_dessiner(const char *titre);                       // « ON THE CARD »
void attente_oublier(void);

#endif
