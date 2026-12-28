// L'essai d'interface d'aujourd'hui (../../essais/interface.c) compilé en place avec la nouvelle interface : inclus d'office avant
// lui (-include). Il lit des écrans de seize bits ; ceux de la nouvelle ont un octet par pixel. Ces noms-là passent par pont.c, qui
// les traduit ; tout le reste (les gestes, les éléments, les messages, la carte, le miroir) est l'interface telle quelle.
#ifndef PONT_H
#define PONT_H
#include <stdint.h>
#define dessin_image pont_image
#define faux_vram pont_vram
#define ui_dessiner pont_dessiner
#define zones_oublier pont_oublier
#define palette_accent pont_accent
#define palette_choisir pont_choisir
#define PAL pont_pal
#endif
