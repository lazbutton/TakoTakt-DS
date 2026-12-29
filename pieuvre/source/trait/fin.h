// Le crayon à une autre définition que celle de la DS : l'app iPhone (ios/TakoTaktDS/crayon.c), compilée avec CRAYON_FIN.
//
// L'interface croit toujours dessiner 256 × 192 pixels. Chaque tracé du crayon passe d'abord par ici : il se fait aussi sur une image à
// la définition de l'iPhone, d'après les mêmes places, puis sur l'image de la DS. Ce qui est une image sur la DS (une lettre, un tampon)
// s'y trace pour de bon.
//
// Sans CRAYON_FIN (la ROM, ses essais), ce fichier ne fait rien : la ROM est la même à l'octet près.
#ifndef FIN_H
#define FIN_H
#include "trait.h"

#ifdef CRAYON_FIN
enum { EN_PIXELS = 1, EN_FIN = 2 };
extern int crayon_ou;                       // où va le crayon : sur l'image de la DS, sur la fine, ou les deux

void couleur_pleine(int teinte, int accent, int rvb[3]);          // couleurs.c
void fin_suivre(const vue_t *V, const pt_t *P, int n, const uint8_t *gris, int de, int a, int e, const tirets_t *T);
void fin_grain(const vue_t *V, int x, int y, int gris, int r);
void fin_carre(const vue_t *V, int x, int y, int l, int h, int gris);
void fin_cacher(const vue_t *V, const pt_t *P, int n);
void fin_vider(const vue_t *V, int x, int y, int l, int h);

// En tête d'un tracé : la version fine, et rien d'autre si le crayon ne va pas sur l'image de la DS.
#define FIN(trace) do { if (crayon_ou & EN_FIN) trace; if (!(crayon_ou & EN_PIXELS)) return; } while (0)
// Tracer quelque chose sur l'image fine seulement.
#define FIN_SEUL(trace) do { const int ou_ = crayon_ou; if (ou_ & EN_FIN) { crayon_ou = EN_FIN; trace; crayon_ou = ou_; } } while (0)
#else
#define FIN(trace) ((void)0)
#define FIN_SEUL(trace) ((void)0)
#endif
#endif
