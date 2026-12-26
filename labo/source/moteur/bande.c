// TakoTakt Lab : la bande (bande.h). Les unités de l'écran et du stylet, traduites
// dans celles du cœur ; l'état, lui, est tout entier dans le cœur.

#include <stddef.h>

#include "coeur/synthe_interne.h"
#include "labo.h"
#include "moteur/bande.h"

int32_t bande_pourcent(int pourcent)
{
    return borner(pourcent, -800, 800) * BANDE_UN / 100;
}

int32_t bande_tempo(int joue, int pris)
{
    if (joue <= 0 || pris <= 0)
        return BANDE_UN;
    const int64_t v = ((int64_t)joue * BANDE_UN + pris / 2) / pris;
    return v > BANDE_VITE ? BANDE_VITE : (int32_t)v;
}

void bande_regler(const bande_reglages_t *r)
{
    if (!r)
    {
        synthe_bande(PISTE_LABO, NULL);
        return;
    }
    // Au bloc près, et un SPIN trop court pour en faire un vaut 0.
    const int spin = (int)((TRAMES_MS(borner(r->spin_ms, 0, 16000)) + BLOC / 2) / BLOC);
    synthe_bande(PISTE_LABO, &(synthe_bande_t){ .vitesse = r->vitesse, .spin = spin, .usure = (uint8_t)borner(r->age, 0, 100) });
}

bool bande_allumee(void)
{
    return synthe_bande_est(PISTE_LABO);
}

static void toucher(int touche, bool enfoncee)
{
    const int avant = synthe_bande_main_lue(PISTE_LABO);
    synthe_bande_main(PISTE_LABO, enfoncee ? avant | touche : avant & ~touche);
}

void bande_freiner(bool frein)
{
    toucher(BANDE_FREIN, frein);
}

void bande_renverser(bool envers)
{
    toucher(BANDE_RENVERSE, envers);
}

void bande_ralentir(bool demi)
{
    toucher(BANDE_DEMI, demi);
}

bool bande_freinee(void)
{
    return synthe_bande_main_lue(PISTE_LABO) & BANDE_FREIN;
}

bool bande_renversee(void)
{
    return synthe_bande_main_lue(PISTE_LABO) & BANDE_RENVERSE;
}

bool bande_ralentie(void)
{
    return synthe_bande_main_lue(PISTE_LABO) & BANDE_DEMI;
}

void bande_poser(void)
{
    synthe_bande_tirer(PISTE_LABO, 0);
}

void bande_tirer(int trames)
{
    synthe_bande_tirer(PISTE_LABO, trames);
}

void bande_lacher(void)
{
    synthe_bande_lacher(PISTE_LABO);
}

bool bande_tenue(void)
{
    return synthe_bande_tenue(PISTE_LABO);
}

int bande_vitesse(void)
{
    const int32_t v = synthe_bande_vitesse(PISTE_LABO);     // au plus 8 × BANDE_UN : 100 fois tient sur 32 bits
    return (v * 100 + (v < 0 ? -BANDE_UN / 2 : BANDE_UN / 2)) / BANDE_UN;
}

void bande_wow(int wow, patch_t *p)
{
    wow = borner(wow, 0, 100);
    // La loi de P_LFO_HAUTEUR est au carré et ne s'entend qu'à partir de 12 (9 centièmes) ; à 32 : 75.
    p->p[P_LFO_HAUTEUR] = (uint8_t)(wow ? 12 + (wow * 20 + 50) / 100 : 0);
    if (!wow)
        return;
    p->p[P_LFO_FORME] = LFO_SINUS;
    p->p[P_LFO_VITESSE] = 56;       // 0,7 Hz : le tour d'une bobine
}
