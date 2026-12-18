// TakoTakt DS : dessin en couleurs 16 bits sur les deux écrans (256 × 192).
//
// Chaque écran a une image en mémoire où l'on dessine ; seules les rangées
// touchées sont copiées à l'écran pendant le retour vertical. Pour épargner
// le processeur (le son en prend la moitié), un élément ne se redessine que
// si sa « signature » a changé : zone(clé, signature).

#ifndef DESSIN_H
#define DESSIN_H

#include <stdbool.h>
#include <stdint.h>

#include "images.h"

typedef uint16_t couleur_t;

#define RVB(r, g, b) ((couleur_t)(0x8000 | (((b) >> 3) << 10) | (((g) >> 3) << 5) | ((r) >> 3)))

enum { HAUT, BAS };

#define LARGEUR 256
#define HAUTEUR 192

// Teintes (celles de TakoTakt)
#define C_FOND        RVB(0x11, 0x11, 0x13)
#define C_PANNEAU     RVB(0x18, 0x18, 0x1C)
#define C_CASE        RVB(0x22, 0x22, 0x27)
#define C_CASE_HAUTE  RVB(0x30, 0x30, 0x37)
#define C_TRAIT       RVB(0x2E, 0x2E, 0x34)
#define C_TRAIT_FORT  RVB(0x40, 0x40, 0x48)
#define C_TEXTE       RVB(0xE8, 0xE8, 0xEA)
#define C_SECOND      RVB(0xA3, 0xA3, 0xAB)
#define C_LEGENDE     RVB(0x85, 0x85, 0x8E)
#define C_AMBRE       RVB(0xE9, 0xA2, 0x3B)
#define C_BLEU        RVB(0x7A, 0xA2, 0xF7)
#define C_VERT        RVB(0x4C, 0xC3, 0x8A)
#define C_VIOLET      RVB(0xC7, 0x92, 0xEA)
#define C_ROUGE       RVB(0xE5, 0x53, 0x4B)
#define C_CYAN        RVB(0x56, 0xCC, 0xD6)
#define C_TOUCHE      RVB(0xD8, 0xD8, 0xDC)
#define C_NOIRE       RVB(0x1A, 0x1A, 0x1E)

void dessin_init(void);
void dessin_envoyer(void);          // pendant le retour vertical
void dessin_ecran(int e);           // l'écran où l'on dessine
const uint16_t *dessin_image(int e);    // l'image en mémoire d'un écran

// Mélange de a vers b, t de 0 (a) à 15 (b).
couleur_t melange(couleur_t a, couleur_t b, int t);

// Découpe : rien ne se dessine hors de ce rectangle.
void d_clip(int x, int y, int l, int h);
void d_clip_tout(void);

void d_rect(int x, int y, int l, int h, couleur_t c);
void d_arrondi(int x, int y, int l, int h, int r, couleur_t c);
void d_cadre(int x, int y, int l, int h, int r, couleur_t c);   // contour de 1 pixel
void d_ligne(int x0, int y0, int x1, int y1, couleur_t c);
void d_icone(int x, int y, int icone, couleur_t c);
// Potentiomètre de POTARD_TAILLE pixels : v et origine de 0 à 254.
void d_potard(int x, int y, int v, int origine, couleur_t plein, couleur_t vide);

// Texte UTF-8 ; y est le haut de la ligne. Rend la largeur.
int d_texte(int x, int y, const police_t *p, couleur_t c, const char *t);
int d_textef(int x, int y, const police_t *p, couleur_t c, const char *f, ...)
    __attribute__((format(printf, 5, 6)));
int d_largeur(const police_t *p, const char *t);
int d_hauteur(const police_t *p);
void d_texte_centre(int x, int y, int l, const police_t *p, couleur_t c, const char *t);
void d_texte_droite(int x_droite, int y, const police_t *p, couleur_t c, const char *t);
// Au plus l pixels de large (coupé).
void d_texte_l(int x, int y, int l, const police_t *p, couleur_t c, const char *t);

// Zones : vrai s'il faut redessiner (première fois, signature changée, ou
// écran oublié).
bool zone(uint32_t cle, uint32_t signature);
extern void (*dessin_pause)(void);     // appelé avant chaque zone redessinée (le son)
void zones_oublier(int e);          // tout l'écran à redessiner

// Un passage de dessin d'un écran : zones_debut() avant, zones_changees()
// après. Si les éléments dessinés ne sont pas ceux du passage d'avant (un
// groupe, une piste ou une section qui change), il faut tout redessiner :
// un élément qui revient garderait sinon le dessin de celui qui l'a remplacé.
void zones_debut(void);
bool zones_changees(void);

// Combine une valeur à une signature. (Un simple OU exclusif ne suffit pas :
// sig(a, a) ne dépendrait plus de a.)
static inline uint32_t sig(uint32_t h, uint32_t v)
{
    h ^= v * 0x9E3779B1u + 0x85EBCA6Bu + (h << 6) + (h >> 2);
    return h * 16777619u;
}

uint32_t sig_texte(uint32_t h, const char *t);

#endif
