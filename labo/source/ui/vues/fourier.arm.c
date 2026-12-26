// TakoTakt Lab : la transformée de Fourier de la vue « spectre » (fourier.h).
//
// 512 points complexes (les pairs, puis les impairs, des 1 024 réels), base 2,
// sur place, sur 32 bits ; les cosinus sur 16 bits sont ceux de la table du
// synthé (T_SINUS, 1 024 points, en mémoire rapide). Chaque étage divise par
// deux : rien ne déborde, et SMULWB (32 × 16 bits, les 32 du haut) le fait
// sans une instruction de plus.
//
// Estimé (le code de la ROM dans un modèle de son processeur, caches vides) :
// 95 000 cycles, un douzième d'une image.

#include "coeur/synthe_interne.h"
#include "ui/vues/fourier.h"
#include "ui/vues/mesure.h"

#define N (FOURIER_POINTS / 2)      // points complexes
#define ETAGES 9

static inline int32_t mulw(int32_t a, int32_t b)
{
#if defined(__arm__) && !defined(__thumb__)
    int32_t r;
    __asm__("smulwb %0, %1, %2" : "=r"(r) : "r"(a), "r"(b));
    return r;
#else
    return (int32_t)(((int64_t)a * (int16_t)b) >> 16);
#endif
}

static inline int32_t cosinus(unsigned i) { return T_SINUS[(i + 256) & 1023]; }
static inline int32_t sinus(unsigned i) { return T_SINUS[i & 1023]; }

static uint16_t FENETRE[N + 1];     // sa première moitié, sur 65 536 ; l'autre est la même à l'envers

void fourier_preparer(void)
{
    // 0,35875 − 0,48829 cos + 0,14128 cos 2 − 0,01168 cos 3
    for (unsigned n = 0; n <= N; n++)
    {
        int32_t f = (11756 * 32768 - 16000 * cosinus(n) + 4629 * cosinus(2 * n) - 383 * cosinus(3 * n)) >> 14;
        FENETRE[n] = (uint16_t)(f < 0 ? 0 : (f > 65535 ? 65535 : f));
    }
}

void fourier_charger(int32_t t[FOURIER_POINTS], const int16_t *x, uint32_t debut, uint32_t masque)
{
    unsigned r = 0;                 // i, ses bits à l'envers
    for (unsigned i = 0; i < N; i++)
    {
        for (unsigned k = 0; k < 2; k++)
        {
            unsigned n = 2 * i + k;
            t[2 * r + k] = (x[(debut + n) & masque] * (FENETRE[n <= N ? n : 2 * N - n] >> 1)) >> 2;
        }
        unsigned b = N >> 1;
        while (r & b)
        {
            r ^= b;
            b >>= 1;
        }
        r |= b;
    }
}

void fourier(int32_t t[FOURIER_POINTS])
{
    // Le premier étage ne multiplie pas.
    for (int32_t *p = t; p < t + FOURIER_POINTS; p += 4)
    {
        int32_t ar = p[0] >> 1, ai = p[1] >> 1, br = p[2] >> 1, bi = p[3] >> 1;
        p[0] = ar + br;
        p[1] = ai + bi;
        p[2] = ar - br;
        p[3] = ai - bi;
    }
    for (int e = 1; e < ETAGES; e++)
    {
        int demi = 1 << e;          // points entre les deux branches d'un papillon
        for (int k = 0; k < demi; k++)
        {
            int32_t c = cosinus((unsigned)k << (ETAGES - e)), s = sinus((unsigned)k << (ETAGES - e));
            for (int32_t *p = t + 2 * k; p < t + FOURIER_POINTS; p += 4 * demi)
            {
                int32_t *q = p + 2 * demi;
                int32_t br = q[0], bi = q[1];
                // b × e^(−iθ), déjà divisé par deux
                int32_t r = mulw(br, c) + mulw(bi, s), i = mulw(bi, c) - mulw(br, s);
                int32_t ar = p[0] >> 1, ai = p[1] >> 1;
                p[0] = ar + r;
                p[1] = ai + i;
                q[0] = ar - r;
                q[1] = ai - i;
            }
        }
    }
}

void fourier_niveaux(const int32_t t[FOURIER_POINTS], uint16_t *niveaux, int de, int a)
{
    for (int k = de; k <= a; k++)
    {
        // Les pairs et les impairs se séparent, puis se rejoignent :
        // X[k] = P + e^(−2iπk/1024) I.
        const int32_t *z = t + 2 * (k & (N - 1)), *y = t + 2 * ((N - k) & (N - 1));
        int32_t pr = (z[0] >> 1) + (y[0] >> 1), pi = (z[1] >> 1) - (y[1] >> 1);
        int32_t ir = (z[1] >> 1) + (y[1] >> 1), ii = (y[0] >> 1) - (z[0] >> 1);
        int32_t c = cosinus((unsigned)k), s = sinus((unsigned)k);
        int32_t r = pr + 2 * (mulw(ir, c) + mulw(ii, s)), i = pi + 2 * (mulw(ii, c) - mulw(ir, s));
        niveaux[k] = (uint16_t)log2_q8((uint64_t)((int64_t)r * r) + (uint64_t)((int64_t)i * i));
    }
}
