// TakoTakt DS sur l'iPhone : ce que la coque Swift appelle.
//
// Le reste est le code de la DS (source/coeur, source/ds/ui.c, dessin.c,
// images.c, stockage.c) sur une console sans matériel : console.c (la
// boucle de source/main.c, les touches, les écrans, la carte), son.c
// (l'horloge, le son, la mesure du processeur), reseau_iphone.c (le Wi-Fi
// de l'iPhone et les prises UDP de la DS : la session du Mac, l'ensemble).

#ifndef PONT_H
#define PONT_H

#include <stdbool.h>
#include <stdint.h>

// Les trames du son par seconde : celles de la DS (le bus divisé par 1024).
#define TAKO_FREQ 32728.498046875

// Les touches : les bits de KEY_A… (essais/hote/nds.h).
enum
{
    TAKO_A = 1 << 0,
    TAKO_B = 1 << 1,
    TAKO_SELECT = 1 << 2,
    TAKO_START = 1 << 3,
    TAKO_DROITE = 1 << 4,
    TAKO_GAUCHE = 1 << 5,
    TAKO_HAUT = 1 << 6,
    TAKO_BAS = 1 << 7,
    TAKO_R = 1 << 8,
    TAKO_L = 1 << 9,
    TAKO_X = 1 << 10,
    TAKO_Y = 1 << 11,
};

// Lance la console : la boucle de source/main.c, dans un fil à elle.
void tako_demarrer(void);

// Le temps entre une trame qui quitte l'anneau du son et le haut-parleur (s).
void tako_latence(double secondes);

// L'avance que doit prendre l'anneau du son (s) : quand l'app passe derrière,
// avant qu'iOS ne tire le son par gros morceaux (l'écran verrouillé) ; 0 :
// celle de la DS (31 ms), ou plus si les appels sont gros.
void tako_avance(double secondes);

// Les touches tenues, et le stylet sur l'écran du bas (en pixels de la DS,
// 256 × 192). Un appui plus court qu'une image compte pour une image.
void tako_touches(uint32_t tenues);
void tako_stylet(bool appuye, int x, int y);

// Les deux écrans (256 × 192, RGBA), copiés si une image plus récente que
// « vue » est prête ; rend le numéro de la dernière.
uint32_t tako_ecrans(uint32_t vue, uint32_t *haut, uint32_t *bas);

// Le son, pour le fil du son de l'iPhone : « trames » trames, gauche et droite.
void tako_son(float *gauche, float *droite, int trames);

#endif
