// L'interface d'aujourd'hui (../../source/ds/ui.c), pour le duel : telle quelle, et ce qu'il en lit.
#include "../../source/ds/ui.c"
#include "duel_ui.h"
const char *const DUEL_INTERFACE = "ancienne";
void duel_image(int e, uint16_t *vers) { memcpy(vers, dessin_image(e), HAUTEUR * LARGEUR * 2); }
int duel_regles(void) { return 0; }
