// Le micro de la DS (voir micro.h).
//
// L'ARM7 le lit sur son TIMER1 et remplit un tampon double ; à chaque moitié
// pleine (15,6 ms), une interruption de l'ARM9 la range dans une file, rien
// de plus. micro_avancer vide la file dans la capture, hors interruption.

#include <nds.h>
#include "micro.h"
#include "../../arm7/commandes.h"

#define MOITIE      256              // trames
#define FILE_TRAMES 8192        // une demi-seconde : un multiple de MOITIE

// Écrit par l'ARM7, qui ne voit pas le cache de l'ARM9 : lu sans cache, sur
// des lignes de cache à lui seul.
static int16_t tampon[2 * MOITIE] __attribute__((aligned(CACHE_LINE_SIZE)));

static int16_t file[FILE_TRAMES];
static volatile uint32_t rangees, perdues;       // écrites par l'interruption
static volatile uint32_t lues;                    // par la boucle principale

static volatile bool ouvert;
static bool arm7_du_labo;
static int gain = MICRO_NB_GAINS - 1;           // celui de libnds, tant qu'il ne se règle pas
static capture_t capture;

static void moitie_pleine(void *moitie, int octets)
{
    // L'arrêt en rend une dernière, incomplète.
    if (!ouvert || octets != MOITIE * (int)sizeof(int16_t))
        return;
    if (rangees - lues > FILE_TRAMES - MOITIE)
    {
        perdues += MOITIE;
        return;
    }
    const int16_t *x = memUncached(moitie);
    int16_t *f = file + rangees % FILE_TRAMES;
    for (int i = 0; i < MOITIE; i++)
        f[i] = x[i];
    rangees += MOITIE;
}

static void dire_gain(void)
{
    if (arm7_du_labo)
        fifoSendValue32(CANAL_LABO, LABO_MICRO_OUVERT | gain);
}

bool micro_ouvrir(void)
{
    if (ouvert)
        return true;
    while (fifoCheckValue32(CANAL_LABO))
    {
        if (fifoGetValue32(CANAL_LABO) != LABO_ARM7_LA)
            continue;
        arm7_du_labo = true;
        gain = MICRO_GAIN_DEPART;
    }
    capture_rouvrir(&capture);
    rangees = perdues = lues = 0;
    // Le tampon a été mis à zéro par l'ARM9 : ce qu'il en reste dans le cache
    // s'écrirait par-dessus le micro.
    DC_FlushRange(tampon, sizeof tampon);
    if (soundMicRecord(tampon, sizeof tampon, MicFormat_12Bit, prise_freq(), moitie_pleine) <= 0)
        return false;
    ouvert = true;
    dire_gain();                // après soundMicRecord, qui le met au plus fort
    return true;
}

void micro_fermer(void)
{
    if (!ouvert)
        return;
    micro_avancer();
    ouvert = false;
    soundMicOff();
    if (arm7_du_labo)
        fifoSendValue32(CANAL_LABO, LABO_MICRO_FERME);
    capture_arreter(&capture);
}

bool micro_ouvert(void) { return ouvert; }
bool micro_gain_reglable(void) { return arm7_du_labo; }
int micro_gain(void) { return gain; }

void micro_regler_gain(int cran)
{
    if (!arm7_du_labo || cran < 0 || cran >= MICRO_NB_GAINS)
        return;
    capture_gain(&capture, cran - gain);
    gain = cran;
    if (ouvert)
        dire_gain();
}

void micro_prendre(int16_t *pcm, uint32_t trames, depart_t depart)
{
    if (!ouvert)
        return;
    micro_avancer();            // ce qui est d'avant le bouton n'en est pas
    capture_prendre(&capture, pcm, trames, depart);
}

void micro_arreter(void)
{
    if (ouvert)
        micro_avancer();
    capture_arreter(&capture);
}

void micro_avancer(void)
{
    uint32_t reste = rangees - lues;
    while (reste)
    {
        uint32_t i = lues % FILE_TRAMES, n = FILE_TRAMES - i;
        if (n > reste)
            n = reste;
        capture_bloc(&capture, file + i, n);
        lues += n;
        reste -= n;
    }
}

uint32_t micro_ecouter(int16_t *pcm, uint32_t max)
{
    if (!ouvert)
        return 0;
    uint32_t reste = rangees - lues, pris = 0;
    if (reste > max)
        reste = max;
    while (reste)
    {
        uint32_t i = lues % FILE_TRAMES, n = FILE_TRAMES - i;
        if (n > reste)
            n = reste;
        for (uint32_t k = 0; k < n; k++)
            pcm[pris + k] = file[i + k];
        lues += n;
        pris += n;
        reste -= n;
    }
    return pris;
}

const capture_t *micro_capture(void) { return &capture; }
uint32_t micro_perdues(void) { return perdues; }
