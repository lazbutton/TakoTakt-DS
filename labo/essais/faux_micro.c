// Le faux micro (voir faux_micro.h).

#include <math.h>
#include <string.h>
#include "faux_micro.h"

#define HZ       (33513982.0 / (prise_freq() > 24000 ? 1024.0 : 2048.0))  // la fréquence exacte de la prise
#define JUSTESSE (32728.498 / 32768.0)  // le synthé de la DS joue le La3 à 439,47 Hz

// ---------------------------------------------------------------------------
// Le hasard

static uint32_t alea = 1;

void faux_graine(uint32_t graine) { alea = graine * 2654435761u + 1; }

double faux_hasard(void)
{
    alea ^= alea << 13;
    alea ^= alea >> 17;
    alea ^= alea << 5;
    if (!alea)
        alea = 1;
    return alea / 4294967296.0;
}

double faux_bruit(void)
{
    double s = 0.0;
    for (int i = 0; i < 12; i++)
        s += faux_hasard();
    return s - 6.0;
}

// ---------------------------------------------------------------------------
// Les sons

// Une voix qui tient un « a », telle qu'un petit micro la rend : la note
// elle-même faible, l'octave et la quinte du dessus fortes.
static const double VOIX[] = { 0.5, 1.0, 0.7, 0.45, 0.25, 0.3, 0.2, 0.08, 0.05 };

void faux_voix(double *x, uint32_t nb, const faux_voix_t *v)
{
    const double *h = v->harmoniques ? v->harmoniques : VOIX;
    int nh = v->harmoniques ? v->nb_harmoniques : (int)(sizeof VOIX / sizeof *VOIX);
    double hz = v->hertz > 0.0 ? v->hertz : 440.0 * JUSTESSE * exp2((v->note - 69.0) / 12.0 + v->centiemes / 1200.0);
    double decalage[32];
    for (int k = 0; k < nh; k++)
        decalage[k] = 2.0 * M_PI * faux_hasard();

    // La crête d'une période, pour que « force » soit la vraie.
    double crete = 1e-9;
    for (int i = 0; i < 2000; i++)
    {
        double s = 0.0;
        for (int k = 0; k < nh; k++)
            if ((k + 1) * hz < HZ * 0.45)
                s += h[k] * sin(2.0 * M_PI * (k + 1) * i / 2000.0 + decalage[k]);
        crete = fmax(crete, fabs(s));
    }

    double phase = 0.0;
    for (uint32_t i = v->debut; i < v->fin && i < nb; i++)
    {
        double t = (i - v->debut) / HZ, reste = (v->fin - i) / HZ, env = 1.0;
        if (t < v->attaque)
            env *= t / v->attaque;
        if (reste < v->relache)
            env *= reste / v->relache;
        env *= pow(10.0, -v->chute * t / 20.0);
        phase += hz *
                 exp2((v->vibrato * sin(2.0 * M_PI * 5.5 * t) + v->derive * (i - v->debut) / (v->fin - v->debut)) /
                      1200.0) /
                 HZ;
        double s = 0.0;
        for (int k = 0; k < nh; k++)
            if ((k + 1) * hz < HZ * 0.45)
                s += h[k] * sin(2.0 * M_PI * (k + 1) * phase + decalage[k]);
        x[i] += s / crete * env * v->force;
    }
}

// Un coup : du bruit qui s'éteint, et le corps de ce qu'on frappe (0 : sans).
void faux_frappe(double *x, uint32_t nb, uint32_t debut, double force, double chute_ms, double corps_hz)
{
    double lisse = 0.0;
    for (uint32_t i = debut; i < nb; i++)
    {
        double t = (i - debut) / HZ, env = exp(-t * 1000.0 / chute_ms);
        if (env < 1e-4)
            break;
        lisse += 0.6 * (faux_bruit() - lisse);
        double s = lisse * 0.6;
        if (corps_hz > 0.0)
            s = s * 0.5 + 0.5 * sin(2.0 * M_PI * corps_hz * t) * exp(-t * 1000.0 / chute_ms);
        x[i] += fmax(-1.0, fmin(1.0, s)) * env * force;
    }
}

void faux_convertir(const double *x, uint32_t nb, const faux_fond_t *f, int16_t *pcm)
{
    for (uint32_t i = 0; i < nb; i++)
    {
        double v = floor((x[i] + f->zero + f->souffle * faux_bruit()) / 16.0 + 0.5);
        pcm[i] = (int16_t)(fmax(-2048.0, fmin(2047.0, v)) * 16.0);
    }
}

// ---------------------------------------------------------------------------
// micro.h

#define IMAGE_HZ 59.8261        // les images de la DS
#define SON_NB   (3 * prise_freq())

static faux_son_t son = FAUX_VOIX;
static bool reglable = true, ouvert, prend;
static int cran = MICRO_GAIN_DEPART;
static capture_t capture;
static double du;               // trames dues
static uint32_t heure;          // depuis micro_prendre
static double sonne[3 * 2 * PRISE_FREQ];

void faux_micro_son(faux_son_t s) { son = s; }

void faux_micro_gain(bool r)
{
    reglable = r;
    cran = r ? MICRO_GAIN_DEPART : MICRO_NB_GAINS - 1;
}

static void fabriquer(void)
{
    memset(sonne, 0, sizeof sonne);
    uint32_t debut = 3 * prise_freq() / 10;
    faux_voix_t v = { .note = 69,
                      .centiemes = -12,
                      .debut = debut,
                      .fin = debut + 18 * prise_freq() / 10,
                      .attaque = 0.02,
                      .relache = 0.06,
                      .vibrato = 8,
                      .force = 14000 };
    if (son == FAUX_FORT)
        v.force = 44000;
    if (son == FAUX_CHANT)
    {
        v.debut = prise_freq();
        v.fin = SON_NB;
        v.relache = 0.0;
        v.force = 8000;
    }
    if (son == FAUX_VOIX || son == FAUX_FORT || son == FAUX_CHANT)
        faux_voix(sonne, SON_NB, &v);
    if (son == FAUX_FRAPPE)
        faux_frappe(sonne, SON_NB, debut, 16000, 25, 0);
    if (son == FAUX_COUPS)
        for (int i = 0; i < 6; i++)
        {
            static const double OU[6] = { 0, 0.31, 0.72, 1.05, 1.49, 1.8 }, FORCES[6] = { 16000, 10000, 14000, 9000, 15000, 10500 };
            faux_frappe(sonne, SON_NB, debut + (uint32_t)(OU[i] * prise_freq()), FORCES[i], 25, 0);
        }
}

static double ce_qui_sonne(uint32_t t)
{
    // Une seconde de souffle, puis la voix en rond.
    if (son == FAUX_CHANT)
        return sonne[t < SON_NB ? t : prise_freq() + (t - prise_freq()) % (SON_NB - prise_freq())];
    return prend && t < SON_NB ? sonne[t] : 0.0;
}

bool micro_ouvrir(void)
{
    if (ouvert)
        return true;
    capture_rouvrir(&capture);
    faux_graine(7);
    du = 0.0;
    prend = false;
    ouvert = true;
    if (son == FAUX_CHANT)
        fabriquer();
    heure = 0;
    return true;
}

void micro_fermer(void)
{
    if (!ouvert)
        return;
    ouvert = false;
    capture_arreter(&capture);
}

bool micro_ouvert(void) { return ouvert; }
bool micro_gain_reglable(void) { return reglable; }
int micro_gain(void) { return cran; }

void micro_regler_gain(int c)
{
    if (!reglable || c < 0 || c >= MICRO_NB_GAINS)
        return;
    capture_gain(&capture, c - cran);
    cran = c;
}

void micro_prendre(int16_t *pcm, uint32_t trames, depart_t depart)
{
    if (!ouvert)
        return;
    fabriquer();
    heure = 0;
    prend = true;
    capture_prendre(&capture, pcm, trames, depart);
}

void micro_arreter(void)
{
    prend = false;
    capture_arreter(&capture);
}

void micro_avancer(void)
{
    if (!ouvert)
        return;
    // Le gain Mid rend le son tel quel ; un cran le double. Sans gain réglable,
    // celui de libnds (Max) ferait tout écrêter : le son se tient plus loin.
    double gain = reglable ? exp2(cran - MICRO_GAIN_DEPART) : 1.0;
    faux_fond_t fond = { .souffle = 60.0 * gain, .zero = 700.0 };
    for (du += HZ / IMAGE_HZ; du >= 1.0;)
    {
        double x[64];
        int16_t pcm[64];
        uint32_t n = du < 64.0 ? (uint32_t)du : 64;
        for (uint32_t i = 0; i < n; i++, heure++)
            x[i] = ce_qui_sonne(heure) * gain;
        faux_convertir(x, n, &fond, pcm);
        capture_bloc(&capture, pcm, n);
        du -= n;
    }
}

// Une image de ce qu'il entend, sans la capture : le même son que micro_avancer
// (du souffle, et la voix si micro_prendre l'a lancée).
uint32_t micro_ecouter(int16_t *sortie, uint32_t max)
{
    if (!ouvert)
        return 0;
    double gain = reglable ? exp2(cran - MICRO_GAIN_DEPART) : 1.0;
    faux_fond_t fond = { .souffle = 60.0 * gain, .zero = 700.0 };
    uint32_t pris = 0;
    for (du += HZ / IMAGE_HZ; du >= 1.0 && pris < max;)
    {
        double x[64];
        uint32_t n = du < 64.0 ? (uint32_t)du : 64;
        if (n > max - pris)
            n = max - pris;
        for (uint32_t i = 0; i < n; i++, heure++)
            x[i] = ce_qui_sonne(heure) * gain;
        faux_convertir(x, n, &fond, sortie + pris);
        pris += n;
        du -= n;
    }
    return pris;
}

const capture_t *micro_capture(void) { return &capture; }
uint32_t micro_perdues(void) { return 0; }
