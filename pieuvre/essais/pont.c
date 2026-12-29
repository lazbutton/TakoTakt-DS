// Voir pont.h. Un écran de seize bits est refait dès que l'interface a dessiné : l'essai garde ses adresses d'un geste à l'autre.
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#ifdef CRAYON_FIN
#include "../source/trait/ecrans.h"
#include "../source/trait/trait.h"
#include "fin.h"                            // l'app iPhone : les écrans sont à crayon.c, la fine se vérifie à chaque image
#define accent_hote palette_choisie()
const uint16_t *faux_vram(int e);
#else
#include "ecran_hote.h"
#endif
#include "../source/outils/outils.h"
#include "../source/ui/cadence.h"
#include "../source/ui/textes.h"
#include "../source/ui/dessin.h"

void ui_dessiner(int ecran);
// La flûte de la page Accords souffle pendant un accord ; l'essai du jeu lit le haut de l'écran comme un clavier, immobile.
extern bool essai_sans_souffle;
__attribute__((constructor)) static void sans_souffle(void) { essai_sans_souffle = true; }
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
#ifdef CRAYON_FIN
const uint16_t *pont_vram(int e) { (void)vram16; return faux_vram(e); }
#else
const uint16_t *pont_vram(int e) { traduire(vram16[e], (const uint8_t *)vram_hote[e]); return vram16[e]; }
#endif
// Un écran redessiné d'un coup (l'essai le fait sans arrêt, après chaque geste, au hasard compris) : un cadre au plus en bas, aucun en
// haut ; rien dans la marge de l'écran du haut.
int ui_essai_moment(void); int ui_essai_page(void);
static bool oublie[2]; static int fautes;
static void faute(const char *quoi, int combien) { if (fautes++ < 8) printf("  ÉCHEC pont.c : %s (%d), page %d\n", quoi, combien, ui_essai_page()); }
static void bilan(void)
{
    printf("demandés à la table des textes, et absents :"); for (int i = 0; i < 64 && textes_manques[i][0]; i++) printf(" « %s »", textes_manques[i]);
    printf("\n"); if (fautes) { printf("%d cadres ou marges en faute\n", fautes); fflush(stdout); _exit(1); } }
void pont_dessiner(int e)
{
    static bool pret; if (!pret) { pret = true; atexit(bilan); }
    cadence_libre = true; ui_dessiner(e); refaire(e); relever_palette();
#ifdef CRAYON_FIN
    fin_dessine(e, oublie[e]);
#endif
    if (!oublie[e]) return;
    oublie[e] = false;
    if (croix_cadres[e] > (e == BAS)) faute(e == BAS ? "des cadres en bas" : "un cadre en haut", croix_cadres[e]);
    if (e == HAUT)
    {
        int n = 0;
        for (int y = 0; y < ECRAN_H; y++) for (int x = 0; x < ECRAN_L; x++) if (x < 4 || x >= 252 || y < 4 || y >= 188) n += ecran_image[HAUT][y][x] >> 3 > 1;
        if (n) faute("des pixels dans la marge", n);
    }
}
#ifdef CRAYON_FIN
void pont_oublier(int e) { fin_oublier(e); zones_oublier(e); oublie[e] = true; }
#else
void pont_oublier(int e) { zones_oublier(e); oublie[e] = true; }
#endif
void pont_choisir(int n) { palette_choisir(n); relever_palette(); }
