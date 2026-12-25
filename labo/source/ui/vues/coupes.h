// TakoTakt Lab : ce que les pages disent à la vue « coupes » (fiche T10).
//
// Une prise en 120 traits, et ce qui la coupe : les coups d'un KIT numérotés,
// les mesures et les temps d'une LOOP. La vue ne sait rien du micro ni du son :
// la page qui la nomme la remplit dans sa tache (vue_coupes_neuve, puis les
// champs et vue_coupes_trait), et elle ne redessine que ce qui a changé.

#ifndef VUES_COUPES_H
#define VUES_COUPES_H

#include "ui/pages.h"

#define COUPES_BARRES 120       // un trait tous les deux pixels
#define COUPES_MAX 64           // au-delà, les suivantes ne se dessinent pas

// Un trait de haut en bas : en tirets blancs (une coupe, une mesure), en gris
// (un temps).
enum { COUPE_TIRETS, COUPE_TEMPS };
// Ce qu'on lit à sa droite : rien, « 3 », « BAR 2 ».
enum { COUPE_SANS_MOT, COUPE_NUMERO, COUPE_MESURE };

typedef struct
{
    char titre[40], droite[20];
    uint8_t v[COUPES_BARRES];       // la crête de chaque trait, 0 à 255
    uint8_t gris[COUPES_BARRES];    // 1 : ce qu'on ne garde pas
    uint8_t axe, demi;              // la ligne du milieu, et la hauteur du plus fort (44 et 40 ; 51 et 35 sous des mots)
    int16_t tete;                   // la tête de lecture ou d'enregistrement, une colonne ; −1 : aucune
    int nb;
    struct
    {
        int16_t x;                  // de 0 à 239
        uint8_t style, mot, numero;
    } traits[COUPES_MAX];
} vue_coupes_t;

// Tout à vide, ce titre et cette précision, l'axe sous la place des mots ; rend
// de quoi écrire le reste.
vue_coupes_t *vue_coupes_neuve(const char *titre, const char *droite);
void vue_coupes_trait(int x, int style, int mot, int numero);
// Une boucle : « mesures » mesures de quatre temps sur toute la largeur.
void vue_coupes_mesures(int mesures);
// Des coupes à « places[i] » trames sur « nb », numérotées (sauf là où deux
// numéros se toucheraient) ou non : place par place, i de 0 à n − 1.
void vue_coupes_place(uint32_t place, uint32_t nb, int numero);

#endif
