// La nouvelle interface (../source/ui/ui.c), pour le duel : telle quelle, et ce qu'il en lit.
#include "../source/ui/ui.c"
#include "duel_ui.h"
#include "ecran_hote.h"
const char *const DUEL_INTERFACE = "nouvelle";
void duel_image(int e, uint16_t *vers) { for (int i = 0; i < HAUTEUR * LARGEUR; i++) vers[i] = (uint16_t)(0x8000 | couleur(ecran_image[e][i / LARGEUR][i % LARGEUR], accent_hote)); }
// (les deux écrans viennent d'être redessinés d'un coup) un cadre au plus en bas, aucun en haut ; rien dans la marge du haut
int duel_regles(void)
{
    int n = 1000 * (croix_cadres[BAS] > 1) + 1000 * croix_cadres[HAUT];
    for (int y = 0; y < HAUTEUR; y++) for (int x = 0; x < LARGEUR; x++) if (x < 4 || x >= 252 || y < 4 || y >= 188) n += ecran_image[HAUT][y][x] >> 3 > 1;
    return n;
}
__attribute__((constructor)) static void sans_attendre(void) { cadence_libre = true; }
