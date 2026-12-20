// Synthé DS, banc d'essai : le peu de libnds dont l'interface a besoin, pour
// la compiler sur le Mac. Les fonctions sont dans essais/faux_ds.c, et pour
// l'app de l'iPhone dans ios/TakoTaktDS/console.c (où elles sont vraies).

#ifndef FAUX_NDS_H
#define FAUX_NDS_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

typedef uint8_t u8;
typedef uint16_t u16;
typedef uint32_t u32;
typedef int8_t s8;
typedef int16_t s16;
typedef int32_t s32;

#define KEY_A      (1u << 0)
#define KEY_B      (1u << 1)
#define KEY_SELECT (1u << 2)
#define KEY_START  (1u << 3)
#define KEY_RIGHT  (1u << 4)
#define KEY_LEFT   (1u << 5)
#define KEY_UP     (1u << 6)
#define KEY_DOWN   (1u << 7)
#define KEY_R      (1u << 8)
#define KEY_L      (1u << 9)
#define KEY_X      (1u << 10)
#define KEY_Y      (1u << 11)
#define KEY_TOUCH  (1u << 12)

typedef struct
{
    u16 rawx, rawy, px, py, z1, z2;
} touchPosition;

void scanKeys(void);
u32 keysDown(void);
u32 keysUp(void);
u32 keysHeld(void);
u32 keysDownRepeat(void);
void keysSetRepeat(u8 delai, u8 cadence);
void touchRead(touchPosition *t);

#define MODE_5_2D      5
#define VRAM_A_MAIN_BG 1
#define VRAM_C_SUB_BG  4
#define BgType_Bmp16   5
#define BgSize_B16_256x256 0x14

void videoSetMode(u32 mode);
void videoSetModeSub(u32 mode);
void vramSetBankA(int reglage);
void vramSetBankC(int reglage);
void lcdMainOnTop(void);
int bgInit(int couche, int type, int taille, int carte, int tuiles);
int bgInitSub(int couche, int type, int taille, int carte, int tuiles);
u16 *bgGetGfxPtr(int id);
void DC_FlushRange(const void *p, size_t n);
void dmaCopyWords(int canal, const void *src, void *dst, size_t n);

#endif
