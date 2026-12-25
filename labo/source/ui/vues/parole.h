// TakoTakt Lab : la phrase d'un TALK, dessinée (fiche T18) : ses syllabes, l'intonation
// qu'elle avait, la note qu'on leur donne. La vue « parole » et la page synth_talk la
// montrent, l'une plus haute que l'autre.

#ifndef VUES_PAROLE_H
#define VUES_PAROLE_H

#include "modele/parole.h"
#include "ui/pages.h"

#define PAROLE_L GRAPHE_L               // colonnes
#define PAROLE_TRAITS (PAROLE_L / 2)
#define PAROLE_RIEN 255

typedef struct
{
    int nb;                             // les syllabes
    uint8_t coupe[PAROLE_MAX];          // la colonne où chacune commence (de gauche à droite)
    uint8_t numero[PAROLE_MAX];         // et son numéro, dans l'ordre où on les dit
    int choisie;                        // le numéro de celle qu'on entend, de 1 ; 0 : aucune
    uint8_t traits[PAROLE_TRAITS];      // l'onde, de 0 à 255
    uint8_t teinte[PAROLE_TRAITS];      // hors de la phrase, dedans, à côté de la choisie, elle
    // Par colonne, de 0 (en bas) à 100 : l'intonation d'origine, la note donnée ; PAROLE_RIEN.
    uint8_t origine[PAROLE_L], donnee[PAROLE_L];
    uint32_t signature;                 // de tout ce qui précède
} parole_dessin_t;

// Ce qu'il y a à montrer du son en cours. « jouees » : ce que les touches ont chanté, à la
// place de ce que FLATTEN donne, et la syllabe qu'on entend. Dans une tache.
void parole_relever(parole_dessin_t *d, bool jouees);

// Où la dessiner, en lignes depuis le haut du dessin : les coupes (de coupe_y à haut),
// l'axe de l'onde et sa demi-hauteur, l'intonation.
typedef struct
{
    int16_t x, y;                       // son coin sur l'écran
    int16_t coupe_y, haut, axe, demi, ton_y, ton_h;
} parole_place_t;
// Les colonnes x0 à x1 − 1.
void parole_tracer(const parole_dessin_t *d, const parole_place_t *p, int x0, int x1);
// Les numéros, à droite de leur coupe, tant qu'ils tiennent avant la suivante.
void parole_numeros(const parole_dessin_t *d, int x, int y, int ecart);

// « 5 SYLLABLES », « 2.6 S · 16 K » (vide sans prise).
void parole_compte(char *texte, int taille, int nb);
void parole_duree(char texte[20]);

#endif
