// TakoTakt DS : l'heure longue tirée de TIMER1 (une milliseconde, à la
// fréquence du bus) et TIMER2 (les millisecondes, en cascade). Sans matériel :
// les essais du Mac s'en servent aussi.

#ifndef HORLOGE_CALCUL_H
#define HORLOGE_CALCUL_H

#include <stdbool.h>
#include <stdint.h>

typedef struct
{
    uint16_t dernier;       // la dernière valeur lue de TIMER2
    uint64_t ms;            // les millisecondes, sans tour
} horloge_etat_t;

// ms16 : TIMER2 ; t1 : TIMER1, qui repart de « recharge » chaque milliseconde.
// Rend l'heure en tops du bus. Lue au moins une fois par tour de TIMER2 (65 s).
static inline uint64_t horloge_etendre(horloge_etat_t *e, uint16_t ms16, uint16_t t1, uint16_t recharge)
{
    e->ms += (uint16_t)(ms16 - e->dernier);
    e->dernier = ms16;
    return e->ms * (65536u - recharge) + (uint16_t)(t1 - recharge);
}

// L'heure où une trame du son sera entendue. À chaque remplissage du flux, les
// trames nouvelles passent après celles qui attendent encore dans le tampon :
// la trame 0 « serait » jouée à ancre = t + (tampon − rempli − avant) trames.
// Une trame dure tops_trame tops du bus, exactement (1024 : maxmod cadence le
// flux sur l'horloge du bus, voir commun.h). La mesure tremble de la durée
// d'un appel ; l'ancre est lissée (≈ 256 remplissages), et comme le son et
// l'horloge viennent du même quartz, elle ne dérive pas.
typedef struct
{
    int64_t ancre;          // en tops du bus
    bool connue;
} flux_t;

static inline void flux_mesurer(flux_t *f, uint64_t t, uint64_t avant, uint32_t rempli, uint32_t tampon,
                                uint32_t tops_trame)
{
    if (rempli == 0 || rempli > tampon)
        return;
    int64_t m = (int64_t)t + (int64_t)(tampon - rempli) * tops_trame - (int64_t)(avant * tops_trame);
    if (!f->connue)
    {
        f->ancre = m;
        f->connue = true;
    }
    else
    {
        f->ancre += (m - f->ancre) / 256;
    }
}

static inline uint64_t flux_heure(const flux_t *f, uint64_t trame, uint32_t tops_trame)
{
    return (uint64_t)(f->ancre + (int64_t)(trame * tops_trame));
}

// L'inverse : la trame entendue à une heure (en tops). Faux sans ancre.
static inline bool flux_trame(const flux_t *f, uint64_t tops, uint32_t tops_trame, uint64_t *trame)
{
    int64_t d = (int64_t)tops - f->ancre;
    if (!f->connue || d < 0)
        return false;
    *trame = (uint64_t)d / tops_trame;
    return true;
}

#endif
