// TakoTakt Lab : ce que partagent les pages de PUSH (fiche L17) : l'interrupteur
// ON/OFF en haut à droite du graphe, la zone du graphe autour de lui, les
// courbes et la cible d'un carré.

#ifndef PUSH_GRAPHE_H
#define PUSH_GRAPHE_H

#include "ui/pages.h"

// L'interrupteur du module (0 à 5), puis la zone du graphe : vrai s'il faut la
// redessiner (la signature, ou le module allumé, a changé). La page calcule
// alors ses courbes et les donne à push_dessiner.
bool push_graphe(int module, uint32_t signature);
// Le graphe, de PAGE_Y aux cases, sans passer sur la pastille de
// l'interrupteur : « dessin » est appelée plusieurs fois, découpée autrement ;
// elle ne calcule rien de lourd et ne change rien.
void push_dessiner(void (*dessin)(void));
// Le stylet sur l'interrupteur : allume ou éteint. Vrai si c'était lui.
bool push_basculer(const stylet_t *s, int module);
// Une courbe : y[0 à n], des lignes depuis le haut du graphe, à la colonne
// GRAPHE_X et aux suivantes. « plein » colonnes sur « pas » sont dessinées
// (1 sur 1 : un trait continu).
void push_courbe(const uint8_t *y, int n, couleur_t c, int plein, int pas);
// La cible d'un carré : 24 × 22 autour de lui, poussée hors de la pastille et
// au-dessus des cases.
void push_poignee_cible(int id, int x, int y);

#endif
