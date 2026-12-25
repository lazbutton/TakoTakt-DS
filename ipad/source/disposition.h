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
//
// Un doigt posé sur l'écran du haut, qui ne sert à rien d'autre, le glisse :
// l'app a deux jeux, TakoTakt DS et TakoTakt Lab, côte à côte comme deux
// pages (glisse_position, glisse_cible). Dans le Lab, un second doigt sur
// l'écran du bas fait un pincement : le premier n'est plus le stylet, le Lab
// reçoit leur milieu et leur écart ; un des deux levé, le pincement est fini
// et celui qui reste ne fait plus rien.
#define DOIGTS_MAX 12

typedef struct
{
    struct
    {
        uint8_t role;
        int8_t touche;
        int16_t x, y;           // où il est, en points de la vue
    } doigt[DOIGTS_MAX];
    int16_t sx, sy;             // le stylet, en pixels de la DS (sa dernière place, une fois levé)
    int16_t gx, gy;             // le doigt qui glisse : où il s'est posé
    int16_t mx, my;             // le pincement : son milieu en pixels de la DS, son écart sur 256
    int32_t ecart, ecart_pose;  // (256 à la pose) ; l'écart en points, celui de la pose
    bool lab;                   // le Lab est en scène : deux doigts y pincent
} doigts_t;

void doigts_init(doigts_t *g);
// Le jeu en scène : le Lab (vrai) ou TakoTakt DS. Un pincement en cours finit.
void doigts_lab(doigts_t *g, bool lab);
void doigts_poser(doigts_t *g, const disposition_t *d, int doigt, int x, int y);
void doigts_bouger(doigts_t *g, const disposition_t *d, int doigt, int x, int y);
void doigts_lever(doigts_t *g, int doigt);
// La planche change sous les doigts (l'iPad tourne) : tout se lâche, et un
// doigt resté posé ne fait plus rien avant de se lever.
void doigts_tous_lever(doigts_t *g);

uint32_t doigts_tenues(const doigts_t *g);              // les touches tenues
bool doigts_stylet(const doigts_t *g, int *x, int *y);  // le stylet est-il posé, et où
// Le doigt qui glisse l'écran du haut (−1 : aucun), et de combien depuis sa pose.
int doigts_glisse(const doigts_t *g, int *dx, int *dy);
// Deux doigts pincent-ils, et comment : leur milieu en pixels de la DS, leur
// écart sur 256 (256 à la pose, 512 deux fois plus écartés).
bool doigts_pince(const doigts_t *g, int *x, int *y, int *echelle);

// D'un jeu à l'autre. « jeu » : 0, TakoTakt DS (à gauche) ; 1, le Lab.
// Où sont les écrans quand le doigt a glissé de dx sur un écran de cette
// largeur, en 1024es : 0, TakoTakt DS ; 1024, le Lab ; ils suivent le doigt, et
// résistent au-delà du dernier jeu.
int glisse_position(int jeu, int dx, int largeur);
// Le jeu où ils se posent, le doigt levé après « ms » millisecondes : l'autre
// s'il est allé assez loin (le quart de la largeur) ou assez vite, de côté.
int glisse_cible(int jeu, int dx, int dy, int ms, int largeur);

#endif
