// Le crayon de TakoTakt : le trait fin et lissé des dessins de la pieuvre, en entiers, sur deux images de 256 × 192.
// Le modèle : la toile de la maquette (`maquette/ecran.js`, `Vue`). Même épaisseur, même lumière, le plus clair l'emporte.
//
// Un pixel est un octet : la clarté dans les cinq bits du haut (0 à 31), la teinte dans les trois du bas. Le plus grand octet est donc
// le plus clair : c'est toute la règle du mélange. La palette (`ecrans.h`) en fait une couleur.
//
// Tout se dessine dans une VUE : un repère posé sur un écran, avec son échelle, sa découpe et la teinte du crayon. Une vue est une
// valeur : on la copie pour en changer un champ, on ne remet jamais rien en place.
//   - `vue_dessin(e, x, y)`   : les 128 × 64 points d'un dessin, à 1,9375 pixel par point (248 × 124 pixels) ;
//   - `vue_interface(e)`      : l'interface, en pixels, 0 au bord gauche du premier.
#ifndef TRAIT_H
#define TRAIT_H
#include "calcul.h"

#define ECRAN_L 256
#define ECRAN_H 192
#ifndef DESSIN_H
enum { HAUT, BAS };
#endif

// Les teintes. ENCRE : le blanc à peine bleuté. ACCENT : celle des Réglages ; la changer ne redessine rien.
enum { ENCRE, ROSE, LILAS, BLEU, AQUA, MENTHE, AMBRE, ACCENT };

// Les gris de l'interface (ceux de `outils.js`) : ce qui compte, ce qui se touche, un libellé au repos, ce qui aide, un trait éteint.
enum { BLANC = GRIS(15), CLAIR = GRIS(11), GRIS_MOT = GRIS(7), FAIBLE = GRIS(5), FOND = GRIS(4), ETEINT = GRIS(3) };

typedef struct
{
    int32_t x, y;               // où tombe le point (0, 0), en 1/1024 de pixel
    int16_t x0, y0, x1, y1;     // la découpe, en pixels : de x0 à x1 - 1, de y0 à y1 - 1
    uint16_t gras;              // l'épaisseur du crayon : 256 pour un pixel, à multiplier par 0,56 (noir) à 0,84 (blanc)
    uint8_t z;                  // seizièmes de pixel par point (31 : un dessin ; 16 : l'interface)
    uint8_t ecran, teinte;
} vue_t;

vue_t vue_interface(int ecran);                                 // en pixels ; un trait y a l'épaisseur d'un trait de dessin
vue_t vue_dessin(int ecran, int x, int y);                      // un dessin, son coin au pixel (x, y)
vue_t vue_zoom(int ecran, int x, int y, int z);                 // le même à une autre échelle : 16 (1 pixel par point), 24 (1,5), 32 (2)
vue_t vue_teinte(const vue_t *V, int teinte);                   // la même, d'une autre teinte
vue_t vue_gras(const vue_t *V, int k);                          // la même, d'un crayon k / 256 fois plus gros
vue_t vue_fenetre(const vue_t *V, int x0, int y0, int x1, int y1);   // réduite aux points x0 à x1 compris, comme `fenetre`
vue_t vue_coupe(const vue_t *V, int x, int y, int l, int h);    // réduite à ce rectangle de pixels

// --- Des lignes -------------------------------------------------------------------------------------------------------------

// Les tirets : le plein, le vide, le départ, en 1/64 de point.
typedef struct { int16_t plein, vide, depart; } tirets_t;

void trait(const vue_t *V, const pt_t *P, int n, int gris);                          // une ligne qui suit n points (1 : un rond)
void trait_epais(const vue_t *V, const pt_t *P, int n, int gris, int e);             // e : 256 pour l'épaisseur du crayon
void trait_tirets(const vue_t *V, const pt_t *P, int n, int gris, tirets_t t);
void trait_degrade(const vue_t *V, const pt_t *P, int n, int de, int a);             // du gris `de`, au début, au gris `a`, au bout
void trait_gris(const vue_t *V, const pt_t *P, int n, const uint8_t *gris);          // un gris par point ; en dessous de 8 : rien
void ligne(const vue_t *V, int x0, int y0, int x1, int y1, int gris);                // d'un point à l'autre
void rond(const vue_t *V, int cx, int cy, int r, int gris);                          // un cercle
void grain(const vue_t *V, int x, int y, int gris);                                  // `pt` : un point tout seul
void grain_gros(const vue_t *V, int x, int y, int gris, int r);                      // r : 256 pour le grain ordinaire
void carre(const vue_t *V, int x, int y, int l, int h, int gris);                    // plein, aux coins adoucis ; (x, y) : son milieu
void cadre(const vue_t *V, int x, int y, int l, int h, int r, int gris);             // le tour d'un rectangle, juste dedans, aux coins ronds

// --- Du noir ----------------------------------------------------------------------------------------------------------------

void cacher(const vue_t *V, const pt_t *P, int n);              // vider une forme : ce qui passe devant
void vider(const vue_t *V, int x, int y, int l, int h);         // vider un rectangle, en pixels
void vider_vue(const vue_t *V);                                 // vider toute la découpe

// --- Les images -------------------------------------------------------------------------------------------------------------

extern void (*dessin_pause)(void);                              // le son : à appeler entre deux traits, jamais au milieu (0 : personne)
extern uint8_t ecran_image[2][ECRAN_H][ECRAN_L];
extern uint32_t ecran_sale[2];                                  // une bande de huit rangées par bit : ce qui a changé
extern uint32_t ecran_large[2];                                 // celles qui ont changé d'un bord à l'autre ; sinon, de ecran_de à ecran_a
extern uint8_t ecran_de[2][ECRAN_H / 8], ecran_a[2][ECRAN_H / 8];     // en mots de quatre pixels ; ecran_a : le premier dehors
static inline void ecran_salir(int e, int y0, int y1)           // les rangées y0 à y1 comprises
{
    y0 >>= 3; y1 >>= 3;
    if (y0 <= y1) { const uint32_t m = (2u << y1) - (1u << y0); ecran_sale[e] |= m; ecran_large[e] |= m; }
}
// … et de x0 à x1 - 1 seulement : l'envoi d'un petit élément (un point qui bat, un niveau) coûte quatre fois moins.
static inline void ecran_salir_de(int e, int y0, int y1, int x0, int x1)
{
    if (x1 - x0 > 160) { ecran_salir(e, y0, y1); return; }
    for (x0 >>= 2, x1 = (x1 + 3) >> 2, y0 >>= 3, y1 >>= 3; y0 <= y1; y0++)
    {
        if (!(ecran_sale[e] >> y0 & 1)) { ecran_sale[e] |= 1u << y0; ecran_de[e][y0] = (uint8_t)x0; ecran_a[e][y0] = (uint8_t)x1; continue; }
        if (ecran_de[e][y0] > x0) ecran_de[e][y0] = (uint8_t)x0;
        if (ecran_a[e][y0] < x1) ecran_a[e][y0] = (uint8_t)x1;
    }
}

// Pour lettres.c : une lettre toute faite. `T` : l'octet de chacun de ses seize niveaux (0 pour le premier).
void poser_lettre(const vue_t *V, const uint16_t *image, int x, int y, const uint8_t *T);

#endif
