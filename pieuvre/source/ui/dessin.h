// TakoTakt avec la pieuvre : ce qui est autour du dessin. Les zones et leurs signatures, la palette, l'envoi des écrans. Tout ce qui se
// trace est au crayon (../trait/), par les outils (../outils/outils.h).
//
// Une couleur est un octet, comme un pixel : la clarté (0 à 31) dans les cinq bits du haut, la teinte dans les trois du bas.
//
// Pour épargner le processeur (le son en prend la moitié), un élément ne se redessine que si sa « signature » a changé :
// zone(clé, signature).
#ifndef UI_DESSIN_H
#define UI_DESSIN_H

#include <stdbool.h>
#include <stdint.h>

#include "../../../source/ds/images.h"       // les noms des icônes (ICONE_…) : elements.h en trace le signe
#include "../trait/ecrans.h"
#include "../trait/trait.h"

typedef uint8_t couleur_t;
#define OCTET(clarte, teinte) ((couleur_t)((clarte) << 3 | (teinte)))

#define LARGEUR ECRAN_L
#define HAUTEUR ECRAN_H

// Les couleurs des rôles : une teinte par piste, toujours la même ; l'ambre pour ce qui attend ou alerte. L'accent est une teinte de la
// palette : en changer (palette_choisir) ne redessine rien.
typedef struct
{
    couleur_t eteint, accent, ok, attente, alerte;
    couleur_t piste[5];         // Accords, Basse, Arpège, Mélodie, Batterie
} palette_t;

enum { PALETTE_ROSE, PALETTE_LILAS, PALETTE_MENTHE, PALETTE_AMBRE, NB_PALETTES };

extern const palette_t PAL;
void palette_choisir(int n);
int palette_choisie(void);
couleur_t palette_accent(int n);        // l'accent d'une palette, sans la mettre en place

#define C_ETEINT      (PAL.eteint)
#define C_ACCENT      (PAL.accent)
#define C_OK          (PAL.ok)
#define C_ATTENTE     (PAL.attente)
#define C_ALERTE      (PAL.alerte)

void dessin_init(void);
void dessin_envoyer(void);          // pendant le retour vertical
void dessin_ecran(int e);           // l'écran où l'on dessine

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
