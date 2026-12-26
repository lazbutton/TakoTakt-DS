// TakoTakt Lab, essais : la prise des planches de TAPE (fiche T21), cinq syllabes
// sur 2,6 s, et le son réglé comme Tape-Page le montre.

#ifndef TAPE_ESSAI_H
#define TAPE_ESSAI_H

#include <stdlib.h>

#include "banc.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "prise_essai.h"

static inline void tape_essai_prise(void)
{
    const uint32_t freq = prise_freq(), nb = (uint32_t)((uint64_t)freq * 26 / 10);
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    static const struct { int note, de, a; int force; } SYLLABES[5] =
    {
        { 55, 10, 48, 19000 }, { 59, 55, 90, 12000 }, { 52, 98, 150, 24000 }, { 57, 160, 196, 9000 }, { 50, 205, 250, 17000 },
    };
    faux_graine(7);
    for (int k = 0; k < 5; k++)
        faux_voix(x, nb, &(faux_voix_t){ .note = SYLLABES[k].note, .debut = freq * (uint32_t)SYLLABES[k].de / 100,
                                         .fin = freq * (uint32_t)SYLLABES[k].a / 100, .attaque = 0.03, .relache = 0.08,
                                         .vibrato = 20, .force = SYLLABES[k].force });
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 40 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .debut = freq / 10, .fin = (uint32_t)((uint64_t)freq * 252 / 100), .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    son_nommer("Take 9");
    free(x);
    free(pcm);
    son_regler(R_TYPE, TYPE_TAPE);
    son_regler(R_REC_START, 10);
    son_regler(R_REC_END, 252);
    son_regler(R_REC_LOOP, REC_LOOP_ON);
    son_regler(R_TAPE_SPIN, 6);
    banc_attendre(2);
}

// La vitesse lue, à quelques centièmes près.
static inline bool tape_essai_pres(int v, int voulu, int marge)
{
    return v >= voulu - marge && v <= voulu + marge;
}

#endif
