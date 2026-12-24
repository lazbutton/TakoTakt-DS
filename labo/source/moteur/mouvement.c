// TakoTakt Lab : MOTION (mouvement.h).

#include <string.h>

#include "mouvement.h"

const uint8_t MOUVEMENT_TOURS[NB_TOURS] = { 1, 2, 3, 4, 6, 8 };

static struct
{
    mouvement_t m[NB_MOUVEMENTS];
    int blocs;          // la boucle (0 : éteint)
    int place;          // le bloc qui vient
    bool applique;      // le synthé porte encore un décalage
} M;

static bool allume(void)
{
    return M.blocs > 0;
}

void mouvement_regler(const mouvement_t m[NB_MOUVEMENTS], int blocs)
{
    if (!m || blocs < 1)
    {
        M.blocs = 0;
        return;
    }
    for (int i = 0; i < NB_MOUVEMENTS; i++)
    {
        M.m[i].vers = (uint8_t)borner(m[i].vers, 0, NB_VERS - 1);
        M.m[i].allure = (uint8_t)borner(m[i].allure, 0, NB_ALLURES - 1);
        M.m[i].tours = (uint8_t)borner(m[i].tours, 0, NB_TOURS - 1);
        M.m[i].profondeur = (uint8_t)borner(m[i].profondeur, 0, 100);
    }
    if (M.blocs && M.blocs != blocs)
        M.place = (int)((int64_t)M.place * blocs / M.blocs);
    M.blocs = blocs;
    M.place %= blocs;
}

void mouvement_placer(int bloc)
{
    M.place = bloc < 0 || !allume() ? 0 : bloc % M.blocs;
}

int mouvement_place(void)
{
    return M.place;
}

// Un sinus (phase : un tour sur 32 bits), à un dix-millième près : le quart de
// tour replié, puis un polynôme. La table du synthé a des marches de 0,3
// demi-ton pour une coupure qui va à 4 octaves.
static int32_t sinus(uint32_t phase)
{
    int32_t x = (int32_t)(phase >> 15);             // un quart de tour = 32 768
    if (x > 98304)
        x -= 131072;
    else if (x > 32768)
        x = 65536 - x;
    int32_t x2 = (x * x) >> 15;
    int32_t y = 2603 - ((142 * x2) >> 15);
    y = 21165 - ((y * x2) >> 15);
    y = 51472 - ((y * x2) >> 15);
    return borner(x * y / 32768, -32767, 32767);
}

// Une allure à sa place dans le tour (un tour sur 32 bits).
static int32_t allure_de(int allure, uint32_t phase)
{
    int32_t p = (int32_t)(phase >> 16);             // 0 à 65 535
    switch (allure)
    {
        case ALLURE_TRIANGLE:                       // d'en bas, en haut au milieu du tour
            return borner(p < 32768 ? 2 * p - 32768 : 98303 - 2 * p, -32767, 32767);
        case ALLURE_SCIE:                           // monte, puis retombe d'un coup
            return borner(p - 32768, -32767, 32767);
        case ALLURE_CARRE:
            return p < 32768 ? 32767 : -32767;
        default:
            return sinus(phase);
    }
}

void mouvement_tracer(const mouvement_t *m, int16_t *v, int n)
{
    uint32_t pas = 0xFFFFFFFFu / (uint32_t)n * (uint32_t)MOUVEMENT_TOURS[borner(m->tours, 0, NB_TOURS - 1)], phase = 0;
    for (int x = 0; x < n; x++, phase += pas)
        v[x] = (int16_t)allure_de(m->allure, phase);
    v[n] = (int16_t)allure_de(m->allure, 0xFFFFFFFFu);
}

int32_t mouvement_valeur(const mouvement_t *m, int bloc, int blocs)
{
    int tours = MOUVEMENT_TOURS[borner(m->tours, 0, NB_TOURS - 1)];
    // La place dans le tour, exacte : le dernier bloc de la boucle est suivi de
    // son premier.
    uint32_t reste = (uint32_t)((uint64_t)bloc * tours % blocs);
    uint32_t phase = (uint32_t)(((uint64_t)reste << 32) / blocs);
    return allure_de(m->allure, phase);
}

// Ce que les mouvements ajoutent au son à un bloc de la boucle.
static void ajouter(int bloc, decalage_t *d)
{
    memset(d, 0, sizeof(*d));
    for (int i = 0; i < NB_MOUVEMENTS; i++)
    {
        const mouvement_t *m = &M.m[i];
        int32_t prof = m->profondeur;
        if (!prof)
            continue;
        int32_t v = mouvement_valeur(m, bloc, M.blocs);
        int32_t x = v * prof / 100;
        switch (m->vers)
        {
            case VERS_COUPURE:
                d->coupure += x * (48 * 256) / 32768;
                break;
            case VERS_PANO:
                d->pano += x;
                break;
            case VERS_HAUTEUR:
                d->hauteur += (int32_t)((int64_t)x * prof * (12 * 256) / (100 * 32768));
                break;
            case VERS_LARGEUR:
                d->largeur += x;
                break;
            default:
                // Deux mouvements vers le niveau : l'un après l'autre.
                d->niveau += (int32_t)((int64_t)(32768 - d->niveau) * ((32767 - v) * prof / 200) / 32768);
                break;
        }
    }
}

void mouvement_bloc(int piste)
{
    if (!allume())
    {
        if (M.applique)
            synthe_decaler(piste, NULL);
        M.applique = false;
        return;
    }
    decalage_t d;
    ajouter(M.place, &d);
    synthe_decaler(piste, &d);
    M.applique = true;
    M.place = (M.place + 1) % M.blocs;
}

int32_t mouvement_hauteur(int piste, int blocs)
{
    (void)piste;
    if (!allume())
        return 0;
    decalage_t d;
    ajouter((M.place + M.blocs - 1 + blocs) % M.blocs, &d);
    return d.hauteur;
}
