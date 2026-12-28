// Voir cadence.h.
#include "../../../source/ds/plateforme.h"
#include "cadence.h"

int cadence_ecart(int charge, int part, uint32_t cout_us, bool decroche)
{
    if (decroche)
        return ECART_MAX;
    int place = CHARGE_VISEE - (charge - part);         // en centièmes du processeur
    if (place <= 0)
        return ECART_MAX;
    int ms = (int)(cout_us / 10 / (uint32_t)place);
    const int part_max = (int)(cout_us / (10 * PART_MAX));
    ms = ms < part_max ? part_max : ms;
    return ms < ECART_MIN ? ECART_MIN : ms > ECART_MAX ? ECART_MAX : ms;
}

static uint32_t derniere;               // l'heure de la dernière image, en ms
static uint32_t cout;                   // ce que coûte une image, en µs, lissé
static uint32_t fenetre, passe;         // la part des dessins, sur la demi-seconde que compte aussi charge_totale()
static int part;
static bool rien;                       // aucune image depuis cadence_oublier()
static uint32_t amorti;                 // l'heure où les écrans d'avant seront amortis, en ms
static uint32_t t0, son0;

#ifdef ESSAI_HOTE
bool cadence_libre;
int dessins_faits;                      // l'essai les compte
#endif

bool cadence_prete(void)
{
#ifdef ESSAI_HOTE
    if (cadence_libre)
        return true;
#endif
    const uint32_t ms = horloge_ms();
    if (ms - fenetre >= 500)
    {
        part = (int)(passe / 10 / (ms - fenetre));      // des µs sur des ms, en pour cent
        fenetre = ms;
        passe = 0;
    }
    return rien || ms - derniere >= (uint32_t)cadence_ecart(charge_totale(), part, cout, audio_decrochage_recent());
}

bool cadence_reposee(void)
{
#ifdef ESSAI_HOTE
    if (cadence_libre)
        return true;
#endif
    return cadence_prete() && (rien || (int32_t)(horloge_ms() - amorti) >= 0);
}

void cadence_payer(uint32_t us)
{
    const uint32_t ms = horloge_ms(), de = (int32_t)(amorti - ms) > 0 ? amorti : ms, a = de + us / (10 * PART_MAX);
    amorti = a - ms > AMORTI_MAX ? ms + AMORTI_MAX : a;
}

void cadence_debut(void)
{
#ifdef ESSAI_HOTE
    dessins_faits++;
#endif
    rien = false;
    derniere = horloge_ms();
    t0 = horloge_tops();
    son0 = audio_tops_son();
}

void cadence_fin(void)
{
    const uint32_t tops = horloge_tops() - t0 - (audio_tops_son() - son0);
    const uint32_t us = (uint32_t)((uint64_t)tops * 1000000u / horloge_frequence());
    cout = cout ? (cout * 3 + us) / 4 : us;
    passe += us;
}

void cadence_oublier(void)
{
    rien = true;
}
