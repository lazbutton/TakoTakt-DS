// TakoTakt Lab sur l'iPhone : le micro (labo/source/ds/micro.h, sans la DS).
//
// Le Lab demande à la coque d'ouvrir le micro de l'iPhone (Micro.swift, qui
// demande l'autorisation la première fois) ; elle lui donne ce qu'il entend à
// la fréquence que dit lab_micro_freq (celle de la prise : 16 364,25 Hz, ou
// 32 728,5 quand prise_freq le demandera ; lab_micro_trames, mono), dans une
// file que micro_avancer vide dans la capture une fois par image, comme sur
// la DS, ou que micro_ecouter vide sans rien capturer. Le gain se règle ici, sur les nombres : Low, Mid, High, Max valent
// la moitié, tel quel, le double, le quadruple.
//
// L'autorisation refusée, le micro « ne répond pas » (micro_ouvrir rend faux).
// La première fois, la question est encore à l'écran quand la page Record
// s'ouvre : le micro est ouvert, muet, et entend dès qu'on répond oui.

#include <stdatomic.h>
#include <stddef.h>

#include "ds/micro.h"
#include "../TakoTaktDS/Pont.h"
#include "../TakoTaktDS/console.h"

// La fréquence que le micro doit livrer : celle de la prise, exacte (le bus de
// la DS divisé par 2048, ou par 1024). La coque la demande à chaque ouverture
// (fiche E03) ; le prototype est aussi dans Pont.h dès qu'elle est fusionnée.
__attribute__((visibility("default"))) double lab_micro_freq(void);
double lab_micro_freq(void)
{
    return 33513982.0 / (prise_freq() > 24000 ? 1024.0 : 2048.0);
}

#define FILE_TRAMES 16384       // une seconde (une puissance de 2)

// La file : la coque écrit (le fil de son micro), la boucle lit.
static int16_t file[FILE_TRAMES];
static _Atomic uint32_t rangees, perdues;
static uint32_t lues;

static _Atomic bool ecoute;     // la coque peut ranger : le micro est ouvert, le Lab en scène
static _Atomic bool refuse;     // l'autorisation
static _Atomic int gain = MICRO_GAIN_DEPART;
static void (*_Atomic demander)(bool ouvrir);
static bool ouvert, hors_scene;
static capture_t capture;

void lab_micro_brancher(void (*f)(bool ouvrir))
{
    atomic_store(&demander, f);
}

void lab_micro_refuse(void)
{
    atomic_store(&refuse, true);
}

void lab_micro_trames(const float *trames, int nb)
{
    if (nb <= 0 || !atomic_load_explicit(&ecoute, memory_order_acquire))
        return;
    uint32_t n = (uint32_t)nb, w = atomic_load_explicit(&rangees, memory_order_relaxed);
    // La file pleine, le plus ancien est recouvert : micro_avancer le compte.
    float g = (float)(1 << atomic_load_explicit(&gain, memory_order_relaxed)) * (32767.0f / 2.0f);
    for (uint32_t i = 0; i < n; i++)
    {
        float v = trames[i] * g;
        file[(w + i) & (FILE_TRAMES - 1)] = v >= 32767.0f ? 32767 : (v <= -32768.0f ? -32768 : (int16_t)v);
    }
    atomic_store_explicit(&rangees, w + n, memory_order_release);
}

static void dire(bool ouvrir)
{
    void (*f)(bool) = atomic_load(&demander);
    if (f)
        f(ouvrir);
}

bool micro_ouvrir(void)
{
    if (ouvert)
        return true;
    if (!atomic_load(&demander) || atomic_load(&refuse))
        return false;
    capture_rouvrir(&capture);
    lues = atomic_load_explicit(&rangees, memory_order_acquire);
    ouvert = true;
    if (!hors_scene)
    {
        atomic_store_explicit(&ecoute, true, memory_order_release);
        dire(true);
    }
    return true;
}

void micro_fermer(void)
{
    if (!ouvert)
        return;
    micro_avancer();
    ouvert = false;
    atomic_store_explicit(&ecoute, false, memory_order_release);
    if (!hors_scene)
        dire(false);
    capture_arreter(&capture);
}

void micro_scene(bool en_scene)
{
    if (hors_scene == !en_scene)
        return;
    hors_scene = !en_scene;
    if (!ouvert)
        return;
    if (en_scene)
        lues = atomic_load_explicit(&rangees, memory_order_acquire);
    atomic_store_explicit(&ecoute, en_scene, memory_order_release);
    dire(en_scene);
}

bool micro_ouvert(void) { return ouvert; }
bool micro_gain_reglable(void) { return true; }
int micro_gain(void) { return atomic_load(&gain); }

void micro_regler_gain(int cran)
{
    if (cran < 0 || cran >= MICRO_NB_GAINS)
        return;
    capture_gain(&capture, cran - atomic_load(&gain));
    atomic_store(&gain, cran);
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
    if (!ouvert)
        return;
    uint32_t w = atomic_load_explicit(&rangees, memory_order_acquire), reste = w - lues;
    // La boucle a trop tardé (plus d'une seconde) : le plus ancien est déjà
    // recouvert.
    if (reste > FILE_TRAMES)
    {
        atomic_fetch_add(&perdues, reste - FILE_TRAMES);
        lues = w - FILE_TRAMES;
        reste = FILE_TRAMES;
    }
    while (reste)
    {
        uint32_t i = lues & (FILE_TRAMES - 1), n = FILE_TRAMES - i;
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
    uint32_t w = atomic_load_explicit(&rangees, memory_order_acquire), reste = w - lues, pris = 0;
    if (reste > FILE_TRAMES)
    {
        atomic_fetch_add(&perdues, reste - FILE_TRAMES);
        lues = w - FILE_TRAMES;
        reste = FILE_TRAMES;
    }
    if (reste > max)
        reste = max;
    while (reste)
    {
        uint32_t i = lues & (FILE_TRAMES - 1), n = FILE_TRAMES - i;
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
uint32_t micro_perdues(void) { return atomic_load(&perdues); }
