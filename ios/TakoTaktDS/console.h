// TakoTakt DS sur l'iPhone : entre console.c et son.c.

#ifndef CONSOLE_H
#define CONSOLE_H

#include <stdbool.h>
#include <stdint.h>

// Dans la bibliothèque du Lab (ios/TakoTaktLab/, compilée avec LABO, symboles
// cachés), console.c, son.c, liste.c et coque.c sont ceux du Lab : ce que la
// coque y appelle porte son nom (Pont.h).
#if LABO
#define tako_demarrer lab_demarrer
#define tako_actif lab_actif
#define tako_touches lab_touches
#define tako_stylet lab_stylet
#define tako_ecrans lab_ecrans
#define tako_liste lab_liste
#define tako_son lab_son
#define tako_avance lab_avance
#define tako_coque_brancher lab_coque_brancher
#endif

// Dort jusqu'à cette heure (en tops du bus, celle de horloge_tops64).
void horloge_dormir(uint64_t tops);

// Le jeu revient en scène après une attente (tako_actif) : l'heure des
// trames et la mesure du processeur repartent d'ici (son.c).
void audio_reprise(void);

#if LABO
// Le Lab sort de scène ou y revient : son micro se ferme, puis se rouvre s'il
// l'était (ios/TakoTaktLab/micro.c).
void micro_scene(bool en_scene);
#endif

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
void reseau_essai_colis(int port);      // celui où écoute le faux Atelier d'un essai

#endif
