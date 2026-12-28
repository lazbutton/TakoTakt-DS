// ecrans.h sur le Mac : la mémoire vidéo est un tableau, la palette un nombre. Ce qui n'a pas été marqué sale n'y arrive pas :
// l'essai compare les deux.
#include <string.h>
#include "ecran_hote.h"

uint8_t vram_hote[2][ECRAN_H][ECRAN_L];
int accent_hote;

void ecrans_accent(int accent) { accent_hote = accent; }
void ecrans_init(void) { ecrans_accent(ACCENT_ROSE); memset(ecran_image, 0, sizeof ecran_image); ecran_salir(HAUT, 0, ECRAN_H - 1); ecran_salir(BAS, 0, ECRAN_H - 1); ecrans_envoyer(); }
void ecrans_envoyer(void)
{
    for (int e = 0; e < 2; e++)
    {
        for (int b = 0; b < ECRAN_H / 8; b++) if (ecran_sale[e] >> b & 1)
        {
            const int de = ecran_large[e] >> b & 1 ? 0 : ecran_de[e][b] * 4, a = ecran_large[e] >> b & 1 ? ECRAN_L : ecran_a[e][b] * 4;
            for (int j = b * 8; j < b * 8 + 8; j++) memcpy(&vram_hote[e][j][de], &ecran_image[e][j][de], (size_t)(a - de));
        }
        ecran_sale[e] = ecran_large[e] = 0;
    }
}
