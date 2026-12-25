// TakoTakt DS sur l'iPad mini (iOS 9) : ce que la coque se partage.
//
// La console est celle de l'app iPhone (ios/TakoTaktDS/console.c, son.c,
// reseau_iphone.c, maj.c : Pont.h dit ce que la coque en appelle), le dessin
// celui de la DS, en pixels. La coque est en Objective-C (Swift ne va plus
// sur armv7) : main.m (l'app), Coque.m (les écrans et les doigts), Touches.m
// (les touches), Sortie.m (le son) ; disposition.c place le tout.

#ifndef IPAD_H
#define IPAD_H

#include <stdint.h>

// La teinte de ce qui est choisi à l'écran (dessin_ipad.c) : l'accent de
// l'interface en Compo, son blanc en Live ; 15 bits, comme la DS. 0 tant que
// rien n'a été dessiné.
uint16_t ipad_teinte(void);

// Le son (Sortie.m) : la sortie de l'iPad tire les trames de la console.
void sortie_demarrer(void);

#endif
