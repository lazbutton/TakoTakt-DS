// Voir pont.h. Un écran de seize bits est refait dès que l'interface a dessiné : l'essai garde ses adresses d'un geste à l'autre.
#include "ecran_hote.h"
#include "../source/ui/cadence.h"
#include "../source/ui/dessin.h"

void ui_dessiner(int ecran);
static uint16_t image16[2][ECRAN_H * ECRAN_L], vram16[2][ECRAN_H * ECRAN_L];
static uint16_t seize(int octet) { return (uint16_t)(0x8000 | couleur(octet, accent_hote)); }
static void traduire(uint16_t *vers, const uint8_t *de)
{
    static uint16_t T[256]; static int pour = -1;
    if (pour != accent_hote) { pour = accent_hote; for (int i = 0; i < 256; i++) T[i] = seize(i); }
    for (int i = 0; i < ECRAN_H * ECRAN_L; i++) vers[i] = T[de[i]];
}
static void refaire(int e) { traduire(image16[e], (const uint8_t *)ecran_image[e]); }

// La palette de l'autre interface, ses champs dans l'ordre de source/ds/dessin.h
struct { uint16_t c[14], accent, ok, attente, alerte, bleu, lilas, rouge, piste[5]; } pont_pal;
uint16_t pont_accent(int n) { return seize(palette_accent(n)); }
static void relever_palette(void)
{
    pont_pal.accent = pont_accent(palette_choisie()); pont_pal.attente = seize(PAL.attente);
    pont_pal.piste[0] = pont_pal.accent;        // chez l'autre, la piste Accords prend l'accent ; ici elle est rose, toujours
}
const uint16_t *pont_image(int e) { refaire(e); relever_palette(); return image16[e]; }
const uint16_t *pont_vram(int e) { traduire(vram16[e], (const uint8_t *)vram_hote[e]); return vram16[e]; }
void pont_dessiner(int e) { cadence_libre = true; ui_dessiner(e); refaire(e); relever_palette(); }
void pont_oublier(int e) { zones_oublier(e); }
void pont_choisir(int n) { palette_choisir(n); relever_palette(); }
