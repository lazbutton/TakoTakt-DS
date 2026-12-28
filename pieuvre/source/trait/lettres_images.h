// Les lettres en images, fabriquées par outils/lettres.mjs (lettres_images.c) : seul lettres.c les lit.
#ifndef LETTRES_IMAGES_H
#define LETTRES_IMAGES_H
#include <stdint.h>
typedef struct
{
    const uint16_t *images;
    const uint16_t *ou;         // où commence l'image de chaque signe (68 par phase) ; 0xffff : pas d'image
    const uint8_t *large;       // sa largeur, en points
    int32_t perd;               // ce qu'un trait perd d'épaisseur par 1/16 de gris en dessous de 15 : en 1/65536 de niveau
    uint8_t r, z, phases;       // le rayon (0 : petites capitales), les seizièmes de pixel par point
} jeu_lettres_t;
extern const jeu_lettres_t LETTRES[8];
extern const uint16_t LETTRES_NIVEAU;
#endif
