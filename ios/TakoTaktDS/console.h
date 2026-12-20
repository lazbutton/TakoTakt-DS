// TakoTakt DS sur l'iPhone : entre console.c et son.c.

#ifndef CONSOLE_H
#define CONSOLE_H

#include <stdint.h>

// Dort jusqu'à cette heure (en tops du bus, celle de horloge_tops64).
void horloge_dormir(uint64_t tops);

// L'heure des trames pour l'ensemble quand l'iPhone suit un chef (membre ou
// miroir) : comme sur une DS, sans le retard de la sortie de l'iPhone, pour
// qu'aucune décision du chef n'arrive trop tard (son.c).
uint64_t audio_tops_trame_suivi(uint32_t trame);
bool audio_trame_tops_suivi(uint64_t tops, uint32_t *trame);

// Une fois par image, avant ui_tache : les touches et le stylet que la coque
// a donnés (tako_touches, tako_stylet) deviennent ceux de la fausse libnds.
// Aussi pour les essais (essais/iphone.c).
void console_entrees(void);

// Fait faire f(arg) par la boucle, entre deux tours, et attend qu'elle l'ait
// fait : pour toucher à l'état de la console depuis un autre fil (les
// essais). Jamais depuis la boucle elle-même.
void console_appeler(void (*f)(void *), void *arg);

// Les essais (reseau_iphone.c) : les ports de la session et de l'ensemble,
// et la boucle locale (127.0.0.1) comptée comme un réseau. Avant tako_demarrer.
void reseau_essai(int port_session, int port_ensemble, bool boucle_locale);

#endif
