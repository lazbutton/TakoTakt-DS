#include <stdint.h>
#define L 256
#define H 192
extern uint8_t image[H][L];
void trait_init(void);
void tracer(const int16_t *d, int teinte);
void rond(int x, int y, int hw, int clair, int teinte);
void poser(const uint8_t *g, int x, int y, int l, int h, int teinte);
