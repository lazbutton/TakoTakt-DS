// TakoTakt Lab : un CLOUD à l'écran (fiche T19). La vue « cloud » de l'écran du
// haut (Cloud-Page, Cloud-Touch), et ce qu'elle partage avec les deux pages :
// la fenêtre et la place du nuage, l'onde de ce qu'il lit, ses grains dessinés.
//
// Les grains sont dessinés, pas lus dans le moteur : ils disent leur nombre,
// leur taille et leur dispersion, et suivent la tête du nuage qui sonne.

#ifndef VUES_CLOUD_H
#define VUES_CLOUD_H

#include "ui/pages.h"

#define CLOUD_TRAITS 120            // un trait tous les deux pixels, sur 240

// Ce que le nuage lit et où : les bords de la fenêtre et la place, de 0 à 127
// sur la prise. Celui du son en cours, ou l'endroit que TOUCH tient.
typedef struct
{
    int de, a, place;
    int taille, ecart;              // la taille d'un grain et sa dispersion (0 à 127)
    int par_seconde;                // les grains qui naissent en une seconde
} cloud_forme_t;
cloud_forme_t cloud_forme(void);

// La tête du nuage qui sonne, de 0 à 65 535 dans la fenêtre ; −1 : rien à suivre.
int cloud_centre(void);

// Une place sur la prise (0 à 127) et la place réglée (R_CLOUD_POSITION), qui se
// compte dans la part que WIN FROM et WIN TO laissent.
int cloud_place_absolue(int reglee);
int cloud_place_reglee(int absolue);

// L'onde : la crête (0 à 255) de chaque trait de ce que lit le nuage (la prise de
// START à END, telle qu'elle est cuite). Mesurée par cloud_mesurer (dans une
// tache), qui ne la recalcule que quand la prise change.
void cloud_mesurer(void);
const uint8_t *cloud_traits(void);
uint32_t cloud_serie(void);         // change avec l'onde (pour les signatures)

// Le nuage dans un rectangle de « l » × « h » : l'onde de « onde_y » sur
// « onde_h » (claire dans la fenêtre), la fenêtre en tirets et la place d'un
// trait sur toute la hauteur, « n » grains. « centre » : où ils se serrent, de 0
// à 65 535 dans la fenêtre (la tête ; −1 : la place). Seules les colonnes de x0
// à x1 sont dessinées.
void cloud_dessin(int x, int y, int l, int h, int onde_y, int onde_h, const cloud_forme_t *f, int n, int centre,
                  int x0, int x1);
// La colonne d'une valeur de 0 à 127, sur « l » pixels à partir de x.
int cloud_colonne(int x, int l, int v);

#endif
