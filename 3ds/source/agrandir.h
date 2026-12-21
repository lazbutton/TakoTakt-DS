// TakoTakt DS sur la 3DS : une image de la DS (256 × 192) agrandie de 5/4,
// 320 × 240 : tout l'écran du bas, et toute la hauteur de celui du haut. Sans
// libctru : l'essai du Mac s'en sert aussi (essais/trois_ds.c).

#ifndef AGRANDIR_H
#define AGRANDIR_H

#include <stdint.h>

#define GRAND_L 320
#define GRAND_H 240

// Agrandit les rangs y0 à y1 (compris) de l'image dans « sortie », en RVB 565
// et rangée comme les écrans de la 3DS : par colonnes de 240, de bas en haut.
// Quatre rangs en font cinq : tous ceux des groupes touchés sont refaits.
void agrandir(const uint16_t *image, int y0, int y1, uint16_t *sortie);

// Le stylet : un point de l'écran du bas de la 3DS, sur l'image de la DS.
static inline int stylet_ds(int v)
{
    return v * 4 / 5;
}

#endif
