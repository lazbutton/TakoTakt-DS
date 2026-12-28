// Voir lfo_vivant.h.
#include "../../../source/coeur/synthe_interne.h"
#include "lfo_vivant.h"

// Le tirage d'avant (hasard_suivant, commun.h, à l'envers)
static uint32_t hasard_precedent(uint32_t x)
{
    x ^= x << 5 ^ x << 10 ^ x << 15 ^ x << 20 ^ x << 25 ^ x << 30;
    x ^= x >> 17;
    return x ^ x << 13 ^ x << 26;
}
static int16_t tirage(uint32_t etat) { return (int16_t)(((int32_t)(etat >> 16) - 32768) / 2); }

void lfo_vivant(int piste, int n, onde_lfo_t *O)
{
    const piste_synthe_t *ps = &S.pistes[piste];
    uint32_t etat = n ? ps->lfo2_hasard : ps->lfo_hasard;
    O->phase = (int32_t)((n ? ps->lfo2_phase : ps->lfo_phase) >> 16);
    O->fondu = (uint16_t)((n ? ps->lfo2_monte : ps->lfo_monte) >> 16);
    // Le hasard tient sa valeur, la dérive va de celle qu'elle quitte à celle qu'elle vise : un tour d'écart
    int k = 0;
    if (O->forme == ONDE_DERIVE)
        O->tirages[k++] = tirage(hasard_precedent(hasard_precedent(etat)));
    O->tirages[k++] = (int16_t)((n ? ps->lfo2_quitte : ps->lfo_quitte) / 2);
    O->tirages[k++] = (int16_t)((n ? ps->lfo2_tenu : ps->lfo_tenu) / 2);
    while (k < TIRAGES)
        O->tirages[k++] = tirage(hasard_suivant(&etat));
}
