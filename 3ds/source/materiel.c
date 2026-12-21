// TakoTakt DS sur la 3DS : tout ce qui passe par libctru (écrans, touches,
// son du DSP, heure, Wi-Fi). Voir materiel.h.

#include <3ds.h>

#include <malloc.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#include "agrandir.h"
#include "materiel.h"

// La pile du fil principal : 32 Ko par défaut, trop peu pour l'interface.
u32 __stacksize__ = 256 * 1024;

static bool nouvelle;
static volatile uint32_t images;

static void retour_vertical(void *rien)
{
    (void)rien;
    images++;
}

// Écrans : 400 × 240 en haut (l'image au milieu), 320 × 240 en bas, chacun en
// double tampon. Chaque tampon retient les rangs qui lui manquent.

static struct
{
    int min, max;
} sale[2][2];
static int tampon_de[2];

static uint16_t *ecran(int e)
{
    u16 l, h;
    uint16_t *p = (uint16_t *)(void *)gfxGetFramebuffer(e ? GFX_BOTTOM : GFX_TOP, GFX_LEFT, &l, &h);
    return e ? p : p + (400 - GRAND_L) / 2 * GRAND_H;
}

void materiel_init(void)
{
    APT_CheckNew3DS(&nouvelle);
    osSetSpeedupEnable(true);           // sans effet sur les autres modèles
    // Capot fermé, la musique continue (un casque la joue) et le Wi-Fi reste.
    aptSetSleepAllowed(false);
    gfxInit(GSP_RGB565_OES, GSP_RGB565_OES, false);
    gfxSet3D(false);
    for (int k = 0; k < 2; k++)
    {
        u16 l, h;
        u8 *p = gfxGetFramebuffer(GFX_TOP, GFX_LEFT, &l, &h);
        memset(p, 0, (size_t)l * h * 2);
        p = gfxGetFramebuffer(GFX_BOTTOM, GFX_LEFT, &l, &h);
        memset(p, 0, (size_t)l * h * 2);
        gfxFlushBuffers();
        gfxSwapBuffers();
        gspWaitForVBlank();
        for (int e = 0; e < 2; e++)
        {
            sale[e][k].min = GRAND_H;
            sale[e][k].max = -1;
        }
    }
    gspSetEventCallback(GSPGPU_EVENT_VBlank0, retour_vertical, NULL, false);
    acInit();
}

static bool prises_ouvertes, son_ouvert;
static void *memoire_prises;

void materiel_fin(void)
{
    gspSetEventCallback(GSPGPU_EVENT_VBlank0, NULL, NULL, false);
    if (son_ouvert)
        ndspExit();
    if (prises_ouvertes)
        socExit();
    acExit();
    gfxExit();
}

bool materiel_tourner(void)
{
    return aptMainLoop();
}

bool materiel_nouvelle(void)
{
    return nouvelle;
}

uint32_t materiel_hasard(void)
{
    uint64_t t = svcGetSystemTick() ^ osGetTime() * 0x9E3779B97F4A7C15u;
    t ^= t >> 29;
    t *= 0xBF58476D1CE4E5B9u;
    return (uint32_t)(t >> 32);
}

const char *materiel_carte(void)
{
    return "sdmc:/";
}

uint64_t materiel_tops(void)
{
    static uint64_t depart;
    uint64_t t = svcGetSystemTick();
    if (!depart)
        depart = t;
    return (t - depart) / 8;
}

void materiel_dormir(uint64_t tops)
{
    svcSleepThread((s64)(tops * 1000000000u / (SYSCLOCK_ARM11 / 8)));
}

uint32_t materiel_images(void)
{
    return images;
}

uint32_t materiel_touches(int *x, int *y)
{
    hidScanInput();
    u32 k = hidKeysHeld();
    // Les douze touches de la DS ont les mêmes bits ; le stick vaut la croix,
    // ZL et ZR valent L et R.
    uint32_t t = k & 0xFFF;
    if (k & KEY_CPAD_RIGHT)
        t |= KEY_DRIGHT;
    if (k & KEY_CPAD_LEFT)
        t |= KEY_DLEFT;
    if (k & KEY_CPAD_UP)
        t |= KEY_DUP;
    if (k & KEY_CPAD_DOWN)
        t |= KEY_DDOWN;
    if (k & KEY_ZL)
        t |= KEY_L;
    if (k & KEY_ZR)
        t |= KEY_R;
    if (k & KEY_TOUCH)
    {
        touchPosition p;
        hidTouchRead(&p);
        *x = stylet_ds(p.px);
        *y = stylet_ds(p.py);
        t |= 1u << 12;                  // KEY_TOUCH de nds.h
    }
    return t;
}

void materiel_sale(int e, int y0, int y1)
{
    for (int k = 0; k < 2; k++)
    {
        if (y0 < sale[e][k].min)
            sale[e][k].min = y0;
        if (y1 > sale[e][k].max)
            sale[e][k].max = y1;
    }
}

void materiel_montrer(int e, const uint16_t *image)
{
    int k = tampon_de[e];
    // L'autre tampon est à l'écran : à jour, s'il ne lui manque rien.
    if (sale[e][k ^ 1].min > sale[e][k ^ 1].max)
        return;
    uint16_t *p = ecran(e);
    agrandir(image, sale[e][k].min, sale[e][k].max, p);
    GSPGPU_FlushDataCache(p, GRAND_L * GRAND_H * 2);
    gfxScreenSwapBuffers(e ? GFX_BOTTOM : GFX_TOP, false);
    sale[e][k].min = GRAND_H;
    sale[e][k].max = -1;
    tampon_de[e] = k ^ 1;
}

// Son : la fréquence du DSP est celle du flux de la DS (le même quartz, le
// bus divisé par 1024) ; rien n'est rééchantillonné.

_Static_assert(SYSCLOCK_SOC / 512 == 33513982u / 1024, "la trame du DSP est celle de la DS");

static ndspWaveBuf morceaux[SON_TAMPONS];
static int16_t *memoire_son;

bool materiel_son_init(void)
{
    size_t taille = SON_TAMPONS * SON_TRAMES * 4;
    memoire_son = linearAlloc(taille);
    if (!memoire_son)
        svcBreak(USERBREAK_PANIC);
    memset(memoire_son, 0, taille);
    for (int i = 0; i < SON_TAMPONS; i++)
    {
        morceaux[i].data_pcm16 = memoire_son + i * SON_TRAMES * 2;
        morceaux[i].nsamples = SON_TRAMES;
    }
    son_ouvert = R_SUCCEEDED(ndspInit());
    if (!son_ouvert)
        return false;
    ndspSetOutputMode(NDSP_OUTPUT_STEREO);
    ndspChnReset(0);
    ndspChnSetInterp(0, NDSP_INTERP_NONE);
    ndspChnSetRate(0, (float)NDSP_SAMPLE_RATE);
    ndspChnSetFormat(0, NDSP_FORMAT_STEREO_PCM16);
    float mix[12] = { 1.0f, 1.0f };
    ndspChnSetMix(0, mix);
    return true;
}

int16_t *materiel_son_tampon(int i)
{
    return memoire_son + i * SON_TRAMES * 2;
}

void materiel_son_jouer(int i)
{
    DSP_FlushDataCache(materiel_son_tampon(i), SON_TRAMES * 4);
    ndspChnWaveBufAdd(0, &morceaux[i]);
}

bool materiel_son_fini(int i)
{
    return *(volatile u8 *)&morceaux[i].status == NDSP_WBUF_DONE;
}

// Wi-Fi : la console s'y connecte elle-même (Paramètres de la console).

#define MEMOIRE_PRISES 0x40000

uint32_t materiel_adresse(void)
{
    u32 wifi = 0;
    if (R_FAILED(ACU_GetWifiStatus(&wifi)) || !wifi)
    {
        // Rendues un tour après la perte : reseau_tache a fermé les siennes.
        static bool parti;
        if (prises_ouvertes && parti)
        {
            socExit();
            prises_ouvertes = false;
        }
        parti = prises_ouvertes;
        return 0;
    }
    if (!prises_ouvertes)
    {
        if (!memoire_prises)
            memoire_prises = memalign(0x1000, MEMOIRE_PRISES);
        prises_ouvertes = memoire_prises && R_SUCCEEDED(socInit(memoire_prises, MEMOIRE_PRISES));
        if (!prises_ouvertes)
            return 0;
    }
    uint32_t a = (uint32_t)gethostid();
    return a == 0xFFFFFFFFu || (a & 0xFF) == 127 ? 0 : a;
}
