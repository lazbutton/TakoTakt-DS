// LES MOMENTS : après un geste qui fait quelque chose (couper, vider, garder…), un dessin prend l'écran du haut une seconde ou deux.
//
//   À chaque image, tant que `temps < moment_dure(quel)` :
//     int i = moment_image(quel, temps);                      // elle ne change que neuf fois par seconde, à 140
//     if (i != montree) { montree = i; vider_vue(&V); moment(&V, quel, temps, &E); }
//
// `temps` : ce qui s'est écoulé depuis son début, en 1/256 de pas (le `horloge` de musique_t, moins celle d'alors) ; tout temps est bon.
// `V` : la place d'un dessin, déjà vidée (`vue_dessin(HAUT, 4, 18)`). Un nom trop long se raccourcit, un nom absent ne s'écrit pas.
//
// Les traits sont cuits (outils/cuire.mjs, films.c), les mots écrits par-dessus. Deux dépendent d'une valeur et sont portés en C comme
// les autres dessins : la bouteille (`dessins/bouteille.c`) et le yo-yo (`dessins/yoyo.c`).
#ifndef MOMENTS_H
#define MOMENTS_H
#include "../dessins/dessins.h"

// Quel dessin, quand, et ce qu'il faut remplir dans `moment_t`. L'ordre est celui de CUITS (outils/cuire.mjs).
enum
{
    COFFRE,                     // SAVED : le morceau enregistré. mot : son nom
    CARILLON,                   // la tonalité. quoi : la tonique (« F# ») ; mot : la gamme (« MAJOR »)
    BALAI,                      // CLEAR : ce qu'on a vidé. mot : la piste, le fût, l'accord, « SONG »
    ETIRE,                      // DOUBLE : une page de plus. valeur : les mesures ; notes, nb : celles du motif avant qu'on le double
    COPIE,                      // COPY : un accord de plus. mot : lequel
    OUPS,                       // OOPS. mot : ce qui a manqué (« NO WI-FI »)
    OEUF,                       // NEW SONG. mot : son nom
    CASQUE,                     // LISTEN : le casque séparé, un son qu'on écoute. mot : son nom
    LOUPE,                      // MISSING : un sample introuvable. mot : son nom ; quoi : autre chose à dire que MISSING (soixante points)
    ENREGISTRE,                 // REC : apprendre les accords. valeur : les mesures prises
    ATTEND,                     // LOADING. mot : ce qui se charge
    CHUT,                       // MUTE. mot : ce qu'on vient de couper
    TAPE,                       // TAP : le tempo tapé. valeur : le tempo
    BOCAL,                      // KEPT, SAVED… quoi : lequel ; mot : le nom
    INTRO, VERSE, BREAK, DROP, OUTRO,      // le carton d'une scène qui part. mot : son nom ; CHORUS prend DROP, BRIDGE prend BREAK
    BOUTEILLE,                  // EXPORT : l'envoi au Mac. valeur : ce qui est fait, de 0 à 100 ; mot : le nom du morceau
    YOYO,                       // UNDO, REDO. valeur : -1 défait, 1 refait ; mot : quoi (« SCENE »)
    NB_MOMENTS
};

typedef struct { uint8_t pas, note, longueur; } motif_t;                 // une note du motif qu'on étire : son pas (0 à 15), sa hauteur, sa longueur en pas
typedef struct
{
    const char *mot, *quoi;     // en UTF-8, tels qu'ils sont dans le projet
    int16_t valeur;
    const motif_t *notes; uint8_t nb;
} moment_t;

// Trois ne passent pas : la page Tonalité, la page du casque et un sample introuvable montrent CARILLON, CASQUE et LOUPE tant qu'on y
// est. REPOS, à la place du temps, en donne l'image arrêtée de la maquette ; un temps qui avance les fait vivre, en boucle.
#define REPOS INT32_MIN

void moment(const vue_t *V, int quel, int32_t temps, const moment_t *M);
int moment_image(int quel, int32_t temps);       // l'image de cet instant : inutile de redessiner tant qu'elle ne change pas
int32_t moment_dure(int quel);                   // en 1/256 de pas, comme dans la maquette ; 0 : tant que ça dure (BOUTEILLE)

// Pour l’essai seulement : l’image i d’un film (films.h), ses mots compris.
void moment_du_film(const vue_t *V, const void *film, int quel, int i, const moment_t *M);
#endif
