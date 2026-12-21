// TakoTakt DS sur la 3DS : ce que materiel.c fait avec libctru, pour les
// autres fichiers. (libctru et la fausse libnds, essais/hote/nds.h, donnent
// les mêmes noms à des choses différentes : seul materiel.c inclut 3ds.h.)

#ifndef MATERIEL_H
#define MATERIEL_H

#include <stdbool.h>
#include <stdint.h>

void materiel_init(void);
void materiel_fin(void);
// Une fois par image : faux quand la console ferme l'app. Attend là tant que
// le menu HOME est devant.
bool materiel_tourner(void);
bool materiel_nouvelle(void);           // une New 3DS (ou New 2DS) : 804 MHz
uint32_t materiel_hasard(void);
const char *materiel_carte(void);       // le début des chemins de la carte SD

// L'heure, en tops du bus de la DS (le compteur de la 3DS bat 8 fois plus vite).
uint64_t materiel_tops(void);
void materiel_dormir(uint64_t tops);    // cette durée
uint32_t materiel_images(void);         // les retours verticaux, comptés

// Les touches tenues (les bits de KEY_A… de nds.h, KEY_TOUCH compris) et le
// stylet, en pixels de la DS.
uint32_t materiel_touches(int *x, int *y);

// Les rangs y0 à y1 de l'image d'un écran de la DS (0 : haut, 1 : bas) ont
// changé ; materiel_montrer agrandit ce qui a changé et le montre.
void materiel_sale(int e, int y0, int y1);
void materiel_montrer(int e, const uint16_t *image);

// Le son : SON_TAMPONS morceaux de SON_TRAMES trames, joués l'un après
// l'autre au rythme exact de la DS (32 728,5 par seconde, la fréquence du DSP).
#define SON_TRAMES 160                  // une trame du DSP : 4,9 ms
#define SON_TAMPONS 8                   // 39 ms d'avance
bool materiel_son_init(void);           // faux : le DSP ne démarre pas (pas de dspfirm.cdc)
int16_t *materiel_son_tampon(int i);
void materiel_son_jouer(int i);
bool materiel_son_fini(int i);          // le morceau i a été joué

// L'adresse de la console sur le Wi-Fi (0 : pas connectée). Ouvre les prises
// du système quand le Wi-Fi arrive, et les rend quand il part.
uint32_t materiel_adresse(void);

#endif
