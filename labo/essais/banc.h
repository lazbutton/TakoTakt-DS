// TakoTakt Lab, essais : le banc, ce dont se sert tout essai sur la fausse DS
// (celle de TakoTakt DS : ../../essais/faux_ds.c).
//
// À chaque image (banc_image), trois invariants, comme dans l'essai
// d'interface de TakoTakt DS :
//  - chaque écran dessiné par morceaux (les zones qui changent) est identique
//    au pixel près à un dessin complet ;
//  - la mémoire vidéo a reçu tout ce qui a été dessiné ;
//  - aucune cible sous 24 × 22 pixels, aucune hors de l'écran, et deux cibles
//    ne se recouvrent pas (sauf les carrés d'un graphe, et une surface sous
//    ce qu'elle porte).
// En cas d'écart, les écrans vont dans captures/ECHEC-….png.

#ifndef BANC_H
#define BANC_H

#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/son.h"
#include "moteur/moteur.h"
#include "ui/pages.h"

// Une vérification : comptée, et dite si elle échoue.
extern int banc_essais, banc_echecs;
extern char banc_contexte[96];
#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        banc_essais++;                                          \
        if (!(cond)) {                                          \
            banc_echecs++;                                      \
            printf("  ÉCHEC %s:%d [%s] : ", __FILE__, __LINE__, banc_contexte); \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

void banc_titre(const char *t);     // ce qu'on essaie : écrit, et rappelé dans les échecs
// Le bilan d'un programme : « N vérifications, 0 échec » ; rend ce que main doit rendre.
int banc_bilan(const char *programme);

// Tout repart comme à l'allumage : le moteur, « Pad chaud » chargé,
// l'interface sur SOUND › LIBRARY.
void banc_demarrer(void);
// Une image : 1/60 s de son, les touches et le stylet, les deux écrans, les invariants.
void banc_image(uint32_t touches, bool stylet, int x, int y);
void banc_attendre(int images);
void banc_touche(uint32_t k);               // appuyée une image, puis lâchée
void banc_tenir(uint32_t k, int images);    // tenue tant d'images (elle le reste : banc_attendre la lâche)
void banc_stylet(int x, int y);             // un toucher : posé deux images, levé
void banc_glisser(int x0, int y0, int x1, int y1);  // posé, glissé en huit images, levé
void banc_poser(int x, int y);              // le stylet posé, et qui le reste jusqu'à banc_lever
void banc_lever(void);
// Une cible par son genre et son id (CIBLE_…, kit.h) : la toucher en son
// centre ; faux, et un échec, si elle n'est pas à l'écran.
bool banc_toucher(int genre, int id);
bool banc_presente(int genre, int id);
bool banc_ouvrir(const char *page);         // page_ouvrir, puis deux images
// Une prise de tant de centièmes de seconde gardée comme source (« Take 1 »),
// d'ici que le faux micro et la page Record s'en chargent.
void banc_prise(int centiemes);
// Les deux écrans dans captures/<planche>.png, à l'échelle 2.
void banc_capture(const char *planche);
int banc_images(void);
extern int banc_au_stylet;                  // les images où le stylet était posé

// Les essais de pages (pages/<page>.c) s'inscrivent ; l'essai d'interface les
// passe tous, dans l'ordre de leur nom.
void banc_inscrire(const char *nom, void (*essai)(void));
#define ESSAI_PAGE(nom, essai) \
    static void __attribute__((constructor)) inscrire_essai(void) { banc_inscrire(nom, essai); }
void banc_essais_des_pages(void);

#endif
