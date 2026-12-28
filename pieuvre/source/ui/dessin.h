// TakoTakt avec la pieuvre : l'ancien dessin (des rectangles, une police en images), sur les écrans du crayon.
//
// Les pages qui n'ont pas encore leur fiche se dessinent avec lui ; une page refaite n'a plus que le crayon (../trait/) et les
// outils communs (outils.h). Il reste d'ici, quand tout sera refait : les zones, et l'envoi.
//
// Un pixel est un octet, comme pour le crayon : la clarté (0 à 31) dans les cinq bits du haut, la teinte dans les trois du bas.
// Ici, une couleur EST un octet, et la dernière posée l'emporte (le crayon, lui, garde la plus claire).
//
// Pour épargner le processeur (le son en prend la moitié), un élément ne se redessine que si sa « signature » a changé :
// zone(clé, signature).
#ifndef UI_DESSIN_H
#define UI_DESSIN_H

#include <stdbool.h>
#include <stdint.h>

#include "../../../source/ds/images.h"
// En attendant leur fiche, les anciennes pages se passent de deux des anciennes polices, la grasse et celle des titres (14 Ko) : la place
// de ce qu'on ajoute.
#define POLICE_FORTE POLICE_TEXTE
#include "../trait/ecrans.h"
#include "../trait/trait.h"

typedef uint8_t couleur_t;
#define OCTET(clarte, teinte) ((couleur_t)((clarte) << 3 | (teinte)))

#define LARGEUR ECRAN_L
#define HAUTEUR ECRAN_H

// Les couleurs des rôles : une teinte par piste, toujours la même ; l'ambre pour ce qui attend ou alerte ; le reste, des clartés
// du blanc. L'accent est une teinte de la palette : en changer (palette_choisir) ne redessine rien.
typedef struct
{
    couleur_t ecran, facade, panneau, case_, releve, creux, eteint, discret;
    couleur_t legende, second, texte, blanc, ivoire, ivoire_ombre;
    couleur_t accent, ok, attente, alerte, bleu, lilas, rouge;
    couleur_t piste[5];         // Accords, Basse, Arpège, Mélodie, Batterie
} palette_t;

enum { PALETTE_ROSE, PALETTE_LILAS, PALETTE_MENTHE, PALETTE_AMBRE, NB_PALETTES };

extern const palette_t PAL;
void palette_choisir(int n);
int palette_choisie(void);
couleur_t palette_accent(int n);        // l'accent d'une palette, sans la mettre en place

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
// Le filet clair en haut d'un bouton
#define C_GRIS6       OCTET(6, ENCRE)
#define C_GRIS7       OCTET(7, ENCRE)
#define C_GRIS8       OCTET(8, ENCRE)

void dessin_init(void);
void dessin_envoyer(void);          // pendant le retour vertical
void dessin_ecran(int e);           // l'écran où l'on dessine
#define d_fond() C_ECRAN            // le fond des deux écrans : noir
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
bool zones_changees(void);          // vrai : ce qui a changé de contenu vient d'être vidé, il faut repasser

// Un écran a trois étages au plus, chacun sur toute sa largeur, qui changent de contenu l'un sans l'autre : en bas, le rail, la page, la
// barre d'onglets ; en haut, la ligne d'état, le dessin et sa bande, le pied. `etage` : les zones qui suivent sont dans celui-ci, des
// rangées y0 à y1 - 1 (sans lui, celui du milieu a tout l'écran).
void etage(int k, int y0, int y1);
void zones_perdre(int e);           // une autre page : l'étage du milieu sera vidé après le prochain passage, qui n'y dessine rien
void zones_oublier_milieu(int e);   // l'étage du milieu à redessiner, tout de suite
bool zones_neuves(void);            // un étage a été vidé depuis la dernière fois qu'on l'a demandé

// Combine une valeur à une signature. (Un simple OU exclusif ne suffit pas :
// sig(a, a) ne dépendrait plus de a.)
static inline uint32_t sig(uint32_t h, uint32_t v)
{
    h ^= v * 0x9E3779B1u + 0x85EBCA6Bu + (h << 6) + (h >> 2);
    return h * 16777619u;
}

uint32_t sig_texte(uint32_t h, const char *t);

#endif
