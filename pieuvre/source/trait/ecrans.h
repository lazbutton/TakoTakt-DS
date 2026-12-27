// Les deux écrans de la DS : des images d'un octet par pixel (trait.h), leur palette, et l'envoi pendant le retour vertical.
// Le seul fichier du crayon qui touche au matériel.
#ifndef ECRANS_H
#define ECRANS_H
#include "couleurs.h"
void ecrans_init(void);              // les modes, la mémoire vidéo, tout en noir
void ecrans_accent(int accent);      // l'accent (ACCENT_…) : la palette seule change, rien n'est à redessiner
void ecrans_envoyer(void);           // les bandes qui ont changé ; à appeler pendant le retour vertical
#endif
