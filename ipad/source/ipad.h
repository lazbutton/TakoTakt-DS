// TakoTakt DS sur l'iPad mini (iOS 9) : ce que la coque se partage.
//
// Les consoles sont celles de l'app iPhone (ios/TakoTaktDS/console.c, son.c,
// reseau_iphone.c, maj.c, coque.c, et jeux.c qui passe de TakoTakt DS au Lab :
// Pont.h dit ce que la coque en appelle), le dessin celui de la DS, en
// pixels. La coque est en Objective-C (Swift ne va plus sur armv7) : main.m
// (l'app), Coque.m (les écrans des deux jeux et les doigts), Touches.m (les
// touches), Sortie.m (le son et le micro du Lab), Fichiers.m (importer un
// son, partager un fichier), Nuage.m (la copie dans iCloud Drive) ;
// disposition.c place le tout.

#ifndef IPAD_H
#define IPAD_H

#include <stdbool.h>
#include <stdint.h>

// La teinte de ce qui est choisi à l'écran de TakoTakt DS (ecrans_ipad.c) :
// l'accent de l'interface en Compo, son blanc en Live ; 15 bits, comme la DS.
// 0 tant que rien n'a été dessiné.
uint16_t ipad_teinte(void);

// Le son (Sortie.m) : la sortie de l'iPad tire les trames du jeu en scène. Le
// micro du Lab : il s'ouvre quand le Lab le demande (sa page Record), après
// l'autorisation d'iOS, et l'iPad joue et enregistre alors à la fois.
void sortie_demarrer(void);

// Importer un son, partager un fichier de la carte (Fichiers.m) : ce que les
// jeux demandent par coque_demander.
void fichiers_demarrer(void);

// Le dossier de l'app (Documents/takotakt : la carte des deux jeux).
const char *ipad_carte(void);

#endif
