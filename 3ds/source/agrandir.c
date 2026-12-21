// TakoTakt DS sur la 3DS : l'image de la DS agrandie de 5/4.
//
// Chaque pixel de la 3DS couvre 4/5 d'un pixel de la DS : il en prend la
// moyenne, au prorata de ce qu'il couvre. Sur cinq pixels, le premier et le
// dernier sont donc nets, les trois du milieu mêlent deux voisins (1/4 et
// 3/4, moitié moitié, 3/4 et 1/4). Un trait d'un pixel garde partout la même
// largeur, ce que ne fait pas le plus proche voisin.

#include "agrandir.h"

#define L_DS 256

// Les trois couleurs d'un pixel, écartées dans un mot de 32 bits (rouge en
// 0, bleu en 10, vert en 21) : chacune a 5 bits de libres au-dessus d'elle,
// et se multiplie jusqu'à 16 sans toucher à la suivante.
#define MASQUE 0x03E07C1Fu

static inline uint32_t ecarter(uint16_t c)
{
    return ((uint32_t)c | (uint32_t)c << 16) & MASQUE;
}

// Une couleur × 16, arrondie, en RVB 565 (le vert y gagne un bit).
static inline uint16_t serrer(uint32_t v)
{
    uint32_t r = ((v & 0x3FF) + 8) >> 4;
    uint32_t b = (((v >> 10) & 0x3FF) + 8) >> 4;
    uint32_t g = ((v >> 21) + 4) >> 3;      // de 0 à 62
    g |= g >> 5;                            // le blanc reste blanc
    return (uint16_t)(r << 11 | g << 5 | b);
}

// Un rang de 256 pixels en 320, × 4.
static void rang(const uint16_t *s, uint32_t *d)
{
    for (int x = 0; x < L_DS; x += 4, s += 4, d += 5)
    {
        uint32_t a = ecarter(s[0]), b = ecarter(s[1]), c = ecarter(s[2]), e = ecarter(s[3]);
        d[0] = a * 4;
        d[1] = a + b * 3;
        d[2] = (b + c) * 2;
        d[3] = c * 3 + e;
        d[4] = e * 4;
    }
}

void agrandir(const uint16_t *image, int y0, int y1, uint16_t *sortie)
{
    static uint32_t r[4][GRAND_L];
    for (int g = y0 / 4; g <= y1 / 4; g++)
    {
        for (int k = 0; k < 4; k++)
            rang(image + (g * 4 + k) * L_DS, r[k]);
        // Les cinq rangs se suivent dans chaque colonne, le plus bas d'abord.
        uint16_t *o = sortie + (GRAND_H - 5 - g * 5);
        for (int x = 0; x < GRAND_L; x++, o += GRAND_H)
        {
            uint32_t a = r[0][x], b = r[1][x], c = r[2][x], e = r[3][x];
            o[4] = serrer(a * 4);
            o[3] = serrer(a + b * 3);
            o[2] = serrer((b + c) * 2);
            o[1] = serrer(c * 3 + e);
            o[0] = serrer(e * 4);
        }
    }
}
