/* TakoTakt Atelier : le banc du moteur embarqué. Il répond à « ce téléphone tient-il un morceau de l'Atelier ? » en jouant
 * quatre morceaux par la vraie sortie son, une minute chacun, les voix calculées à huit puis à quatre fois la fréquence de la
 * carte, et en chronométrant chaque bloc.
 *
 * Il fait tourner ses moteurs lui-même : aucun autre ne doit tourner (atelier_embarque.h, un seul à la fois).
 *
 * Ce qu'il a trouvé est un texte en anglais, à montrer tel quel dans une police à chasse fixe (42 signes de large au plus, le verdict en tête), et
 * le même dans un fichier, récrit après chaque mesure. */
#ifndef ATELIER_BANC_H
#define ATELIER_BANC_H

#include <stddef.h>
#include <stdint.h>

#include "atelier_embarque.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct atelier_banc atelier_banc;

typedef struct atelier_banc_options {
    uint32_t taille;            /* sizeof(atelier_banc_options) : atelier_banc_neuves la pose */
    uint32_t drapeaux;          /* ATELIER_SANS_CARTE, ATELIER_A_ZERO */
    float secondes;             /* de chaque morceau ; 0 : une minute */
    const char *appareil;       /* en tête du texte : « iPhone15,2, iOS 19.1 » ; peut être nul */
    const char *fichier;        /* où l'écrire, un chemin entier ; nul : nulle part */
    int (*chaleur)(void);       /* celle du téléphone : 0 normale, 1 tiède, 2 chaude, 3 critique ; nul : on ne la dit pas.
                                 * Appelée du fil du banc. */
} atelier_banc_options;

static inline atelier_banc_options atelier_banc_neuves(void) {
    atelier_banc_options o = {(uint32_t)sizeof(atelier_banc_options), 0, 0, NULL, NULL, NULL};
    return o;
}

/* Part, et revient aussitôt. Nul : un moteur tourne déjà ; « pourquoi » le dit, comme atelier_lancer. */
atelier_banc *atelier_banc_lancer(const atelier_banc_options *options, char *pourquoi, size_t place);

/* Où il en est, de tout fil : 1 tant qu'il mesure, 0 quand il a fini. « part » : de 0 à 1 ; « reste » : en secondes. L'un et
 * l'autre peuvent être nuls. */
int atelier_banc_regarder(const atelier_banc *banc, float *part, float *reste);

/* Les fils qu'il retient pour cet appareil (atelier_options.fils) ; 0 tant qu'il n'en sait rien. */
uint32_t atelier_banc_fils(const atelier_banc *banc);

/* Le texte, tel qu'il est maintenant ; à rendre à atelier_liberer. */
char *atelier_banc_texte(const atelier_banc *banc);

/* L'arrête s'il mesure encore, et le libère. */
void atelier_banc_arreter(atelier_banc *banc);

#ifdef __cplusplus
}
#endif

#endif
