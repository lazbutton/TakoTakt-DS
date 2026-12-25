// TakoTakt Lab, essais : la prise des planches de TALK (fiche T18) : cinq syllabes sur
// 2,6 s, chacune sur une voyelle qui se reconnaît à son formant, une consonne devant ; la
// voix monte et descend comme quand on parle.

#ifndef TALK_ESSAI_H
#define TALK_ESSAI_H

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "modele/parole.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "prise_essai.h"

#define TALK_SYLLABES 5
#define TALK_SECONDES 2.6
static const double TALK_DEBUTS[TALK_SYLLABES + 1] = { 0.08, 0.26, 0.42, 0.6, 0.78, 0.97 };    // de la prise
static const double TALK_FORMANTS[TALK_SYLLABES] = { 500, 900, 1450, 2100, 2900 };

typedef struct
{
    double note;                    // le milieu de la voix
    double ton;                     // de combien elle s'en écarte, en demi-tons
    double consonne;                // leur force, contre celle de la voyelle
    double souffle;                 // du bruit sous toute la prise
} talk_voix_t;

static inline double talk_hz(double note) { return 440.0 * pow(2, (note - 69) / 12) * prise_freq() / (prise_freq() > 20000 ? 32768.0 : 16384.0); }
// L'intonation à la place u de la prise (0 à 1), en demi-tons.
static inline double talk_ton(const talk_voix_t *v, double u) { return v->ton * (0.67 * sin(u * 9 + 0.4) + 0.33 * sin(u * 23 + 1)); }

static inline int16_t *talk_essai_pcm(const talk_voix_t *v, uint32_t *nb)
{
    const uint32_t f = prise_freq(), n = *nb = (uint32_t)(TALK_SECONDES * f);
    int16_t *pcm = malloc(n * sizeof(int16_t));
    double phase = 0;
    faux_graine(18);
    for (uint32_t i = 0; i < n; i++)
    {
        const double u = (double)i / n, t = (double)i / f, hz = talk_hz(v->note + talk_ton(v, u));
        double x = v->souffle * faux_bruit();
        phase += hz / f;
        for (int k = 0; k < TALK_SYLLABES; k++)
        {
            // La consonne dure 45 ms ; la voyelle entre ensuite en 15 ms, puis retombe.
            const double de = TALK_DEBUTS[k] * TALK_SECONDES, a = TALK_DEBUTS[k + 1] * TALK_SECONDES, la = t - de;
            if (la < 0 || t >= a)
                continue;
            if (la < 0.045)
                x += 14000 * v->consonne * sin(M_PI * la / 0.045) * faux_bruit() * 0.4;
            const double env = la < 0.03 ? 0 : fmin(1, (la - 0.03) / 0.015) * exp(-(la - 0.045) / 0.25) * fmin(1, (a - t) / 0.02);
            if (env <= 0)
                continue;
            double y = 0;
            for (int h = 1; h * hz < 0.45 * f && h * hz < 5000; h++)
            {
                const double d = (h * hz - TALK_FORMANTS[k]) / 220;
                y += (exp(-d * d) + 0.04) * sin(2 * M_PI * h * phase + 1.3 * h * h);
            }
            x += 9000 * env * y;
        }
        pcm[i] = (int16_t)fmax(-32000, fmin(32000, x));
    }
    return pcm;
}

// Gardée, et le son devient un TALK (« Take 7 »).
static inline void talk_essai_prise(const talk_voix_t *v)
{
    uint32_t nb;
    int16_t *pcm = talk_essai_pcm(v, &nb);
    prise_t p = { .pcm = pcm, .nb = nb, .debut = 0, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "la prise n'est pas gardée");
    free(pcm);
    son_nommer("Take 7");
    type_changer(TYPE_TALK);
}

// Le stylet posé là, et tenu tant d'images.
static inline void talk_tenir(int x, int y, int images)
{
    for (int i = 0; i < images; i++)
        banc_poser(x, y);
}

#endif
