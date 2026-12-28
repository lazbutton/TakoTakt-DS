#include <math.h>
#include <stdio.h>
#include <string.h>
#ifdef ARM9
#include <nds.h>
#endif
#include "trait.h"
#include "donnees.h"
#ifdef ARM9
static uint32_t t0; static void debut(void) { cpuStartTiming(0); } static unsigned us(int fois) { return (unsigned)(timerTicks2usec(cpuEndTiming()) / fois); }
int main(void)
{
    consoleDebugInit(DebugDevice_NOCASH); videoSetMode(MODE_5_2D); vramSetBankA(VRAM_A_MAIN_BG); int bg = bgInit(3, BgType_Bmp8, BgSize_B8_256x256, 0, 0); trait_init(); (void)t0;
    for (int i = 0; i < 90; i++) swiWaitForVBlank();
    unsigned tot = 0;
    for (int i = 0; i < NB_LOTS; i++)
    {
        memset(image, 0, sizeof image); debut(); for (int k = 0; k < 20; k++) tracer(LOTS[i].d, 0); unsigned u = us(20); tot += u;
        fprintf(stderr, "%s %s : %d segments, %u us\n", LOTS[i].page, LOTS[i].quoi, LOTS[i].seg, u);
    }
    static uint8_t g[81]; for (int i = 0; i < 81; i++) g[i] = (i * 7) & 31;
    debut(); for (int k = 0; k < 20; k++) { for (int i = 0; i < 100; i++) poser(g, (i * 23) % 240, (i * 37) % 180, 9, 9, 32); } fprintf(stderr, "100 lettres toutes faites : %u us\n", us(20));
    debut(); for (int k = 0; k < 20; k++) memset(image, 0, sizeof image); fprintf(stderr, "effacer un ecran : %u us\n", us(20));
    debut(); for (int k = 0; k < 20; k++) { DC_FlushRange(image, sizeof image); dmaCopy(image, bgGetGfxPtr(bg), sizeof image); } fprintf(stderr, "copier un ecran (8 bits) : %u us\n", us(20));
    volatile float s = 0; debut(); for (int i = 0; i < 1000; i++) s += sinf(i * 0.01f); fprintf(stderr, "1000 sinus flottants : %u us\n", us(1));
    volatile int si = 0; debut(); for (int i = 0; i < 1000; i++) si += sinLerp(i * 32); fprintf(stderr, "1000 sinus en table : %u us\n", us(1));
    debut(); for (int i = 0; i < 1000; i++) { float u = i * 0.001f, v = 1 - u; s = v * v * v * 3.1f + 3 * v * v * u * 9.2f + 3 * v * u * u * 40.7f + u * u * u * 88.f; } fprintf(stderr, "1000 points de Bezier flottants (une coordonnee) : %u us\n", us(1));
    fprintf(stderr, "Fini.\n"); while (1) swiWaitForVBlank();
}
#else
int main(int argc, char **argv)
{   // sur le Mac : l'image de chaque page, pour voir le trait
    trait_init(); for (int i = 0; i < NB_LOTS; i += 2) { memset(image, 0, sizeof image); tracer(LOTS[i].d, 0); tracer(LOTS[i + 1].d, 0); char f[300]; snprintf(f, sizeof f, "%s/%02d.pgm", argv[1], i / 2); FILE *o = fopen(f, "wb"); fprintf(o, "P5 256 192 31\n"); fwrite(image, 1, sizeof image, o); fclose(o); } return 0;
}
#endif
