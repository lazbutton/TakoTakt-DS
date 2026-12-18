// TakoTakt DS : l'interface (les deux écrans, les touches, l'écran tactile).

#ifndef UI_H
#define UI_H

#include "../coeur/projet.h"
#include "plateforme.h"

void ui_init(projet_t *projet, config_t *config);
void ui_tache(void);        // lit les touches et l'écran tactile
void ui_dessiner(int ecran); // redessine un écran (HAUT ou BAS)
extern void (*ui_entre_deux)(void);    // appelé entre deux panneaux (le son)
void ui_message(const char *format, ...) __attribute__((format(printf, 1, 2)));

#endif
