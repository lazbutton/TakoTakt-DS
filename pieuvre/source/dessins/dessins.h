// Les dessins de la pieuvre, en C. La marche à suivre pour en porter un : LISEZMOI.md, à côté ; le modèle : iris.c.
#ifndef DESSINS_H
#define DESSINS_H
#include "../trait/lettres.h"

// Le temps du morceau, et tout âge : en 1/256 de pas (seize pas par mesure).
#define PAS(p) ECHELLE(p, 256)

// Ce qui joue vraiment, relevé une fois par image dans le séquenceur (dans la maquette : `musique.js`, un morceau de démonstration).
// À l'arrêt, rien n'a d'âge : `JAMAIS`, et `position` reste où elle est.
#define JAMAIS PAS(99)
typedef struct { int32_t age; uint8_t note, force, longueur; bool tenue; } note_jouee_t;    // force : 0 à 127 ; longueur : en pas
typedef struct { int32_t age, dans; uint8_t force, prochaine; } coup_t;                      // le dernier coup d'un fût, et le suivant
typedef struct
{
    uint32_t position;          // où en est le morceau
    uint32_t horloge;           // un temps qui avance toujours, même à l'arrêt (une recherche, un moment qui passe)
    note_jouee_t note[4];       // la dernière note des quatre pistes d'instruments
    coup_t coup[3];             // le dernier coup des trois fûts
    uint8_t niveau[5];          // le niveau de chaque piste, de 0 à 255
} musique_t;

// Ce qu'un dessin montre.
typedef struct
{
    int16_t v[4];               // ses quatre valeurs, dans les unités de sa FICHE : ce qui donne sa forme au dessin
    const char *dits[4];        // les mêmes, telles que l'écran du bas les écrit (« 3.2K ») ; 0 : le nombre de `v`
    int8_t actif;               // celle qu'on règle (0 à 3) ; -1 : aucune, tout est au repos
    int8_t piste;               // la piste qui le fait vivre (0 à 3 ; 4 : la batterie) ; -1 : aucune
    uint8_t cachette;           // la pieuvre s'y montre, de 0 à 255 ; un dessin que le jeu ne cache jamais l'ignore
    const char *nom;            // le texte qu'il écrit, s'il en a un ; 0 : aucun
    const void *plus;           // ce qui n'est qu'à lui : sa structure est dans son .h
} etat_t;

// La signature, la même pour tous. Il dessine dans `V` (128 × 64 points, déjà vidée), sans rien garder d'une image à l'autre que ce
// qui ne change pas. Même état, même musique : même image.
typedef void dessin_t(const vue_t *V, const etat_t *E, const musique_t *M);

dessin_t dessin_accueil;        // l'allumage ; ne lit rien
dessin_t dessin_iris;           // Son : Filtre. v : CUTOFF, RESO, DRIVE, NOISE, de 0 à 100
dessin_t dessin_bouteille;      // l'envoi au Mac. v[0] : ce qui est fait, de 0 à 100 ; nom : le morceau. Vit d'horloge
dessin_t dessin_yoyo;           // UNDO, REDO, un moment. v[0] : -1 ou 1 ; nom : quoi. Vit d'horloge, depuis son début

// Une valeur telle qu'on la lit : ce que l'écran du bas en dit, sinon son nombre, écrit dans `t`
static inline const char *dit(const etat_t *E, int i, char t[8]) { return E->dits[i] ? E->dits[i] : nombre(t, E->v[i], false); }

// Le gris d'un libellé et celui d'une valeur, pour la molette i (`grisMot`, `grisNombre` de lettres.js)
static inline int gris_mot(int actif, int i) { return actif < 0 ? GRIS(7) : actif == i ? GRIS(15) : GRIS(3); }
static inline int gris_nombre(int actif, int i) { return actif < 0 || actif == i ? GRIS(15) : GRIS(6); }

#endif
