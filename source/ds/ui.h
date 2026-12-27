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
// La carte a pu changer sans l'interface (l'app iPhone revient de TakoTakt
// Lab, qui y enregistre ses sons) : les sons de la carte se relisent, et les
// samples du projet, dont le fichier a pu être refait sous le même nom.
void ui_carte_changee(void);
// Passer à TakoTakt Lab (le bouton de Réglages › Écran, sur la DS).
void ui_autre_jeu(void);

#endif
