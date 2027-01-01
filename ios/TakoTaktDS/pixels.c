// La nouvelle interface (pieuvre/) en pixels, là où la mémoire vidéo est celle d'une fausse libnds : l'iPad mini (ipad/) et la 3DS (3ds/).
//
// Ce fichier prend la place de pieuvre/source/trait/ecrans.c : les images du crayon ont un octet par pixel (trait.h), l'écran en a seize
// bits. Les bandes qui ont changé y vont à chaque envoi, traduites, par dmaCopyWords : la 3DS y apprend quels rangs agrandir.
// L'app iPhone ne le compile pas : elle redessine à sa définition (crayon.c).

#include <string.h>

#include <nds.h>

#include "../../pieuvre/source/trait/ecrans.h"
#include "../../pieuvre/source/trait/trait.h"

static uint16_t *vram[2], seize[256];

static void tout_salir(void)
{
    ecran_salir(HAUT, 0, ECRAN_H - 1);
    ecran_salir(BAS, 0, ECRAN_H - 1);
}

// Pas de palette ici : un accent changé renvoie les deux écrans entiers.
void ecrans_accent(int accent)
{
    for (int i = 0; i < 256; i++)
        seize[i] = (uint16_t)(0x8000 | couleur(i, accent));
    tout_salir();
}

void ecrans_init(void)
{
    videoSetMode(MODE_5_2D);
    videoSetModeSub(MODE_5_2D);
    vramSetBankA(VRAM_A_MAIN_BG);
    vramSetBankC(VRAM_C_SUB_BG);
    vram[HAUT] = bgGetGfxPtr(bgInit(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0));
    vram[BAS] = bgGetGfxPtr(bgInitSub(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0));
    memset(ecran_image, 0, sizeof(ecran_image));
    ecrans_accent(ACCENT_ROSE);
    ecrans_envoyer();
}

void ecrans_envoyer(void)
{
    static uint16_t bande[8 * ECRAN_L];
    for (int e = 0; e < 2; e++)
    {
        for (int b = 0; b < ECRAN_H / 8; b++)
        {
            if (!(ecran_sale[e] >> b & 1))
                continue;
            const uint8_t *de = ecran_image[e][b * 8];
            for (int i = 0; i < 8 * ECRAN_L; i++)
                bande[i] = seize[de[i]];
            dmaCopyWords(3, bande, vram[e] + b * 8 * ECRAN_L, sizeof(bande));
        }
        ecran_sale[e] = ecran_large[e] = 0;
    }
}
