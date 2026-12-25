// TakoTakt Lab, essais : un kit de quelques coups, gardé comme la source (les
// pages BEAT et PADS, fiche T13).

#ifndef COUPS_ESSAI_H
#define COUPS_ESSAI_H

#include <stdlib.h>

#include "banc.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "prise_essai.h"

// « coups » frappes (grosse caisse, caisse claire, charley), à un cinquième de
// seconde l'une de l'autre, coupées à leurs attaques : un KIT sur C1 et la suite.
static inline void essai_kit(int coups)
{
    const uint32_t pas = prise_freq() / 5, nb = pas * (uint32_t)(coups + 1);
    double *x = calloc(nb, sizeof(double));
    static int16_t *pcm;
    free(pcm);
    pcm = malloc(nb * sizeof(int16_t));
    faux_graine(3);
    for (int k = 0; k < coups; k++)
        faux_frappe(x, nb, pas / 10 + pas * (uint32_t)k, 16000, 30, k % 3 == 0 ? 62 : k % 3 == 1 ? 190 : 0);
    const faux_fond_t fond = { .souffle = 60 };
    faux_convertir(x, nb, &fond, pcm);
    free(x);
    const prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "la prise de %d coups ne se garde pas", coups);
    son_regler(R_REC_ROOT, 36);
    son_regler(R_SLICE_MODE, SLICE_HITS);
    if (coups > 8)
        son_regler(R_SLICE_COUNT, 16);      // au départ : huit au plus
    banc_attendre(2);
    VERIFIER(type_de(son()) == TYPE_KIT && prise_cuite() && prise_cuite()->nb_zones == coups, "un kit de %d coups : %d zones",
             coups, prise_cuite() ? prise_cuite()->nb_zones : 0);
}

#endif
