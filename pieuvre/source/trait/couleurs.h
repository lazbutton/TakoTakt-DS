// La couleur d'un octet des images (trait.h) : cinq bits de clarté, trois de teinte.
#ifndef COULEURS_H
#define COULEURS_H
#include <stdint.h>
enum { ACCENT_ROSE, ACCENT_LILAS, ACCENT_MENTHE, ACCENT_AMBRE, NB_ACCENTS };        // Réglages › Écran, dans l'ordre du jeu
uint16_t couleur(int octet, int accent);     // au format de la DS : 5 bits de rouge, de vert, de bleu
#endif
