// ecrans.h sur le Mac : la mémoire vidéo est un tableau, la palette un nombre. Ce qui n'a pas été marqué sale n'y arrive pas :
// l'essai compare les deux.
#include <string.h>
#include "ecran_hote.h"

uint8_t vram_hote[2][ECRAN_H][ECRAN_L];
int accent_hote;

void ecrans_accent(int accent) { accent_hote = accent; }
void ecrans_init(void) { ecrans_accent(ACCENT_ROSE); memset(ecran_image, 0, sizeof ecran_image); ecran_sale[HAUT] = ecran_sale[BAS] = 0xffffff; ecrans_envoyer(); }
void ecrans_envoyer(void)
{
    for (int e = 0; e < 2; e++)
    {
        for (int b = 0; b < ECRAN_H / 8; b++) if (ecran_sale[e] >> b & 1) memcpy(vram_hote[e][b * 8], ecran_image[e][b * 8], 8 * ECRAN_L);
        ecran_sale[e] = 0;
    }
}
