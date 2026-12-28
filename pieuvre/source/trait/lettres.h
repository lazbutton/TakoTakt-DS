// Les lettres des dessins (`maquette/dessins/lettres.js`), en images toutes faites (lettres_images.c, fabriquées par
// outils/lettres.mjs) ; les plus grandes se tracent. Un texte se donne en UTF-8, tel qu'il est dans le projet : il sort en
// capitales, sans accent, un signe qu'on n'a pas devient le plus proche (`reduire`).
#ifndef LETTRES_H
#define LETTRES_H
#include "trait.h"

enum { GAUCHE, MILIEU, DROITE };             // ce que dit la place x : le bord gauche du texte, son milieu, son bord droit

// --- L'interface : des places en pixels (PX), dans une `vue_interface` ; un mot commence toujours au pixel --------------------------
// MOT_7 : les libellés (7 pixels et demi de haut). MOT_10 : les noms. FIN_18 : les valeurs. FIN_9 : une note dans une petite case.
enum { MOT_7, MOT_10, FIN_9, FIN_18 };

int mot(const vue_t *V, int taille, int x, int y, const char *s, int gris, int cote);          // rend sa largeur (PX)
int mot_barre(const vue_t *V, int taille, int x, int y, const char *s, int gris, int cote);    // ce qui est coupé
int largeur_mot(int taille, const char *s);

// --- Un dessin : des places en 1/64 de point, dans une `vue_dessin` ---------------------------------------------------------------
// `r` : 0, les petites capitales ; 2, 3, 4 : les grandes lettres fines, en images ; au-delà, elles se tracent, comme partout
// quand la vue n'est pas à 1,9375 pixel par point.
int texte(const vue_t *V, int r, int x, int y, const char *s, int gris);                      // `petit`, `fin` : rend sa largeur
int texte_au_centre(const vue_t *V, int r, int x, int y, const char *s, int gris);            // `petitAuCentre`, `finAuCentre`
int texte_a_droite(const vue_t *V, int r, int x, int y, const char *s, int gris);             // `petitADroite`, `finADroite`
int texte_ecart(const vue_t *V, int r, int x, int y, const char *s, int gris, int ecart);     // l'écart entre deux signes, en points
int largeur_texte(int r, const char *s);                                                      // en points entiers
int largeur_ecart(int r, const char *s, int ecart);
// Un nom au plus grand qui tienne dans `l` points, sur treize de haut (`auPlusGrand`) ; rend le rayon pris (0 : petites capitales, sur
// deux lignes s'il le faut).
int texte_au_plus_grand(const vue_t *V, int x, int y, const char *nom, int l, int gris, int ecart);

// --- Raccourcir --------------------------------------------------------------------------------------------------------------------
void bref(char *vers, int taille, const char *nom, int l);     // en petites capitales, pour l points : au dernier mot entier, sinon à la lettre
void court(char *vers, int taille, const char *nom, int n);    // n signes au plus, au dernier mot entier
char *nombre(char *vers, int v, bool signe);                   // un entier en chiffres, avec son + si `signe` ; rend `vers`

// Les largeurs d'un texte, l'écart par défaut des lettres fines
int ecart_fin(int r);
#endif
