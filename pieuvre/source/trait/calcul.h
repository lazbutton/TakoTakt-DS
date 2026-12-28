// De quoi calculer un dessin sans virgule flottante.
//
// Les unités, partout dans pieuvre/ :
//   - une place : en 1/64 de point (PT), un `pt_t` ; ou en pixels pour l'interface, à la même échelle (PX, le même nombre) ;
//   - un angle : en 1/65536 de tour, 0 en haut, dans le sens de la montre (comme `sur` et `arc` de toile.js) ;
//   - une part (de 0 à 1), un sinus : 256 pour 1 (`mel`, `lisse`), 16384 pour 1 (`sinus`, `cosinus`) ;
//   - un gris : en 1/16, de 0 à 240 (GRIS(15)) ;
//   - le temps du morceau : en 1/256 de pas (dessins.h).
// PT, GRIS, TOUR et PART prennent une constante à virgule (le compilateur la calcule) ou un entier, constant ou non : `PT(12.5)`,
// `PT(x)`. Jamais un calcul à virgule sur une variable ; le Makefile du banc refuse un dessin qui en ferait.
#ifndef CALCUL_H
#define CALCUL_H
#include <stdbool.h>
#include <stdint.h>

#define ECHELLE(x, n) _Generic((x) + 0, int: (int)((x) * (n)), default: (int)((x) * (n) + ((x) < 0 ? -0.5 : 0.5)))
#define PT(x) ECHELLE(x, 64)
#define PX(x) PT(x)
#define GRIS(n) ECHELLE(n, 16)
#define TOUR(t) ECHELLE(t, 65536)
#define PART(k) ECHELLE(k, 256)

typedef struct { int16_t x, y; } pt_t;       // en 1/64 de point : de -512 à 511 points

static inline int borne(int v, int a, int b) { return v < a ? a : v > b ? b : v; }
static inline int mini(int a, int b) { return a < b ? a : b; }
static inline int maxi(int a, int b) { return a > b ? a : b; }
static inline int absolu(int a) { return a < 0 ? -a : a; }
static inline pt_t pt(int x, int y) { return (pt_t){ (int16_t)x, (int16_t)y }; }
static inline int mel(int a, int b, int k) { return a + (((b - a) * k + 128) >> 8); }           // de a (k = 0) à b (k = 256)
static inline int lisse(int k) { k = borne(k, 0, 256); return (k * k * (768 - 2 * k)) >> 16; }  // 0 à 256, douce aux deux bouts

int sinus(int angle);                        // 16384 pour 1
static inline int cosinus(int angle) { return sinus(angle + 16384); }
uint32_t racine(uint32_t n);                 // la racine carrée, arrondie en dessous
int longueur(int x, int y);                  // la longueur d'un vecteur (jusqu'à 32000 de côté)
int decroit(int x);                          // exp(-x), x en 1/256 (0 au moins) ; 256 pour 1
// Le « hasard » des dessins (toile.js) : le même nombre qu'elle pour les mêmes a et b, de 0 à 65535. Il coûte dix sinus : se calcule
// une fois et se garde (iris.c).
int hasard(int a, int b);

// Le point d'un cercle, à l'angle donné.
pt_t sur(int cx, int cy, int r, int angle);
// Des lignes : elles écrivent leurs points dans P et rendent combien. Elles prennent juste assez de points pour que l'œil n'y voie
// pas de facettes sur l'écran du haut (moins d'un dixième de pixel).
#define ARC_POINTS 100                       // jamais plus, quel que soit l'arc (deux tours et 64 points de rayon)
int arc(pt_t *P, int cx, int cy, int rx, int ry, int de, int a, int rot);
#define BEZIER_POINTS 16
int bezier(pt_t *P, pt_t a, pt_t b, pt_t c, pt_t d, int n);    // n + 1 points ; n = 0 : juste assez, BEZIER_POINTS + 1 au plus

#endif
