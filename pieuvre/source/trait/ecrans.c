// Les deux écrans de la DS : voir ecrans.h.
#include <nds.h>
#include <string.h>
#include "ecrans.h"
#include "trait.h"

static uint8_t *VRAM_ECRAN[2];

// Huit rangées d'un petit bout d'écran, par mots (la mémoire vidéo ne prend pas un octet seul) et quatre à la fois.
__attribute__((target("arm"), noinline)) static void copier_bout(uint8_t *vers, const uint8_t *de, int mots)
{
    for (int j = 0; j < 8; j++, vers += ECRAN_L, de += ECRAN_L)
    {
        uint32_t *v = (uint32_t *)vers; const uint32_t *d = (const uint32_t *)de; int n = mots;
        for (; n >= 4; n -= 4) __asm__ volatile("ldmia %0!, {r2, r3, r12, lr}\n stmia %1!, {r2, r3, r12, lr}" : "+r"(d), "+r"(v) : : "r2", "r3", "r12", "lr", "memory");
        while (n-- > 0) *v++ = *d++;
    }
}

void ecrans_accent(int accent) { for (int i = 0; i < 256; i++) BG_PALETTE[i] = BG_PALETTE_SUB[i] = couleur(i, accent); }

void ecrans_init(void)
{
    videoSetMode(MODE_5_2D); videoSetModeSub(MODE_5_2D); vramSetBankA(VRAM_A_MAIN_BG); vramSetBankC(VRAM_C_SUB_BG);
    VRAM_ECRAN[HAUT] = (uint8_t *)bgGetGfxPtr(bgInit(3, BgType_Bmp8, BgSize_B8_256x256, 0, 0));
    VRAM_ECRAN[BAS] = (uint8_t *)bgGetGfxPtr(bgInitSub(3, BgType_Bmp8, BgSize_B8_256x256, 0, 0));
    ecrans_accent(ACCENT_ROSE); memset(ecran_image, 0, sizeof ecran_image); ecran_salir(HAUT, 0, ECRAN_H - 1); ecran_salir(BAS, 0, ECRAN_H - 1); ecrans_envoyer();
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
        uint32_t large = ecran_large[e]; ecran_large[e] = 0;
        for (int b = 0; s; b++, s >>= 1, large >>= 1)
        {
            if (!(s & 1)) continue;
            uint8_t *de = ecran_image[e][b * 8], *vers = VRAM_ECRAN[e] + b * 8 * ECRAN_L;
            if (!(large & 1))
            {   // un petit bout de la bande : le processeur le copie
                const int x = ecran_de[e][b]; copier_bout(vers + x * 4, de + x * 4, ecran_a[e][b] - x);
                continue;
            }
            int n = 1; while (large >> n & 1) n++;       // chaque suite de bandes entières, d'un seul envoi
            DC_FlushRange(de, (size_t)n * 8 * ECRAN_L); dmaCopyWords(3, de, vers, (uint32_t)n * 8 * ECRAN_L);
            b += n - 1; s >>= n - 1; large >>= n - 1;
        }
    }
}
