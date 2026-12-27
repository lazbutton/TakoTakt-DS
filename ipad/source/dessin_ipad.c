// TakoTakt DS sur l'iPad mini : le dessin.
//
// Celui de la DS, tel quel : l'iPad montre ses pixels, agrandis d'un nombre
// entier (disposition.h). Ce fichier prend la place de dessin.c dans l'app :
// il le contient, pour lire à chaque image la teinte de ce qui est choisi à
// l'écran, dont la coque éclaire ses touches tenues (comme liste.c le fait
// pour l'app iPhone).

#include <stdatomic.h>

#define dessin_envoyer px_envoyer
#include "../../source/ds/dessin.c"
#undef dessin_envoyer

#include "ipad.h"

static _Atomic uint16_t teinte;     // écrite par la console, lue par la coque

void dessin_envoyer(void);

void dessin_envoyer(void)
{
    px_envoyer();
    atomic_store_explicit(&teinte, bas_sombre ? PAL.blanc : PAL.accent, memory_order_relaxed);
}

uint16_t ipad_teinte(void)
{
    return atomic_load_explicit(&teinte, memory_order_relaxed);
}
