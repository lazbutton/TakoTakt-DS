// TakoTakt DS sur l'iPad mini : ses écrans.
//
// Ceux de la DS, en pixels, que la coque agrandit d'un nombre entier (disposition.h). Ce fichier contient pixels.c, pour lire à
// chaque image la teinte de ce qui est choisi à l'écran : la coque en éclaire ses touches tenues (comme crayon.c pour l'app iPhone).

#include <stdatomic.h>

#define ecrans_envoyer px_envoyer
#include "../../ios/TakoTaktDS/pixels.c"
#undef ecrans_envoyer

#include "../../pieuvre/source/ui/dessin.h"
#include "ipad.h"

static _Atomic uint16_t teinte;     // écrite par la console, lue par la coque

bool ui_en_live(void);
void ecrans_envoyer(void);

void ecrans_envoyer(void)
{
    px_envoyer();
    atomic_store_explicit(&teinte, seize[ui_en_live() ? OCTET(31, ENCRE) : PAL.accent], memory_order_relaxed);
}

uint16_t ipad_teinte(void)
{
    return atomic_load_explicit(&teinte, memory_order_relaxed);
}
