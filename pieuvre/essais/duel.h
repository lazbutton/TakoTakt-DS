// Le duel : deux interfaces l'une contre l'autre, par le vrai protocole de l'ensemble. Voir duel.c.
#ifndef DUEL_H
#define DUEL_H
#include <stdbool.h>
#include <stdint.h>
#include "../../source/coeur/ensemble.h"

extern const char *const DUEL_INTERFACE;                // « ancienne », « nouvelle »

// Ce que donne chaque interface (duel_ui.h)
int duel_regard(char *t, int taille);
void duel_vue_ecrire(uint8_t v[ENS_VUE]);
void duel_vue_lire(const uint8_t v[ENS_VUE]);
bool duel_present(int genre, int id);
bool duel_bornes(void);                                 // tout ce que la vue a écrit est dans ce que l'écran sait montrer
const char *duel_message(void);
int duel_ecrans(void);                                  // les pixels qui diffèrent d'un dessin complet
void duel_image(int ecran, uint16_t *vers);             // un écran, en seize bits
int duel_regles(void);                                  // la nouvelle : ses cadres et ses marges en faute

// L'ensemble, par les fils qui relient les consoles (duel_radio.c)
void radio_relier(int nb, const int *fils, int perte);  // perte : sur mille
void radio_tour(void);
void radio_echanger(void);                              // un sous-pas : tout ce qui est écrit part, tout ce qui est venu se lit
void radio_dire(int sorte, const void *o, int n);       // à côté du protocole : aux autres consoles de l'essai
bool radio_vivant(void);                                // il y a encore quelqu'un au bout d'un fil
extern void (*radio_entendre)(int sorte, const uint8_t *o, int n);
#endif
