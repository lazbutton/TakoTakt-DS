// Les deux écrans de la DS : voir ecrans.h.
#include <nds.h>
#include <string.h>
#include "ecrans.h"
#include "trait.h"

static uint8_t *VRAM_ECRAN[2];

void ecrans_accent(int accent) { for (int i = 0; i < 256; i++) BG_PALETTE[i] = BG_PALETTE_SUB[i] = couleur(i, accent); }

void ecrans_init(void)
{
    videoSetMode(MODE_5_2D); videoSetModeSub(MODE_5_2D); vramSetBankA(VRAM_A_MAIN_BG); vramSetBankC(VRAM_C_SUB_BG);
    VRAM_ECRAN[HAUT] = (uint8_t *)bgGetGfxPtr(bgInit(3, BgType_Bmp8, BgSize_B8_256x256, 0, 0));
    VRAM_ECRAN[BAS] = (uint8_t *)bgGetGfxPtr(bgInitSub(3, BgType_Bmp8, BgSize_B8_256x256, 0, 0));
    ecrans_accent(ACCENT_ROSE); memset(ecran_image, 0, sizeof ecran_image); ecran_sale[HAUT] = ecran_sale[BAS] = 0xffffff; ecrans_envoyer();
}

#ifdef MESURE_PROFIL
uint16_t ecrans_bandes[2][24];           // (outils/profil.sh : combien de fois chaque bande est partie)
#endif
void ecrans_envoyer(void)
{
    for (int e = 0; e < 2; e++)
    {
        uint32_t s = ecran_sale[e]; ecran_sale[e] = 0;
#ifdef MESURE_PROFIL
        for (int b = 0; b < 24; b++) ecrans_bandes[e][b] += s >> b & 1;
#endif
        for (int b = 0; s; b++, s >>= 1)
        {   // chaque suite de bandes changées, d'un seul envoi
            if (!(s & 1)) continue;
            int n = 0; while (s & 1) { n++; s >>= 1; }
            uint8_t *de = ecran_image[e][b * 8]; DC_FlushRange(de, (size_t)n * 8 * ECRAN_L); dmaCopyWords(3, de, VRAM_ECRAN[e] + b * 8 * ECRAN_L, (uint32_t)n * 8 * ECRAN_L);
            b += n;
        }
    }
}
