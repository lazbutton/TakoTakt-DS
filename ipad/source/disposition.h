// TakoTakt DS sur l'iPad mini : la disposition et les doigts.
//
// L'écran du premier iPad mini (1024 × 768, un pixel par point) fait quatre
// écrans de DS de large et quatre de haut : les écrans de la DS s'y
// agrandissent d'un nombre entier de fois, chaque pixel de la DS en un carré
// net. Deux planches, selon la façon de tenir l'iPad :
//
//   couché (1024 × 768) : les deux écrans l'un sur l'autre au milieu, × 2
//   (512 × 768, toute la hauteur), les touches de chaque côté, sous les
//   pouces : L et la croix à gauche, R et X Y A B à droite, SELECT et START
//   en bas ;
//
//   debout (768 × 1024) : l'écran du bas × 3 sur toute la largeur (768 × 576),
//   pour le doigt, l'écran du haut × 2 au-dessus (512 × 384), les touches de
//   part et d'autre de lui.
//
// Sans UIKit : la coque (Coque.m, Touches.m) dessine d'après ces cadres et
// donne ses doigts ; les essais du Mac (essais/ipad.c) en font autant.

#ifndef DISPOSITION_H
#define DISPOSITION_H

#include <stdbool.h>
#include <stdint.h>

// Un écran de la DS.
#define DS_LARGEUR 256
#define DS_HAUTEUR 192

// Les touches, dans l'ordre où elles se dessinent : les gâchettes, SELECT et
// START, la croix, X Y A B.
enum
{
    T_AUCUNE = -1,
    T_L,
    T_R,
    T_SELECT,
    T_START,
    T_HAUT,
    T_BAS,
    T_GAUCHE,
    T_DROITE,
    T_X,
    T_Y,
    T_A,
    T_B,
    NB_TOUCHES,
};

typedef struct
{
    int16_t x, y, l, h;
} cadre_t;

typedef struct
{
    bool couche;                // la planche couchée (1024 × 768), ou debout
    cadre_t planche;            // au milieu de la vue
    cadre_t ecran[2];           // celui du haut, celui du bas
    int16_t echelle[2];         // leur agrandissement : 2 ou 3
    cadre_t croix;              // la croix entière
    cadre_t touche[NB_TOUCHES]; // ce qui se dessine (un bras, pour la croix)
    int16_t marge;              // ce qu'une touche prend autour d'elle sous le doigt
    int16_t portee, mort;       // la croix sous le doigt : jusqu'où autour de son centre, et son creux
} disposition_t;

// La planche d'une vue de cette taille, en points : couchée si la vue est
// plus large que haute, au milieu d'elle (une vue plus petite en coupe les
// bords).
void disposition_faire(disposition_t *d, int largeur, int hauteur);

// La touche sous ce point de la vue. La croix se lit à l'angle autour de son
// centre (le pouce glisse d'un bras à l'autre) ; les autres prennent leur
// marge, la plus proche l'emporte. Sur un écran : aucune.
int disposition_touche(const disposition_t *d, int x, int y);

// Le bit de la touche (TAKO_… de Pont.h, KEY_… de la DS).
uint32_t disposition_masque(int touche);

// Les doigts. Le premier posé sur l'écran du bas est le stylet, et le reste
// jusqu'à ce qu'il se lève, même sorti de l'écran ; les autres tiennent la
// touche qu'ils ont sous eux, et en changent en glissant. Plusieurs à la
// fois : tenir L en touchant l'écran, tenir A en appuyant sur la croix.
#define DOIGTS_MAX 12

typedef struct
{
    struct
    {
        uint8_t role;
        int8_t touche;
    } doigt[DOIGTS_MAX];
    int16_t sx, sy;             // le stylet, en pixels de la DS (sa dernière place, une fois levé)
} doigts_t;

void doigts_init(doigts_t *g);
void doigts_poser(doigts_t *g, const disposition_t *d, int doigt, int x, int y);
void doigts_bouger(doigts_t *g, const disposition_t *d, int doigt, int x, int y);
void doigts_lever(doigts_t *g, int doigt);
// La planche change sous les doigts (l'iPad tourne) : tout se lâche, et un
// doigt resté posé ne fait plus rien avant de se lever.
void doigts_tous_lever(doigts_t *g);

uint32_t doigts_tenues(const doigts_t *g);              // les touches tenues
bool doigts_stylet(const doigts_t *g, int *x, int *y);  // le stylet est-il posé, et où

#endif
