// LES OUTILS DE L'INTERFACE : ce avec quoi chaque page s'écrit, au même trait que les dessins (`maquette/outils.js`, et le début de
// `maquette/pages.js`). Une page n'appelle que ceci, le crayon (trait.h) et les lettres (lettres.h) ; ce qui sait où est la croix et
// ce qui se touche (une case de réglage, un bouton, un rail) est dans ui/elements.h et ui/onglets.h, écrit avec ces outils.
//
// Toutes les places en PX (`PX(12)`, `PX(7.5)`), au bord des pixels, comme dans le JavaScript : un nombre de la maquette se recopie.
//
//   En JavaScript                                      En C
//   lib(E, x, y, s, { n: MOT, a: 'c' })                lib(&V, PX(x), PX(y), s, GRIS_MOT, MILIEU)          7 pixels et demi de haut
//   mot(E, x, y, s, { n: BLANC })                      mot(&V, MOT_10, PX(x), PX(y), s, BLANC, GAUCHE)     10
//   nombre(E, x, y, s, { r: 2, n: BLANC })             mot(&V, FIN_18, …)                                  18, en trait fin
//   nombre(E, x, y, s, { r: 2, z: 1 })                 mot(&V, FIN_9, …)                                   9 (un dièse, un « m »)
//   barre(E, x, y, s, …)                               mot_barre(&V, MOT_7, …)                             ce qui est coupé
//   { teinte: AMBRE }                                  vue_t T = vue_teinte(&V, AMBRE); puis &T
//   trait(E, [[a, b], [c, d]], n, { gras: 0.6 })       vue_t F = vue_gras(&V, PART(0.6)); ligne(&F, PX(a), PX(b), PX(c), PX(d), n)
//   trait(E, points, n)                                trait(&V, P, nb, n)
//   grain(E, x, y, n, 0.8)                             point_gris(&V, PX(x), PX(y), n, PART(0.8))
//   rond(E, x, y, r, n)                                anneau(&V, PX(x), PX(y), PX(r), n)
//   forme(E, x, y, l, h, n, { r })                     cadre(&V, PX(x), PX(y), PX(l), PX(h), PX(r), n)     une touche de piano
//   cadre(E, …) : la croix est ici                     croix_cadre(&V, x, y, l, h), en pixels entiers ; les éléments le font pour toi
//   vider(E, x, y, l, h)                               vider(&V, x, y, l, h), en pixels entiers
//   choix, dessous, mene, plus, chevron, corbeille, etoile, curseur, PICTOS : les mêmes, ci-dessous
//
// Une vue, un élément : `vue_t V = place_neuve(BAS, x, y, l, h);` vide le rectangle de l'élément et rend un crayon qui n'en sort pas.
#ifndef OUTILS_H
#define OUTILS_H
#include "../trait/lettres.h"

vue_t place_neuve(int ecran, int x, int y, int l, int h);       // en pixels entiers

static inline int lib(const vue_t *V, int x, int y, const char *s, int gris, int cote) { return mot(V, MOT_7, x, y, s, gris, cote); }
static inline void point_gris(const vue_t *V, int x, int y, int gris, int r) { grain_gros(V, x, y, gris, r); }
static inline void anneau(const vue_t *V, int x, int y, int r, int gris) { rond(V, x, y, r, gris); }

// La croix est ici : un cadre blanc, un seul par écran. `croix_cadres` les compte, écran par écran ; l'essai le vérifie.
void croix_cadre(const vue_t *V, int x, int y, int l, int h);   // en pixels entiers
extern uint8_t croix_cadres[2];

// Un mot choisi parmi ses voisins : blanc, souligné de `teinte` ; sinon gris ; coupé, barré. `x` : son milieu. Rend sa largeur.
// taille : MOT_7 ou MOT_10.
int choix(const vue_t *V, int taille, int x, int y, const char *s, bool choisi, bool coupe, int teinte);

// Le trait sous une chose. ETEINT : à peine visible ; un gris : allumé, de la teinte de la vue ; `attend` : ambre, en tirets.
void dessous(const vue_t *V, int x0, int x1, int y, int gris);
void dessous_attend(const vue_t *V, int x0, int x1, int y);

// Un mot qui mène ailleurs : le mot, puis un chevron. `x` : sa droite. Rend la largeur du mot.
int mene(const vue_t *V, int x, int y, const char *s, int gris);

// Des signes ; (cx, cy) : leur milieu.
void signe_plus(const vue_t *V, int cx, int cy, int gris);
void signe_moins(const vue_t *V, int cx, int cy, int gris);
void chevron(const vue_t *V, int cx, int cy, int sens, int gris);           // -1 : ‹ ; 1 : ›
void chevron_debout(const vue_t *V, int cx, int cy, int sens, int gris);    // -1 : vers le haut ; 1 : vers le bas (ce qui s'ouvre)
void corbeille(const vue_t *V, int cx, int cy, int gris);
void etoile(const vue_t *V, int cx, int cy, int gris);
void points_suite(const vue_t *V, int cx, int cy, int gris);                // •••
void ondes(const vue_t *V, int cx, int bas, int gris);                      // le Wi-Fi, 24 de large ; `bas` : leur pied
void ondes_petites(const vue_t *V, int cx, int bas, int gris);              // le même, dans la ligne d'état
void note_de_musique(const vue_t *V, int cx, int cy, int gris);
void loupe(const vue_t *V, int cx, int cy, int gris);
void triangle(const vue_t *V, int x, int cy, int gris);                     // la lecture ; x : sa gauche
void carre_arret(const vue_t *V, int cx, int cy, int gris);
// Un interrupteur : un trait, un rond d'un côté ou de l'autre. (x, y) : son coin, 22 × 12 ; il vide ce qui est sous son rond.
void curseur(const vue_t *V, int x, int y, bool allume);                    // en pixels entiers

// Les pictos de la barre d'onglets, seize pixels sur douze ; (x, y) : leur coin, en pixels entiers. Dans l'ordre des onglets.
enum { PICTO_PAS, PICTO_ACCORDS, PICTO_SON, PICTO_REGLAGES, PICTO_JOUER, PICTO_SCENES, PICTO_GESTES, PICTO_MIXAGE };
void picto(const vue_t *V, int quel, int x, int y, int gris);

// La jauge d'un réglage, d'un bout à l'autre (a, b, en PX), sur la ligne y. `part`, `depuis` : sa valeur et son zéro, sur 256.
void jauge_fine(const vue_t *V, int a, int b, int y, int part, int depuis, int encre, int teinte);
void jauge_choix(const vue_t *V, int a, int b, int y, int nb, int lequel, int encre, int teinte);      // une case par choix (six au plus)

#endif
