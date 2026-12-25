// TakoTakt DS : un sample en mémoire, ce que lit une voix à la place de ses
// oscillateurs (synthe_sample, sous #if SAMPLES).
//
// Une à seize zones, de la plus grave à la plus aiguë. Une note joue la
// première zone dont la dernière note ne lui est pas inférieure (au-delà de
// toutes : la dernière), transposée depuis sa racine. Ses échantillons : la
// tête, lue une fois, puis la boucle, d'un seul tenant, relue tant que la note
// vit ; sans boucle, le son finit au bout de la tête.
//
// La hauteur d'une zone est racine + centièmes / 100, ce qu'on entend quand on
// la lit telle quelle, à sa fréquence : un La3 chanté 12 centièmes trop bas a
// pour racine La3 et −12 centièmes. Le même sens que dans le fichier
// (fichier_son.h).
//
// Le lecteur ne filtre rien : jouée plus haut que sa racine, une zone replie
// ses aigus. Les zones sont là pour que cela reste petit.
//
// Une table d'ondes (« TABL » du fichier) est un sample dont la première zone
// commence par nb_cycles cycles de « cycle » trames chacun, à la suite : le
// lecteur en tient un et passe au voisin (synthe.h). Lue d'un trait, par qui
// ne sait pas faire mieux, c'est un sample comme un autre.

#ifndef SAMPLE_H
#define SAMPLE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#include "commun.h"

#define SAMPLE_ZONES_MAX 16
// Une table d'ondes : les trames d'un cycle, et combien de cycles.
#define SAMPLE_CYCLE_MIN 8
#define SAMPLE_CYCLE_MAX 4096
#define SAMPLE_CYCLES_MAX 256
#define SAMPLE_CENTIEMES_MAX 100
// Les deux fréquences : celle du son qui sort (le bus divisé par 1024) et sa
// moitié (par 2048). Une zone à sa racine s'y relit donc trame pour trame, ou
// en deux trames pour une.
#define SAMPLE_FREQ_PLEINE 32728
#define SAMPLE_FREQ_DEMI 16364
// Par zone, tête et boucle comprises : bien au-delà de ce que tient une DS,
// et de quoi compter une position sur 32 bits sans jamais déborder.
#define SAMPLE_TRAMES_MAX (1u << 28)
// Tous les samples d'un projet ensemble, dans TakoTakt DS. Compté sur la ROM
// (outils/mesurer.sh, le 25 décembre 2026, le sampler compris) : il reste
// 2 926 000 octets, 2 907 000 environ le Wi-Fi connecté et la session ouverte ;
// ce que les samples laissent, 860 000, va au Wi-Fi quand il travaille et à ce
// que la ROM deviendra. Un sample du Lab en pèse au plus la
// moitié (SAMPLES_MAX, labo/source/moteur/rendu_sample.h).
//
// Une machine forte (l'iPhone) en tient bien plus : quatre samples du Lab à
// tout ce que ses réglages permettent (huit zones de douze secondes, stéréo,
// à 32 kHz : SAMPLES_MAX_FORTE). Un projet fait là peut donc ne pas tenir sur
// une DS : elle dit ses samples trop lourds, et joue les patchs à leur place.
#define SAMPLES_OCTETS_DS 2048000
#define SAMPLES_OCTETS_FORTE 64000000
#if MACHINE_FORTE
#define SAMPLES_OCTETS_MAX SAMPLES_OCTETS_FORTE
#else
#define SAMPLES_OCTETS_MAX SAMPLES_OCTETS_DS
#endif

typedef struct
{
    const int16_t *ech;     // (tete + boucle) × canaux ; en stéréo, gauche et droite alternés
    uint32_t tete, boucle;  // en trames ; boucle 0 : le son finit
    uint8_t racine;         // note MIDI
    int8_t centiemes;       // −SAMPLE_CENTIEMES_MAX à +SAMPLE_CENTIEMES_MAX
    uint8_t derniere;       // la dernière note qu'elle joue
} sample_zone_t;

typedef struct
{
    uint16_t frequence;     // SAMPLE_FREQ_PLEINE ou SAMPLE_FREQ_DEMI
    uint8_t canaux;         // 1 (mono) ou 2 (stéréo)
    uint8_t nb_zones;       // 1 à SAMPLE_ZONES_MAX
    sample_zone_t zones[SAMPLE_ZONES_MAX];
    // Une table d'ondes : les trames d'un cycle (SAMPLE_CYCLE_MIN à
    // SAMPLE_CYCLE_MAX ; 0 : ce n'en est pas une) et leur nombre, au début de
    // la première zone.
    uint16_t cycle;
    uint16_t nb_cycles;
} sample_t;

// Le rang de la zone qui joue cette note.
static inline int sample_zone_de(const sample_t *s, int note)
{
    int z = 0;
    while (z < s->nb_zones - 1 && s->zones[z].derniere < note)
        z++;
    return z;
}

// Ce que le lecteur peut lire sans danger (l'ordre des zones n'en est pas :
// une zone mal rangée ne joue pas, c'est tout).
static inline bool sample_valide(const sample_t *s)
{
    if ((s->frequence != SAMPLE_FREQ_PLEINE && s->frequence != SAMPLE_FREQ_DEMI) || s->canaux < 1 || s->canaux > 2
        || s->nb_zones < 1 || s->nb_zones > SAMPLE_ZONES_MAX)
        return false;
    for (int i = 0; i < s->nb_zones; i++)
    {
        const sample_zone_t *z = &s->zones[i];
        if (!z->ech || z->tete > SAMPLE_TRAMES_MAX || z->boucle > SAMPLE_TRAMES_MAX
            || z->tete + z->boucle < 1 || z->tete + z->boucle > SAMPLE_TRAMES_MAX || z->racine > 127
            || z->centiemes < -SAMPLE_CENTIEMES_MAX || z->centiemes > SAMPLE_CENTIEMES_MAX)
            return false;
    }
    if (s->cycle
        && (s->cycle < SAMPLE_CYCLE_MIN || s->cycle > SAMPLE_CYCLE_MAX || s->nb_cycles < 1
            || s->nb_cycles > SAMPLE_CYCLES_MAX
            || (uint32_t)s->cycle * s->nb_cycles > s->zones[0].tete + s->zones[0].boucle))
        return false;
    return true;
}

// Le poids d'un sample : les octets de ses échantillons.
static inline uint32_t sample_octets(const sample_t *s)
{
    uint32_t trames = 0;
    for (int i = 0; i < s->nb_zones; i++)
        trames += s->zones[i].tete + s->zones[i].boucle;
    return trames * s->canaux * (uint32_t)sizeof(int16_t);
}

#endif
