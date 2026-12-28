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

#include "../../../source/ds/images.h"

typedef uint16_t couleur_t;

#define RVB(r, g, b) ((couleur_t)(0x8000 | (((b) >> 3) << 10) | (((g) >> 3) << 5) | ((r) >> 3)))
// Sur la grille de la DS : 5 bits par couleur (0 à 31).
#define RVB5(r, g, b) ((couleur_t)(0x8000 | ((b) << 10) | ((g) << 5) | (r)))

enum { HAUT, BAS };

#define LARGEUR 256
#define HAUTEUR 192

// Teintes : une palette en mémoire, au choix dans Réglages › Écran. Les fonds
// sont une « encre » (des gris à peine bleutés) : l'écran du haut (un
// afficheur) le plus noir, la façade du bas un cran au-dessus. L'accent
// (rose, lilas, menthe ou citron) sert à l'interface et à la piste Accords ;
// les autres pistes gardent les couleurs de TakoTakt ; ok, attente et alerte
// disent un état (lecture, recherche, défaut).
typedef struct
{
    couleur_t ecran, facade, panneau, case_, releve, creux, eteint, discret;
    couleur_t legende, second, texte, blanc, ivoire, ivoire_ombre;
    couleur_t accent, ok, attente, alerte, bleu, lilas, rouge;
    couleur_t piste[5];         // Accords, Basse, Arpège, Mélodie, Batterie
} palette_t;

enum { PALETTE_ROSE, PALETTE_LILAS, PALETTE_MENTHE, PALETTE_CITRON, NB_PALETTES };

extern palette_t PAL;
// Met une palette en place (0 : rose). Il faut ensuite tout redessiner
// (zones_oublier des deux écrans).
void palette_choisir(int n);
int palette_choisie(void);
// Une palette sans la mettre en place : son accent et ses pistes.
couleur_t palette_accent(int n);
couleur_t palette_piste(int n, int piste);

#define C_ECRAN       (PAL.ecran)
#define C_FACADE      (PAL.facade)
#define C_PANNEAU     (PAL.panneau)
#define C_CASE        (PAL.case_)
#define C_RELEVE      (PAL.releve)
#define C_CREUX       (PAL.creux)
#define C_ETEINT      (PAL.eteint)
#define C_DISCRET     (PAL.discret)
#define C_LEGENDE     (PAL.legende)
#define C_SECOND      (PAL.second)
#define C_TEXTE       (PAL.texte)
#define C_BLANC       (PAL.blanc)
#define C_IVOIRE      (PAL.ivoire)
#define C_IVOIRE_OMBRE (PAL.ivoire_ombre)
#define C_ACCENT      (PAL.accent)
#define C_OK          (PAL.ok)
#define C_ATTENTE     (PAL.attente)
#define C_ALERTE      (PAL.alerte)
#define C_BLEU        (PAL.bleu)
#define C_LILAS       (PAL.lilas)
#define C_ROUGE       (PAL.rouge)
// Des gris neutres pour les reliefs (le filet clair en haut d'un bouton)
#define C_GRIS6       RVB5(6, 6, 6)
#define C_GRIS7       RVB5(7, 7, 7)
#define C_GRIS8       RVB5(8, 8, 8)

void dessin_init(void);
void dessin_envoyer(void);          // pendant le retour vertical
void dessin_ecran(int e);           // l'écran où l'on dessine
const uint16_t *dessin_image(int e);    // l'image en mémoire d'un écran
couleur_t d_fond(void);             // le fond de l'écran où l'on dessine
// Le fond de l'écran du bas : la façade, ou (Live) le noir de l'écran du
// haut. Il faut ensuite le redessiner entier (zones_oublier).
void dessin_bas_sombre(bool sombre);

// Mélange de a vers b, t de 0 (a) à 15 (b).
couleur_t melange(couleur_t a, couleur_t b, int t);

// Découpe : rien ne se dessine hors de ce rectangle.
void d_clip(int x, int y, int l, int h);
void d_clip_tout(void);
void d_clip_et(int x, int y, int l, int h);     // la découpe d'avant, réduite à ce rectangle
typedef struct
{
    int16_t x0, y0, x1, y1;
} decoupe_t;
decoupe_t d_clip_lire(void);
void d_clip_remettre(decoupe_t d);

void d_rect(int x, int y, int l, int h, couleur_t c);
void d_arrondi(int x, int y, int l, int h, int r, couleur_t c);
void d_cadre(int x, int y, int l, int h, int r, couleur_t c);   // contour de 1 pixel
// Un panneau : arrondi, avec un filet plus clair en haut (relief, 0 : sans).
void d_panneau(int x, int y, int l, int h, int r, couleur_t fond, couleur_t relief);
// Un contour en pointillés (2 pixels sur 2), coins coupés.
void d_pointilles(int x, int y, int l, int h, couleur_t c);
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
