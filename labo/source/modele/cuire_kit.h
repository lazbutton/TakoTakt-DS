// TakoTakt Lab : les coups d'un KIT (fiche T12), pour sa page, sa vue, son jeu et
// les pages de PLAY.
//
// Une prise, coupée en coups (CUTS) : chacun est une zone du sample cuit, sur sa
// touche, avec son accord (la racine de la zone) et son niveau (cuit dans ses
// échantillons).
//
// LA TOUCHE DU PREMIER COUP est C1 (KIT_PREMIERE), sauf si c'est SLICES qui coupe :
// un son d'avant les types, dont les coups partent de ROOT, et des projets
// enregistrés le jouent là.
//
// LES COUPES. CUTS Hits : aux attaques ; Equal : COUNT parts égales ; Hand : celles
// que la main a posées (coupes_t, prise_cuite.h). Déplacer le bord d'un coup, c'est
// déplacer une coupe : CUTS passe à Hand. Le début du premier et la fin du dernier
// sont START et END de REC. En parts égales, les bords du dedans ne se tirent pas.
// Quand SLICES coupe (un son d'avant), Hits veut dire : comme elle coupe.
//
// CE QUE DIT LE SON. HIT, TUNE, LEVEL, CHOKE et CUTS sont des réglages comme les
// autres ; ceux des coups qu'on ne règle pas dorment dans detail_types_t, et HIT les
// échange. START et END, eux, se lisent des coupes : la page les y accorde tant
// qu'elle est ouverte, et les rend à leur départ en se fermant ; le son n'en garde
// rien.

#ifndef CUIRE_KIT_H
#define CUIRE_KIT_H

#include "modele/son.h"

#define KIT_PREMIERE 36             // C1
enum { KIT_HITS, KIT_EQUAL, KIT_HAND };                 // R_KIT_CUTS

// Les coups du son en cours, tels qu'ils sont cuits : combien (0 : ce n'est pas un
// KIT, ou sa prise n'est pas ici) ; leurs bords, en trames de la prise gardée
// (bords[k] à bords[k + 1]) ; la touche de chacun ; celui que HIT tient.
int kit_nb(void);
const uint32_t *kit_bords(void);
int kit_note(int k);
int kit_choisi(void);
// Le bord k (0 : le début du premier, n : la fin du dernier) se tire à la main.
bool kit_bord_libre(int k);
// Une place de la prise, en centièmes de seconde, comme START et END la disent ; ceux
// du coup k (sa fin après son début, dans les bornes des cases).
void kit_centiemes(int k, int *debut, int *fin);
// Change à chaque cuisson : ce qu'on a mesuré des coups est à refaire.
uint32_t kit_serie(void);

// Le groupe d'étouffement du coup k de ce son : 0, aucun ; 1, A ; 2, B.
int kit_groupe(const son_t *s, int k);

#endif
