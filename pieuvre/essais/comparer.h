// Comparer un écran dessiné par la ROM à son image de la maquette. Pour toutes les fiches : voir LISEZMOI.md, à côté.
#ifndef COMPARER_H
#define COMPARER_H
#include <stdbool.h>
#include <stdint.h>

typedef struct { int l, h; uint8_t *o; } image_t;              // trois octets par pixel
image_t image_neuve(int l, int h);
bool image_lire(image_t *I, const char *png);                   // les PNG de la maquette (RVB, 8 bits, sans filtre)
bool image_ecrire(const image_t *I, const char *png);
image_t image_ecran(const uint8_t *octets, int accent);         // un écran du crayon, en couleurs

typedef struct
{
    int allumes;                // les pixels allumés dans l'une ou l'autre
    int differents;             // ceux dont la clarté s'écarte de plus de ECART (sur 31)
    int faux;                   // ceux qu'aucun voisin de l'autre image n'explique : un trait en trop, qui manque, d'un autre gris, d'une autre teinte
    double moyen;               // l'écart moyen des pixels allumés, en clartés (sur 31)
} ecart_t;
#define ECART 6
ecart_t comparer(const image_t *a, const image_t *b, int x, int y, int l, int h);

// Compare un écran à une image de la maquette, dans un rectangle ; pose les deux et leur différence, agrandies trois fois, dans
// captures/<nom>.png ; dit le résultat. Vrai sous les deux seuils (d'où ils viennent : LISEZMOI.md).
#define SEUIL_FAUX 0.5          // % des pixels allumés
#define MOYEN_INTERFACE 2.0     // clartés sur 31 : tout tombe au même endroit que dans la maquette
#define MOYEN_DESSIN 4.5        // avec des lettres de dessin, posées au pixel : jusqu'à un demi-pixel à côté
bool conforme(const char *nom, const uint8_t *octets, int accent, const char *maquette, int x, int y, int l, int h, double moyen);
#endif
