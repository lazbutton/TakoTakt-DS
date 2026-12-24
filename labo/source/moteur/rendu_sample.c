// TakoTakt Lab : le rendu en sample. Ici, le faux rendu du socle (un sinus par
// zone, une seconde par zone, 60 tranches) : de quoi écrire et essayer les
// pages d'EXPORT (L21) avant le vrai, qui est à L22.

#include <string.h>

#include "modele/son.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

#define TRANCHES_ZONE 60        // une seconde, à une tranche par image
#define FAUX_TRAMES 2048        // la boucle d'une zone du faux sample

static rendu_t R;
static son_t rendu_son;
static int tranche;

int rendu_note_zone(const son_t *s, int zone)
{
    int bas = son_lire(s, R_EXPORT_LOW), haut = son_lire(s, R_EXPORT_HIGH), n = loi_zones(son_lire(s, R_EXPORT_ZONES));
    zone = borner(zone, 0, n - 1);
    // La zone couvre [a, b[ ; sa note est juste au-dessus de son milieu (de C1
    // à B1 : G1, comme sur les planches) : une zone se transpose plus
    // volontiers vers le bas, où rien ne replie.
    int a = bas + (haut + 1 - bas) * zone / n, b = bas + (haut + 1 - bas) * (zone + 1) / n;
    return borner(borner(a + (b - a) / 2 + 1, a, b - 1), bas, haut);
}

int rendu_derniere_zone(const son_t *s, int zone)
{
    int bas = son_lire(s, R_EXPORT_LOW), haut = son_lire(s, R_EXPORT_HIGH), n = loi_zones(son_lire(s, R_EXPORT_ZONES));
    zone = borner(zone, 0, n - 1);
    int b = bas + (haut + 1 - bas) * (zone + 1) / n;
    return borner(b - 1, bas, haut);
}

#ifdef SAMPLE_ZONES_MAX
static int16_t faux_ech[SAMPLE_ZONES_MAX][FAUX_TRAMES];
static sample_t faux;

// Un tour de sinus en 64 points (un quart suffit), pour ne pas dépendre de la
// table du synthé.
static int sinus64(unsigned phase)
{
    static const int16_t QUART[17] = { 0, 3212, 6393, 9512, 12539, 15446, 18204, 20787, 23170, 25329, 27245,
                                       28898, 30273, 31356, 32137, 32609, 32767 };
    phase &= 63;
    int q = phase & 15, v;
    switch (phase >> 4)
    {
        case 0: v = QUART[q]; break;
        case 1: v = QUART[16 - q]; break;
        case 2: v = -QUART[q]; break;
        default: v = -QUART[16 - q]; break;
    }
    return v;
}

// La fréquence d'une note, en millihertz : La3 (69) = 440 Hz, un demi-ton à
// 1,0595 (de proche en proche, en entiers).
static uint32_t millihertz(int note)
{
    uint64_t f = 440000;
    for (int n = 69; n < note; n++)
        f = f * 10595 / 10000;
    for (int n = 69; n > note; n--)
        f = f * 10000 / 10595;
    return (uint32_t)f;
}

static void faux_zone(int z)
{
    // Un nombre entier de tours dans la boucle, au plus près de la note.
    uint32_t freq = faux.frequence;
    uint32_t tours = (uint32_t)(((uint64_t)millihertz(R.note) * FAUX_TRAMES + freq * 500u) / (freq * 1000u));
    if (tours < 1)
        tours = 1;
    for (int i = 0; i < FAUX_TRAMES; i++)
        faux_ech[z][i] = (int16_t)(sinus64((unsigned)((uint64_t)i * tours * 64u / FAUX_TRAMES)) / 4);
    sample_zone_t *zone = &faux.zones[z];
    zone->ech = faux_ech[z];
    zone->tete = 0;
    zone->boucle = FAUX_TRAMES;
    zone->racine = R.note;
    zone->centiemes = 0;
    zone->derniere = (uint8_t)rendu_derniere_zone(&rendu_son, z);
    faux.nb_zones = (uint8_t)(z + 1);
}

const sample_t *rendu_sample(void)
{
    return R.etat == RENDU_FINI ? &faux : NULL;
}
#endif

bool rendu_commencer(const son_t *s)
{
    if (R.etat == RENDU_EN_COURS || son_forme(s) != FORME_SAMPLE || son_poids(s) > SAMPLES_MAX)
        return false;
    rendu_son = *s;
    memset(&R, 0, sizeof(R));
    R.etat = RENDU_EN_COURS;
    R.nb_zones = (uint8_t)loi_zones(son_lire(s, R_EXPORT_ZONES));
    R.note = (uint8_t)rendu_note_zone(s, 0);
    R.reste_s = R.nb_zones;
    tranche = 0;
#ifdef SAMPLE_ZONES_MAX
    memset(&faux, 0, sizeof(faux));
    faux.frequence = son_lire(s, R_EXPORT_RATE) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
    faux.canaux = 1;
#endif
    labo_muet(true);
    return true;
}

void rendu_avancer(void)
{
    if (R.etat != RENDU_EN_COURS)
        return;
    tranche++;
    int total = R.nb_zones * TRANCHES_ZONE;
    if (tranche % TRANCHES_ZONE == 0)
    {
#ifdef SAMPLE_ZONES_MAX
        faux_zone(R.zone);
#endif
        if (tranche >= total)
        {
            R.etat = RENDU_FINI;
            R.pour_mille = 1000;
            R.reste_s = 0;
            R.octets = son_poids(&rendu_son);
            labo_muet(false);
            return;
        }
        R.zone++;
        R.note = (uint8_t)rendu_note_zone(&rendu_son, R.zone);
    }
    R.pour_mille = (uint16_t)(tranche * 1000 / total);
    R.reste_s = (uint16_t)((total - tranche + TRANCHES_ZONE - 1) / TRANCHES_ZONE);
}

void rendu_annuler(void)
{
    if (R.etat != RENDU_EN_COURS)
        return;
    memset(&R, 0, sizeof(R));
    R.etat = RENDU_ANNULE;
    labo_muet(false);
}

void rendu_oublier(void)
{
    if (R.etat == RENDU_EN_COURS)
        labo_muet(false);
    memset(&R, 0, sizeof(R));
}

const rendu_t *rendu(void)
{
    return &R;
}
