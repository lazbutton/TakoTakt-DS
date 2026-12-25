// TakoTakt Lab, essais : la prise d'un CLOUD (fiche T19), cinq syllabes sur 3,9 s
// comme « Take 4 » des planches Cloud-Page et Cloud-Touch.

#ifndef CLOUD_ESSAI_H
#define CLOUD_ESSAI_H

#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "prise_essai.h"

static inline void cloud_essai_prise(void)
{
    const uint32_t freq = prise_freq(), nb = (uint32_t)((uint64_t)freq * 39 / 10);
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    static const struct { int note, de, a; int force; } SYLLABES[6] =
    {
        { 55, 5, 62, 20000 }, { 59, 70, 128, 11000 }, { 52, 140, 215, 24000 }, { 57, 225, 272, 13000 }, { 50, 282, 330, 17000 },
        { 55, 335, 385, 22000 },
    };
    faux_graine(19);
    for (int k = 0; k < 6; k++)
        faux_voix(x, nb, &(faux_voix_t){ .note = SYLLABES[k].note, .debut = freq * (uint32_t)SYLLABES[k].de / 100,
                                         .fin = freq * (uint32_t)SYLLABES[k].a / 100, .attaque = 0.04, .relache = 0.12,
                                         .vibrato = 30, .force = SYLLABES[k].force });
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 50 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .debut = 0, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    son_nommer("Take 4");
    free(x);
    free(pcm);
    VERIFIER(type_changer(TYPE_CLOUD), "CLOUD pas offert");
    banc_attendre(2);
}

// La piste du Lab dans le synthé : ce que le nuage a reçu.
static inline const piste_synthe_t *cloud_piste(void)
{
    return &S.pistes[PISTE_LABO];
}

#endif
