// TakoTakt Lab : le rendu d'un son en sample (fiche L22).
//
// Le socle pose ce fichier avec ce que les pages d'EXPORT appellent (L21), et
// un faux rendu : un sinus par zone, une seconde par zone. L22 remplace
// rendu_sample.c par le vrai (la pile entière, le mouvement, les effets, la
// boucle refermée) sans changer ces signatures ; ce qu'il lui faut en plus
// s'ajoute à la fin.
//
// Le rendu avance par tranches, une par image, pour que l'écran suive et que
// CANCEL réponde ; le Lab se tait pendant ce temps (labo_muet).

#ifndef RENDU_SAMPLE_H
#define RENDU_SAMPLE_H

#include "labo.h"

enum { RENDU_REPOS, RENDU_EN_COURS, RENDU_FINI, RENDU_ANNULE };

typedef struct
{
    uint8_t etat;           // RENDU_…
    uint8_t zone, nb_zones; // la zone qui se rend (de 0), sur combien
    uint8_t note;           // la note rendue pour cette zone (« G2 »)
    uint16_t pour_mille;    // l'avancée du tout
    uint16_t reste_s;       // le temps qui reste, en secondes (arrondi par excès)
    uint32_t octets;        // le poids du sample, une fois fini
} rendu_t;

// La note rendue pour une zone, et la dernière qu'elle joue, d'après LOW, HIGH
// et ZONES du son : le milieu de chaque part de l'étendue.
int rendu_note_zone(const son_t *s, int zone);
int rendu_derniere_zone(const son_t *s, int zone);

// Commence à rendre ce son. Faux : trop lourd (son_poids au-delà de
// SAMPLES_MAX), ou un rendu est déjà en cours.
#define SAMPLES_MAX 1024000     // le plafond d'un projet (SAMPLES_OCTETS_MAX de sample.h, que L31 comptera)
bool rendu_commencer(const son_t *s);
// Une tranche, à appeler à chaque image tant que l'état est RENDU_EN_COURS.
void rendu_avancer(void);
void rendu_annuler(void);       // tout est rendu à l'état de repos, le Lab rejoue
void rendu_oublier(void);       // le sample rendu ne sert plus : sa mémoire est rendue
const rendu_t *rendu(void);

// Le sample rendu, à lire par le lecteur du cœur ; NULL tant que rien n'est
// fini. (Là seulement où le cœur a sample.h : fiche L01.)
#if defined(__has_include)
#if __has_include("coeur/sample.h")
#include "coeur/sample.h"
const sample_t *rendu_sample(void);
#endif
#endif

#endif
