// L'image du Pupitre : 128 × 64 points, seize gris, un octet par point (0 à 15). Les films gravés, les lettres, les suites.
#ifndef ECRAN_H
#define ECRAN_H
#include <stdbool.h>
#include <stdint.h>
#include "films.h"
#ifdef __cplusplus
extern "C" {
#endif

#define ECRAN_L 128
#define ECRAN_H_ 64
#define ECRAN_POINTS (ECRAN_L * ECRAN_H_)

// À ENLEVER POUR LA VRAIE VERSION : la fenêtre du prototype mange les bords. Les pages de la carte se tiennent à tant de points de
// chaque bord ; l'image de l'app, elle, arrive avec sa propre marge. À 0 : comme avant. Après l'avoir changée : node outils/graver.mjs.
#define MARGE 4

// Un décodeur de suites (outils/suites.mjs) qu'on nourrit octet par octet : il n'écrit jamais plus de `reste` points.
typedef struct { uint8_t *ou; int reste; uint8_t attend; } suites_t;
void suites_debut(suites_t *s, uint8_t *ou, int points);
bool suites_octet(suites_t *s, uint8_t o);          // faux : cette suite dépasse, l'image est abîmée
static inline bool suites_fini(const suites_t *s) { return s->reste == 0 && !s->attend; }

// Un film : son image en cours est dans `toile`.
typedef struct { int film, i; uint32_t ms; } lecteur_t;
void film_lancer(lecteur_t *l, int film, uint32_t ms, uint8_t *toile);
bool film_avancer(lecteur_t *l, uint32_t ms, uint8_t *toile);   // vrai : l'image a changé
bool film_fini(const lecteur_t *l, uint32_t ms);                // un film qui s'arrête, arrivé au bout

// Écrire, sans jamais assombrir ce qui est dessous. Les textes : en capitales ASCII ; un signe inconnu devient « ? ».
int texte_large(int police, const char *s);
int texte(uint8_t *toile, int police, int x, int y, const char *s, int gris);        // (x, y) : le coin d'en haut à gauche ; rend sa largeur
int texte_centre(uint8_t *toile, int police, int x, int y, const char *s, int gris);
int texte_droite(uint8_t *toile, int police, int x, int y, const char *s, int gris);  // x : son dernier point
void rond(uint8_t *toile, int x, int y, int angle, bool plein, int gris);
void effacer(uint8_t *toile, int x, int y, int l, int h);

// Ce que consomme une image, de 0 (noire) à 1000 (toute blanche), d'après la lumière de chaque gris de la dalle.
int ecran_lumiere(const uint8_t *toile);
extern const uint8_t GRIS_DALLE[16];    // la table de la puce (commande B8) : des gris égaux pour l'œil

#ifdef __cplusplus
}
#endif
#endif
