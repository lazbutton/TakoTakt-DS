// Les outils du temps (outils_temps.h) : étirer, transposer, accorder, le
// tempo, rééchantillonner. Une machine forte seulement.
//
// Un travail est une suite de phases ; chacune avance d'un morceau à la fois.
//
//   étirer      les attaques, puis le vocodeur
//   transposer  la hauteur (pour le timbre), les attaques, le vocodeur, qui
//               étire d'autant, puis la lecture plus ou moins vite
//   accorder    les attaques, la hauteur, les repères, les grains
//   le tempo    les attaques, puis le tempo
//
// Le vocodeur : une fenêtre de 125 ms (62 pour une voix, moins entre deux
// attaques serrées) avance dans la sortie par huitièmes ;
// chacune prend le son là où il doit en être, et la phase de chaque raie
// avance de ce qu'elle avance vraiment dans le son sur ce même huitième (deux
// transformées, l'une un huitième avant l'autre : aucune estimation, la
// fréquence est exacte). Autour d'une raie, tout tourne avec elle : le timbre
// ne se défait pas. Entre deux attaques, un morceau à lui ; il commence par
// copier le son tel quel le temps d'une demi-fenêtre : l'attaque reste ce
// qu'elle était, à sa place à la trame près, et rien n'en déborde avant elle.

#include "modele/outils_temps.h"

#include <stddef.h>

#include "coeur/commun.h"

uint32_t temps_trames(int temps, float bpm, double freq)
{
    double t = bpm > 0.0f && temps > 0 && freq > 0.0 ? temps * 60.0 / (double)bpm * freq + 0.5 : 0.0;
    return t > (double)TEMPS_TRAMES_MAX * 4 ? TEMPS_TRAMES_MAX * 4 : (uint32_t)t;
}

#if MACHINE_FORTE

#include <math.h>
#include <stdlib.h>
#include <string.h>

typedef struct temps_travail travail_t;

typedef enum
{
    ENCORE,
    SUIVANTE,       // la phase est finie
    ECHEC_MEMOIRE,
} suite_t;

typedef suite_t (*phase_t)(travail_t *w);

// Une transformée de Fourier complexe, base 2, sur place, parties réelle et
// imaginaire à part.
typedef struct
{
    int n;
    float *cosinus, *sinus;     // ceux de l'étage de moitié h : à partir de h
    uint16_t *place;            // les bits à l'envers
} fft_t;

typedef struct
{
    uint32_t place;
    float force;
} attaque_t;

typedef struct
{
    double place;       // dans le son
    float periode;      // trames
    bool note;
} repere_t;

// Un morceau, d'une attaque à la suivante, dans le son et dans la sortie.
typedef struct
{
    uint32_t de, a;     // le son
    uint32_t vers;      // sa place dans la sortie ; le suivant dit sa fin
    uint32_t tenu;      // trames copiées telles quelles au début
    int taille;         // sa fenêtre (tailles_preparer)
} morceau_t;

#define CANDIDATS 5
typedef struct
{
    float periode[CANDIDATS];   // trames du son réduit ; 0 : pas de candidat
    float cout[CANDIDATS];
    float force;
} hauteur_t;

#define PHASES_MAX 8
#define HOP_FENETRES 8          // fenêtres du vocodeur sur une même trame
#define TAILLES 4               // de la plus longue fenêtre à son huitième

struct temps_travail
{
    phase_t phases[PHASES_MAX];
    float poids[PHASES_MAX];    // leur part du temps
    int nb_phases, phase;
    float fait;                 // de la phase en cours, 0 à 1
    uint32_t rang;              // où elle en est ; 0 à son début

    double freq;
    float *x;                   // le son, à ±1
    uint32_t nb;
    float *y;                   // ce qu'on en fait
    uint32_t ny;
    double lire_pas;            // ph_lire : trames de y pour une de la sortie
    uint32_t lire_nb;
    int16_t *sortie;
    float gain;
    int part_note;
    temps_boucle_t boucle;

    fft_t fft;                  // celle dont on se sert, une de ffts
    fft_t ffts[TAILLES];        // chaque moitié de la précédente
    float *fenetres[TAILLES];   // leurs fenêtres de Hann
    float *re, *im;             // de travail, la plus grande taille

    // Les attaques
    int pas_flux, nb_flux;
    float *flux;                // ce qui apparaît dans le spectre, tous les pas_flux
    float *grave;               // sa part sous 200 Hz : la grosse caisse
    float *spectre[2];          // les deux d'avant
    float crete;
    attaque_t *attaques;
    int nb_attaques;

    // Le vocodeur
    int hop;
    const float *fenetre;       // une de fenetres
    float *yr, *yi;             // le dernier spectre sorti
    float *acc;                 // la sortie en cours, une fenêtre
    float *env, *cep;           // l'enveloppe (le timbre)
    int *raie;                  // le sommet dont dépend chaque raie
    morceau_t *morceaux;
    int nb_morceaux, morceau;
    int64_t t;                  // le milieu de la prochaine fenêtre, dans la sortie
    bool neuf;                  // la première fenêtre du morceau
    bool timbre;
    double hausse;              // ce que la lecture fera aux fréquences

    // La hauteur
    float *red;                 // le son réduit vers 16 kHz
    uint32_t nb_red;
    int reduit, pas_h, nb_h, tau_max;
    hauteur_t *h;
    float *note;                // la période à chaque pas_h trames réduites, en trames du son ; 0 : pas de note

    // Les repères et les grains
    repere_t *reperes;
    int nb_reperes, place_reperes;
    int course_de, course_a;    // la course de fenêtres à note en cours
    int sens;                   // 0 : chercher la suivante, −1 : en arrière, 1 : en avant
    double curseur;
    repere_t *arriere;
    int nb_arriere, place_arriere;
    double beta;                // la transposition
    double sortie_t;
    int grain, grain_avant;
    bool retourne;

    float *noyau;               // ph_lire
};

// ---------------------------------------------------------------------------
// Des outils pour les outils

static inline int imin(int a, int b) { return a < b ? a : b; }
static inline int imax(int a, int b) { return a > b ? a : b; }
static inline double dmin(double a, double b) { return a < b ? a : b; }
static inline double dmax(double a, double b) { return a > b ? a : b; }

static float *reels(size_t n) { return calloc(n ? n : 1, sizeof(float)); }

// Le sommet d'une parabole par trois points : son écart au point du milieu.
static float sommet(float a, float b, float c)
{
    float d = a - 2.0f * b + c;
    if (fabsf(d) < 1e-12f)
        return 0.0f;
    float s = 0.5f * (a - c) / d;
    return s < -0.5f ? -0.5f : (s > 0.5f ? 0.5f : s);
}

static void fft_rendre(fft_t *f)
{
    free(f->cosinus);
    free(f->sinus);
    free(f->place);
    memset(f, 0, sizeof *f);
}

static bool fft_preparer(fft_t *f, int n)
{
    if (f->n == n)
        return true;
    fft_rendre(f);
    f->cosinus = reels((size_t)n);
    f->sinus = reels((size_t)n);
    f->place = calloc((size_t)n, sizeof(uint16_t));
    if (!f->cosinus || !f->sinus || !f->place)
    {
        fft_rendre(f);
        return false;
    }
    f->n = n;
    for (int h = 1; h < n; h *= 2)
        for (int k = 0; k < h; k++)
        {
            f->cosinus[h + k] = (float)cos(M_PI * k / h);
            f->sinus[h + k] = (float)-sin(M_PI * k / h);
        }
    for (int i = 1, r = 0; i < n; i++)
    {
        int b = n >> 1;
        for (; r & b; b >>= 1)
            r ^= b;
        r |= b;
        f->place[i] = (uint16_t)r;
    }
    return true;
}

static void papillons(float *restrict ar, float *restrict ai, float *restrict br, float *restrict bi,
                      const float *restrict c, const float *restrict s, int h)
{
    for (int k = 0; k < h; k++)
    {
        float r = br[k] * c[k] - bi[k] * s[k], i = br[k] * s[k] + bi[k] * c[k];
        br[k] = ar[k] - r;
        bi[k] = ai[k] - i;
        ar[k] += r;
        ai[k] += i;
    }
}

// L'inverse : échanger re et im, à un facteur n près.
static void fft(const fft_t *f, float *re, float *im)
{
    int n = f->n;
    for (int i = 1; i < n; i++)
    {
        int j = f->place[i];
        if (i < j)
        {
            float r = re[i], m = im[i];
            re[i] = re[j];
            im[i] = im[j];
            re[j] = r;
            im[j] = m;
        }
    }
    for (int i = 0; i < n; i += 2)
    {
        float r = re[i + 1], m = im[i + 1];
        re[i + 1] = re[i] - r;
        im[i + 1] = im[i] - m;
        re[i] += r;
        im[i] += m;
    }
    for (int h = 2; h < n; h *= 2)
        for (int i = 0; i < n; i += 2 * h)
            papillons(re + i, im + i, re + i + h, im + i + h, f->cosinus + h, f->sinus + h, h);
}

// La puissance de deux la plus proche de ms millisecondes.
static int puissance_de_deux(double freq, double ms)
{
    int n = 64;
    while (n < 16384 && n * 1.4142 < freq * ms / 1000.0)
        n *= 2;
    return n;
}

// Un travail neuf, le son recopié. NULL : plus de mémoire.
static travail_t *travail_neuf(const int16_t *pcm, uint32_t nb, double freq)
{
    travail_t *w = calloc(1, sizeof *w);
    if (!w)
        return NULL;
    w->x = malloc(nb * sizeof(float));
    if (!w->x)
    {
        free(w);
        return NULL;
    }
    w->nb = nb;
    w->freq = freq;
    w->gain = 1.0f;
    for (uint32_t i = 0; i < nb; i++)
    {
        w->x[i] = pcm[i] / 32768.0f;
        w->crete = fmaxf(w->crete, fabsf(w->x[i]));
    }
    return w;
}

static void travail_rendre(travail_t *w)
{
    if (!w)
        return;
    for (int i = 0; i < TAILLES; i++)
    {
        fft_rendre(&w->ffts[i]);
        free(w->fenetres[i]);
    }
    void *tout[] = { w->x,     w->y,   w->sortie, w->re,  w->im,       w->flux, w->grave, w->spectre[0], w->spectre[1], w->attaques,
                     w->yr,    w->yi,  w->acc,    w->env,      w->cep,  w->raie,  w->morceaux,   w->red,        w->h,
                     w->note,  w->reperes, w->arriere, w->noyau };
    for (size_t i = 0; i < sizeof tout / sizeof *tout; i++)
        free(tout[i]);
    free(w);
}

static void phase_ajouter(travail_t *w, phase_t p, float poids)
{
    w->phases[w->nb_phases] = p;
    w->poids[w->nb_phases++] = poids;
}

// ---------------------------------------------------------------------------
// Les attaques
//
// Le flux : ce que chaque raie gagne, en logarithme, d'une fenêtre de 16 ms à
// celle de deux pas avant (un pas : 4 ms). Une attaque est un sommet qui
// dépasse nettement ce qui l'entoure, et où le son (ses aigus relevés) gagne
// au moins 3 dB. Sa place exacte se lit dans l'onde.

#define FLUX_PAR_TOUR 64

// Prendre la taille i de celles qu'on a préparées.
static void taille_prendre(travail_t *w, int i)
{
    w->fft = w->ffts[i];
    w->fenetre = w->fenetres[i];
}

// n, puis ses moitiés, nb tailles en tout ; la première est prise.
static bool tailles_preparer(travail_t *w, int n, int nb)
{
    free(w->re);
    free(w->im);
    w->re = reels((size_t)n);
    w->im = reels((size_t)n);
    if (!w->re || !w->im)
        return false;
    for (int t = 0; t < nb; t++, n /= 2)
    {
        free(w->fenetres[t]);
        w->fenetres[t] = reels((size_t)n);
        if (!w->fenetres[t] || !fft_preparer(&w->ffts[t], n))
            return false;
        for (int i = 0; i < n; i++)
            w->fenetres[t][i] = 0.5f - 0.5f * (float)cos(2.0 * M_PI * i / n);
    }
    taille_prendre(w, 0);
    return true;
}

static suite_t ph_flux(travail_t *w)
{
    if (!w->rang)
    {
        int n = puissance_de_deux(w->freq, 16.0);
        w->pas_flux = (int)lround(w->freq / 250.0);
        w->nb_flux = (int)(w->nb / (uint32_t)w->pas_flux) + 1;
        w->flux = reels((size_t)w->nb_flux);
        w->grave = reels((size_t)w->nb_flux);
        w->spectre[0] = reels((size_t)n / 2 + 1);
        w->spectre[1] = reels((size_t)n / 2 + 1);
        w->attaques = calloc((size_t)w->nb_flux + 1, sizeof(attaque_t));
        if (!tailles_preparer(w, n, 1) || !w->flux || !w->grave || !w->spectre[0] || !w->spectre[1] || !w->attaques)
            return ECHEC_MEMOIRE;
    }
    int n = w->fft.n, m = n / 2;
    float echelle = 1000.0f / (0.25f * n * fmaxf(w->crete, 1e-6f));
    for (int k = 0; k < FLUX_PAR_TOUR && w->rang < (uint32_t)w->nb_flux; k += 2, w->rang += 2)
    {
        // Deux fenêtres dans une transformée : l'une réelle, l'autre imaginaire.
        for (int c = 0; c < 2; c++)
        {
            float *t = c ? w->im : w->re;
            int64_t de = (int64_t)(w->rang + (uint32_t)c) * w->pas_flux - m;
            for (int i = 0; i < n; i++)
            {
                int64_t j = de + i;
                t[i] = j >= 0 && j < (int64_t)w->nb ? w->x[j] * w->fenetre[i] : 0.0f;
            }
        }
        fft(&w->fft, w->re, w->im);
        for (int c = 0; c < 2 && w->rang + (uint32_t)c < (uint32_t)w->nb_flux; c++)
        {
            float *avant = w->spectre[c], somme = 0.0f;
            for (int i = 1; i <= m; i++)
            {
                int j = (n - i) & (n - 1);
                float r = c ? w->im[i] + w->im[j] : w->re[i] + w->re[j];
                float g = c ? w->re[j] - w->re[i] : w->im[i] - w->im[j];
                float l = logf(1.0f + echelle * 0.5f * sqrtf(r * r + g * g));
                if (l > avant[i])
                {
                    somme += l - avant[i];
                    // Sans logarithme : ce qu'un charley a de grave n'y compte pas.
                    if (i * w->freq <= 200.0 * n)
                        w->grave[w->rang + (uint32_t)c] += expf(l) - expf(avant[i]);
                }
                avant[i] = l;
            }
            w->flux[w->rang + (uint32_t)c] = somme / m;
        }
    }
    w->fait = (float)w->rang / w->nb_flux;
    return w->rang < (uint32_t)w->nb_flux ? ENCORE : SUIVANTE;
}

// L'énergie du son dérivé (les aigus y pèsent plus) de [de, a[, par trame.
static float energie(const travail_t *w, int64_t de, int64_t a)
{
    if (de < 1)
        de = 1;
    if (a > (int64_t)w->nb)
        a = w->nb;
    float s = 0.0f;
    for (int64_t i = de; i < a; i++)
    {
        float d = w->x[i] - w->x[i - 1];
        s += d * d;
    }
    return a > de ? s / (float)(a - de) : 0.0f;
}

// L'endroit où l'attaque commence, autour de c.
static int64_t debut_attaque(const travail_t *w, int64_t c)
{
    int ms = imax(1, (int)(w->freq / 1000.0)), n = w->fft.n;
    int64_t de = c - n, a = c + n;
    if (de < 0)
        de = 0;
    // La milliseconde la plus forte, puis la première à en avoir le dixième.
    float fort = 0.0f;
    int64_t haut = de;
    for (int64_t t = de; t + ms <= a; t += ms)
    {
        float e = energie(w, t, t + ms);
        if (e > fort)
        {
            fort = e;
            haut = t;
        }
    }
    int64_t t = haut;
    while (t - ms >= de && energie(w, t - ms, t) > 0.1f * fort)
        t -= ms;
    // La trame, dans cette milliseconde ou celle d'avant.
    float d = 0.0f;
    int64_t fin = t + 2 * ms < (int64_t)w->nb ? t + 2 * ms : (int64_t)w->nb, debut = t - ms > 1 ? t - ms : 1;
    for (int64_t i = debut; i < fin; i++)
        d = fmaxf(d, fabsf(w->x[i] - w->x[i - 1]));
    for (int64_t i = debut; i < fin; i++)
        if (fabsf(w->x[i] - w->x[i - 1]) >= 0.25f * d)
            return i;
    return t;
}

static suite_t ph_attaques(travail_t *w)
{
    const float *f = w->flux;
    int large = 25;         // 100 ms de chaque côté
    int dix = (int)(w->freq / 100.0);
    int64_t avant = -1000000;
    w->nb_attaques = 0;
    for (int i = 0; i < w->nb_flux; i++)
    {
        int de = imax(0, i - large), a = imin(w->nb_flux - 1, i + large);
        float moyenne = 0.0f;
        for (int j = de; j <= a; j++)
            moyenne += f[j];
        moyenne /= a - de + 1;
        if (f[i] < 0.12f + 1.5f * moyenne)
            continue;
        bool haut = true;
        for (int j = imax(0, i - 7); j <= imin(w->nb_flux - 1, i + 7) && haut; j++)
            haut = j < i ? f[j] < f[i] : f[j] <= f[i];
        if (!haut)
            continue;
        int64_t t = debut_attaque(w, (int64_t)i * w->pas_flux);
        if (t - avant < 2 * dix)
            continue;
        if (energie(w, t, t + dix) < 2.0f * energie(w, t - dix - dix / 5, t - dix / 5))
            continue;
        w->attaques[w->nb_attaques++] = (attaque_t){ (uint32_t)t, f[i] };
        avant = t;
    }
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Les morceaux, d'une attaque à la suivante
//
// Deux attaques à moins de « serre » trames l'une de l'autre (un flam) restent
// ensemble : le morceau les copie toutes les deux telles quelles. La fenêtre du
// vocodeur : la plus longue qui tient entre l'attaque et la suivante.

static bool morceaux_faire(travail_t *w, uint32_t serre)
{
    double r = (double)w->ny / w->nb;
    free(w->morceaux);
    w->morceaux = calloc((size_t)w->nb_attaques + 2, sizeof(morceau_t));
    if (!w->morceaux)
        return false;
    morceau_t *m = w->morceaux;
    uint32_t derniere = 0;
    *m = (morceau_t){ 0, w->nb, 0, 0, 0 };
    for (int i = 0; i < w->nb_attaques; i++)
    {
        uint32_t p = w->attaques[i].place;
        if (p + serre > w->nb)
            break;
        if (p - derniere < serre)
        {
            m->tenu = p - m->de;    // d'abord : où est la dernière attaque du morceau
            derniere = p;
            continue;
        }
        m->a = p;
        m++;
        derniere = p;
        *m = (morceau_t){ p, w->nb, (uint32_t)(p * r + 0.5), 0, 0 };
    }
    w->nb_morceaux = (int)(m - w->morceaux) + 1;
    m[1] = (morceau_t){ w->nb, w->nb, w->ny, 0, 0 };    // la fin
    w->morceau = 0;
    return true;
}

// Où en est le son quand la sortie en est à t, dans le morceau m : copié au
// début, puis étiré ; jamais à moins de « garde » trames de l'attaque d'après.
static double place_son(const morceau_t *m, double t, double garde)
{
    double d = t - m->vers, fin = m->a - garde, fin_t = m[1].vers - garde;
    if (d < m->tenu)
        return dmin(m->de + d, fin);
    double de = m->de + (double)m->tenu, de_t = m->vers + (double)m->tenu;
    if (fin_t <= de_t || fin <= de)
        return dmin(m->de + d, fin);
    return dmin(de + (t - de_t) * (fin - de) / (fin_t - de_t), fin);
}

// ---------------------------------------------------------------------------
// Le vocodeur

// L'enveloppe du spectre (« true envelope ») : le logarithme du spectre, lissé
// par ses premières quéfrences, puis de nouveau avec ses creux comblés par ce
// lissé, jusqu'à passer par les sommets. w->env[k] : en logarithme.
static void enveloppe(travail_t *w, const float *force, int coupe)
{
    int n = w->fft.n, m = n / 2;
    float *l = w->cep, *e = w->env, *re = w->re, *im = w->im;
    float haut = 0.0f;
    for (int k = 0; k <= m; k++)
        haut = fmaxf(haut, force[k]);
    for (int k = 0; k <= m; k++)
        l[k] = 0.5f * logf(force[k] + haut * 1e-9f + 1e-20f);
    for (int tour = 0; tour < 12; tour++)
    {
        float ecart = 0.0f;
        for (int k = 0; k <= m; k++)
        {
            float v = tour ? fmaxf(l[k], e[k]) : l[k];
            if (tour)
                ecart = fmaxf(ecart, l[k] - e[k]);
            re[k] = v;
            re[(n - k) & (n - 1)] = v;
        }
        if (tour && ecart < 0.23f)      // 2 dB
            break;
        memset(im, 0, (size_t)n * sizeof(float));
        fft(&w->fft, re, im);
        for (int q = 0; q <= m; q++)
        {
            float g = q >= coupe ? 0.0f : 0.75f + 0.25f * (float)cos(M_PI * q / coupe);
            g /= n;
            re[q] *= g;
            if (q && q < m)
                re[n - q] = re[q];
        }
        memset(im, 0, (size_t)n * sizeof(float));
        fft(&w->fft, re, im);
        memcpy(e, re, (size_t)(m + 1) * sizeof(float));
    }
}

// La note qu'a trouvée ph_note à cette trame du son : sa période en trames, ou 0.
static float periode_a(const travail_t *w, double place)
{
    if (!w->note || w->nb_h <= 0)
        return 0.0f;
    int i = (int)lround(place / w->reduit / w->pas_h);
    return w->note[imax(0, imin(w->nb_h - 1, i))];
}

// Une fenêtre du vocodeur, le son pris en c, son spectre laissé dans yr, yi.
static void fenetre_calculer(travail_t *w, int64_t c)
{
    int n = w->fft.n, m = n / 2;
    float *re = w->re, *im = w->im;
    // Le son en c (réel) et un huitième avant (imaginaire).
    int64_t de = c - m, nb = w->nb;
    for (int i = 0; i < n; i++)
    {
        int64_t j = de + i, l = j - w->hop;
        re[i] = j >= 0 && j < nb ? w->x[j] * w->fenetre[i] : 0.0f;
        im[i] = l >= 0 && l < nb ? w->x[l] * w->fenetre[i] : 0.0f;
    }
    fft(&w->fft, re, im);

    // Séparés : X, le son en c ; B, celui d'avant. Rangés après le logarithme de l'enveloppe.
    float *xr = w->cep + n, *xi = xr + m + 1, *br = xi + m + 1, *bi = br + m + 1, *force = bi + m + 1;
    for (int k = 0; k <= m; k++)
    {
        int j = (n - k) & (n - 1);
        xr[k] = 0.5f * (re[k] + re[j]);
        xi[k] = 0.5f * (im[k] - im[j]);
        br[k] = 0.5f * (im[k] + im[j]);
        bi[k] = 0.5f * (re[j] - re[k]);
        force[k] = xr[k] * xr[k] + xi[k] * xi[k];
    }

    bool neuf = w->neuf;
    w->neuf = false;
    // Chaque sommet emmène ce qui l'entoure, jusqu'au creux d'avec le suivant.
    int k = 0, de_k = 0;
    while (de_k <= m)
    {
        int p = -1;
        for (; k <= m && p < 0; k++)
            if ((k < 1 || force[k] > force[k - 1]) && (k < 2 || force[k] > force[k - 2]) &&
                (k >= m || force[k] >= force[k + 1]) && (k >= m - 1 || force[k] >= force[k + 2]))
                p = k;
        int fin = m + 1;
        if (p >= 0)
        {
            // Le sommet suivant, et le creux entre les deux.
            int q = p + 1, creux = p + 1;
            for (; q <= m; q++)
            {
                if (force[q] < force[imin(creux, m)])
                    creux = q;
                if (force[q] > force[q - 1] && (q < 2 || force[q] > force[q - 2]) &&
                    (q >= m || force[q] >= force[q + 1]) && (q >= m - 1 || force[q] >= force[q + 2]))
                    break;
            }
            if (q <= m)
                fin = creux;
            k = q;
        }
        else
            p = de_k;
        // La phase sortie avance de ce que le son avance ; à la première fenêtre, c'est la sienne.
        float r = w->yr[p] * br[p] + w->yi[p] * bi[p], i = w->yi[p] * br[p] - w->yr[p] * bi[p];
        float g = r * r + i * i;
        if (g > 1e-30f && !neuf)
        {
            g = 1.0f / sqrtf(g);
            r *= g;
            i *= g;
        }
        else
        {
            r = 1.0f;
            i = 0.0f;
        }
        if (fin <= de_k)
            fin = de_k + 1;
        for (int j = de_k; j < fin; j++)
        {
            w->yr[j] = xr[j] * r - xi[j] * i;
            w->yi[j] = xr[j] * i + xi[j] * r;
            w->raie[j] = p;
        }
        de_k = fin;
    }

    // Le timbre : une raie qui ira de k à k × hausse prend déjà la force que
    // l'enveloppe a là-bas ; la fenêtre garde son énergie.
    float *gain = force;        // il a servi
    bool filtrer = false;
    if (w->hausse != 1.0)
    {
        double limite = m / w->hausse;
        filtrer = w->hausse > 1.0 || w->timbre;
        if (w->timbre)
        {
            float p = periode_a(w, (double)c);
            double coupe = p > 0.0f ? 0.6 * p : 0.0015 * w->freq;
            coupe = dmax(0.001 * w->freq, dmin(0.004 * w->freq, coupe));
            enveloppe(w, force, (int)coupe);
        }
        double avant = 0.0, apres = 0.0;
        for (int k = 0; k <= m; k++)
        {
            float e = xr[k] * xr[k] + xi[k] * xi[k], g = 1.0f;
            if (k > limite)
                g = 0.0f;       // au-delà de ce que la lecture peut porter
            else if (w->timbre)
            {
                // D'un bloc autour de chaque sommet : une pente sous une raie la déformerait.
                int p = w->raie[k];
                double v = dmin(p * w->hausse, m);
                int j = imin((int)v, m - 1);
                float l = w->env[j] + (float)(v - j) * (w->env[j + 1] - w->env[j]) - w->env[p];
                g = expf(l > 4.0f ? 4.0f : (l < -4.0f ? -4.0f : l));
            }
            if (g > 0.0f)
            {
                avant += e;
                apres += e * g * g;
            }
            gain[k] = g;
        }
        if (w->timbre && apres > 1e-20)
        {
            float juste = (float)sqrt(avant / apres);
            for (int k = 0; k <= m; k++)
                gain[k] *= juste;
        }
    }

    // Le retour : la partie réelle seule, l'inverse par re et im échangés.
    for (int k = 0; k <= m; k++)
    {
        float g = filtrer ? gain[k] : 1.0f, r = w->yr[k] * g, i = w->yi[k] * g;
        if (k == 0 || k == m)
            i = 0.0f;
        re[k] = r;
        im[k] = i;
        if (k && k < m)
        {
            re[n - k] = r;
            im[n - k] = -i;
        }
    }
    fft(&w->fft, im, re);
    float norme = 1.0f / (n * 0.375f * HOP_FENETRES);
    for (int i = 0; i < n; i++)
        w->acc[i] += re[i] * w->fenetre[i] * norme;
}

#define MS_FENETRE 125.0    // un accord grave : ses notes ne se confondent pas
#define MS_VOIX    62.6     // une voix seule : elle bouge plus vite

static suite_t ph_etirer(travail_t *w)
{
    if (!w->rang)
    {
        int n = puissance_de_deux(w->freq, w->timbre ? MS_VOIX : MS_FENETRE);
        free(w->y);
        w->y = reels(w->ny);
        w->yr = reels((size_t)n / 2 + 1);
        w->yi = reels((size_t)n / 2 + 1);
        w->acc = reels((size_t)n);
        w->env = reels((size_t)n / 2 + 2);
        w->raie = calloc((size_t)n / 2 + 1, sizeof(int));
        w->cep = reels((size_t)n * 4 + 8);      // le logarithme, puis cinq demi-spectres
        if (!tailles_preparer(w, n, TAILLES) || !w->y || !w->yr || !w->yi || !w->acc || !w->env || !w->raie || !w->cep ||
            !morceaux_faire(w, (uint32_t)n >> (TAILLES - 1)))
            return ECHEC_MEMOIRE;
        for (int i = 0; i < w->nb_morceaux; i++)
        {
            morceau_t *s = &w->morceaux[i];
            uint32_t libre = s->a - s->de - s->tenu;
            while (s->taille < TAILLES - 1 && (uint32_t)n >> s->taille > libre)
                s->taille++;
            s->tenu += (uint32_t)n >> (s->taille + 1);
        }
        w->rang = 1;
        w->t = INT64_MIN;
    }
    int fondu = (int)(w->freq * 0.003);
    for (int tour = 0; tour < (w->timbre ? 4 : 16); tour++)
    {
        const morceau_t *s = &w->morceaux[w->morceau];
        int64_t vers = s->vers, fin = s[1].vers, entree = s->vers ? vers - fondu : vers;
        bool dernier = w->morceau == w->nb_morceaux - 1;
        if (w->t == INT64_MIN)
            taille_prendre(w, s->taille);
        int n = w->fft.n, m = n / 2;
        w->hop = n / HOP_FENETRES;
        if (w->t == INT64_MIN)
        {
            w->t = entree - m;
            w->neuf = true;
            memset(w->acc, 0, (size_t)n * sizeof(float));
        }
        fenetre_calculer(w, llround(place_son(s, (double)w->t, m)));
        // Le premier huitième est fini : il sort, fondu d'un morceau à l'autre.
        for (int i = 0; i < w->hop; i++)
        {
            int64_t j = w->t - m + i;
            if (j < entree || j >= fin || j < 0)
                continue;
            float g = 1.0f;
            if (j < vers)
                g = (float)(j - entree + 0.5) / fondu;
            if (!dernier && j >= fin - fondu)
                g *= (float)(fin - j - 0.5) / fondu;
            w->y[j] += g * w->acc[i];
        }
        memmove(w->acc, w->acc + w->hop, (size_t)(n - w->hop) * sizeof(float));
        memset(w->acc + n - w->hop, 0, (size_t)w->hop * sizeof(float));
        w->t += w->hop;
        w->fait = (float)dmax(0.0, dmin(1.0, (double)(w->t - m) / w->ny));
        if (w->t - m >= fin)
        {
            w->t = INT64_MIN;
            if (++w->morceau == w->nb_morceaux)
                return SUIVANTE;
        }
    }
    return ENCORE;
}

// ---------------------------------------------------------------------------
// Lire plus ou moins vite : un sinus cardinal sous une fenêtre de Kaiser

#define NOYAU_LOBES 32
#define NOYAU_FIN   512
#define NOYAU_COUPE 0.92        // de la moitié de la plus basse des deux fréquences

static double bessel(double x)
{
    double s = 1.0, t = 1.0;
    for (int k = 1; k < 40; k++)
    {
        t *= (x / (2 * k)) * (x / (2 * k));
        s += t;
    }
    return s;
}

static suite_t ph_lire(travail_t *w)
{
    static const int TAILLE = NOYAU_LOBES * NOYAU_FIN;
    if (!w->rang)
    {
        w->noyau = reels((size_t)TAILLE + 2);
        // La sortie prend la place du son, dont plus personne n'a besoin.
        float *s = reels(w->lire_nb);
        if (!w->noyau || !s)
        {
            free(s);
            return ECHEC_MEMOIRE;
        }
        for (int i = 0; i <= TAILLE; i++)
        {
            double t = (double)i / NOYAU_FIN, u = t / NOYAU_LOBES, c = M_PI * NOYAU_COUPE * t;
            w->noyau[i] = (float)((i ? sin(c) / (M_PI * t) : NOYAU_COUPE) * bessel(8.5 * sqrt(1.0 - u * u)) / bessel(8.5));
        }
        free(w->x);
        w->x = s;
    }
    double echelle = w->lire_pas > 1.0 ? 1.0 / w->lire_pas : 1.0, demi = NOYAU_LOBES / echelle;
    float par_trame = (float)(echelle * NOYAU_FIN);
    uint32_t fin = w->lire_nb - w->rang < 4096 ? w->lire_nb : w->rang + 4096;
    for (uint32_t i = w->rang; i < fin; i++)
    {
        double p = i * w->lire_pas;
        int64_t de = (int64_t)ceil(p - demi), a = (int64_t)floor(p + demi);
        if (de < 0)
            de = 0;
        if (a >= (int64_t)w->ny)
            a = (int64_t)w->ny - 1;
        float s = 0.0f;
        for (int64_t j = de; j <= a; j++)
        {
            float u = fabsf((float)(j - p)) * par_trame;
            int k = (int)u;
            if (k >= TAILLE)
                continue;
            float n0 = w->noyau[k];
            s += w->y[j] * (n0 + (u - k) * (w->noyau[k + 1] - n0));
        }
        w->x[i] = s * (float)echelle;
    }
    w->rang = fin;
    w->fait = (float)fin / w->lire_nb;
    if (fin < w->lire_nb)
        return ENCORE;
    free(w->y);
    w->y = w->x;
    w->x = NULL;
    w->ny = w->lire_nb;
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// La hauteur, tous les 8 ms : YIN (ce qui sépare le son de lui-même décalé),
// quelques périodes candidates par fenêtre, puis le chemin le moins cher d'une
// fenêtre à l'autre : pas de saut d'octave.

#define HAUTEUR_MIN 60.0        // Hz
#define HAUTEUR_MAX 1000.0
#define COUT_SANS   0.30f       // ce que coûte « pas de note »
#define COUT_PASSER 0.15f       // d'une note à pas de note
#define COUT_SAUT   0.60f       // par octave d'une fenêtre à l'autre

static suite_t ph_hauteur(travail_t *w)
{
    if (!w->rang)
    {
        // Vers 16 kHz : une moyenne en triangle suffit, on ne cherche que le grave.
        w->reduit = imax(1, (int)lround(w->freq / 16364.0));
        w->nb_red = w->nb / (uint32_t)w->reduit;
        double f = w->freq / w->reduit;
        w->tau_max = (int)(f / HAUTEUR_MIN) + 1;
        w->pas_h = (int)lround(f * 0.008);
        w->nb_h = (int)(w->nb_red / (uint32_t)w->pas_h) + 1;
        w->red = reels(w->nb_red);
        w->h = calloc((size_t)w->nb_h, sizeof(hauteur_t));
        w->note = reels((size_t)w->nb_h);
        if (!w->red || !w->h || !w->note)
            return ECHEC_MEMOIRE;
        int d = w->reduit;
        for (uint32_t i = 0; i < w->nb_red; i++)
        {
            float s = 0.0f;
            for (int k = 1 - d; k < d; k++)
            {
                int64_t j = (int64_t)i * d + k;
                if (j >= 0 && j < (int64_t)w->nb)
                    s += w->x[j] * (float)(d - abs(k));
            }
            w->red[i] = s / (float)(d * d);
        }
    }
    int T = w->tau_max, large = T + T / 2;
    float d[1024];
    float x[4096];
    if (T > 1000)
        return SUIVANTE;
    int tau_min = imax(3, (int)(w->freq / w->reduit / HAUTEUR_MAX));
    for (int k = 0; k < 24 && w->rang < (uint32_t)w->nb_h; k++, w->rang++)
    {
        hauteur_t *h = &w->h[w->rang];
        int64_t de = (int64_t)w->rang * w->pas_h - (large + T) / 2;
        for (int i = 0; i < large + T + 1; i++)
            x[i] = de + i >= 0 && de + i < (int64_t)w->nb_red ? w->red[de + i] : 0.0f;
        float e = 0.0f;
        for (int i = 0; i < large + T; i++)
            e += x[i] * x[i];
        h->force = sqrtf(e / (large + T));
        if (h->force < 1e-5f)
            continue;
        d[0] = 1.0f;
        float cumul = 0.0f;
        for (int t = 1; t <= T; t++)
        {
            float s = 0.0f;
            for (int i = 0; i < large; i++)
            {
                float v = x[i] - x[i + t];
                s += v * v;
            }
            cumul += s;
            d[t] = cumul > 0.0f ? s * t / cumul : 1.0f;
        }
        for (int t = tau_min; t < T; t++)
        {
            if (d[t] > 0.6f || d[t] > d[t - 1] || d[t] >= d[t + 1])
                continue;
            float s = sommet(d[t - 1], d[t], d[t + 1]);
            float c = fmaxf(0.0f, d[t] - 0.25f * (d[t - 1] - d[t + 1]) * s) + 0.03f * log2f((float)t / tau_min);
            // Rangé parmi les moins chers.
            int j = CANDIDATS;
            while (j > 0 && (h->periode[j - 1] == 0.0f || h->cout[j - 1] > c))
                j--;
            if (j == CANDIDATS)
                continue;
            for (int i = CANDIDATS - 1; i > j; i--)
            {
                h->periode[i] = h->periode[i - 1];
                h->cout[i] = h->cout[i - 1];
            }
            h->periode[j] = t + s;
            h->cout[j] = c;
        }
    }
    w->fait = (float)w->rang / w->nb_h;
    return w->rang < (uint32_t)w->nb_h ? ENCORE : SUIVANTE;
}

static suite_t ph_note(travail_t *w)
{
    int n = w->nb_h, notes = 0, sonnent = 0;
    uint8_t *venu = calloc((size_t)n * (CANDIDATS + 1), 1);
    if (!venu)
        return ECHEC_MEMOIRE;
    float fort = 0.0f, total[CANDIDATS + 1] = { 0 };
    for (int i = 0; i < n; i++)
        fort = fmaxf(fort, w->h[i].force);
    for (int i = 0; i < n; i++)
    {
        const hauteur_t *h = &w->h[i], *g = i ? h - 1 : NULL;
        float neuf[CANDIDATS + 1];
        for (int c = 0; c <= CANDIDATS; c++)
        {
            // Le dernier état : pas de note.
            bool sans = c == CANDIDATS;
            float ici = sans ? COUT_SANS : (h->periode[c] > 0.0f && h->force > 0.003f * fort ? h->cout[c] : 1e6f);
            float mieux = 1e30f;
            int d_ou = 0;
            for (int p = 0; p <= CANDIDATS && g; p++)
            {
                float passer = 0.0f;
                if ((p == CANDIDATS) != sans)
                    passer = COUT_PASSER;
                else if (!sans)
                    passer = g->periode[p] > 0.0f && h->periode[c] > 0.0f
                                 ? COUT_SAUT * fabsf(log2f(h->periode[c] / g->periode[p]))
                                 : 0.0f;
                if (total[p] + passer < mieux)
                {
                    mieux = total[p] + passer;
                    d_ou = p;
                }
            }
            neuf[c] = ici + (g ? mieux : 0.0f);
            venu[i * (CANDIDATS + 1) + c] = (uint8_t)d_ou;
        }
        memcpy(total, neuf, sizeof total);
    }
    int c = 0;
    for (int k = 1; k <= CANDIDATS; k++)
        if (total[k] < total[c])
            c = k;
    for (int i = n - 1; i >= 0; i--)
    {
        w->note[i] = c < CANDIDATS ? w->h[i].periode[c] * w->reduit : 0.0f;
        if (w->h[i].force > 0.03f * fort)
        {
            sonnent++;
            notes += c < CANDIDATS;
        }
        c = venu[i * (CANDIDATS + 1) + c];
    }
    free(venu);
    free(w->h);
    w->h = NULL;
    free(w->red);
    w->red = NULL;
    w->part_note = sonnent ? 100 * notes / sonnent : 0;
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Les repères : un par période là où il y a une note, à la même place dans
// chacune ; ailleurs, un tous les 5 ms.

static bool repere_ajouter(repere_t **t, int *nb, int *place, double p, double periode, bool note)
{
    if (*nb == *place)
    {
        int neuve = *place ? *place * 2 : 1024;
        repere_t *u = realloc(*t, (size_t)neuve * sizeof(repere_t));
        if (!u)
            return false;
        *t = u;
        *place = neuve;
    }
    (*t)[(*nb)++] = (repere_t){ p, (float)periode, note };
    return true;
}

// Combler sans note jusqu'à « a », exclu.
static bool reperes_combler(travail_t *w, double a)
{
    double pas = w->freq * 0.005, de = w->nb_reperes ? w->reperes[w->nb_reperes - 1].place : 0.0;
    if (!w->nb_reperes)
    {
        if (a < 0.5 * pas)
            return true;
        if (!repere_ajouter(&w->reperes, &w->nb_reperes, &w->place_reperes, 0.0, pas, false))
            return false;
    }
    int n = (int)lround((a - de) / pas);
    for (int i = 1; i < n; i++)
        if (!repere_ajouter(&w->reperes, &w->nb_reperes, &w->place_reperes, de + i * (a - de) / n, (a - de) / n, false))
            return false;
    return true;
}

// La période d'après p (sens 1) ou d'avant (−1) : là où le son ressemble le
// plus à ce qu'il est autour de p.
static double repere_suivant(const travail_t *w, double p, float periode, int sens)
{
    int large = (int)(periode * 0.5f) + 1, jeu = imax(1, (int)(periode * 0.12f));
    int64_t c = llround(p), v = llround(p + sens * (double)periode), nb = w->nb;
    float s[2 * 256 + 3];
    jeu = imin(jeu, 255);
    if (c - large < 0 || c + large >= nb || v - large - jeu - 1 < 0 || v + large + jeu + 1 >= nb)
        return p + sens * (double)periode;
    int haut = 0;
    for (int d = -jeu - 1; d <= jeu + 1; d++)
    {
        float xy = 0.0f, yy = 1e-12f;
        for (int i = -large; i <= large; i++)
        {
            float y = w->x[v + d + i];
            xy += w->x[c + i] * y;
            yy += y * y;
        }
        s[d + jeu + 1] = xy / sqrtf(yy);
        if (d > -jeu - 1 && d < jeu + 1 && (s[d + jeu + 1] > s[haut] || haut == 0))
            haut = d + jeu + 1;
    }
    if (haut <= 1 || haut >= 2 * jeu + 1)      // au bord : il ne se ressemble pas
        return p + sens * (double)periode;
    return (double)(v + haut - jeu - 1) + sommet(s[haut - 1], s[haut], s[haut + 1]) + (p - c);
}

static suite_t ph_reperes(travail_t *w)
{
    double par_fenetre = (double)w->pas_h * w->reduit;
    if (!w->rang)
    {
        w->rang = 1;
        w->course_a = 0;
        w->sens = 0;
    }
    for (int tour = 0; tour < 64; tour++)
    {
        if (w->sens == 0)
        {
            int i = w->course_a;
            while (i < w->nb_h && w->note[i] == 0.0f)
                i++;
            if (i == w->nb_h)
            {
                if (!reperes_combler(w, w->nb) ||
                    !repere_ajouter(&w->reperes, &w->nb_reperes, &w->place_reperes, w->nb, w->freq * 0.005, false))
                    return ECHEC_MEMOIRE;
                return SUIVANTE;
            }
            w->course_de = i;
            while (i < w->nb_h && w->note[i] > 0.0f)
                i++;
            w->course_a = i;
            // Le point le plus fort de la course : le cœur d'une impulsion.
            int64_t de = (int64_t)dmax(0.0, (w->course_de - 0.5) * par_fenetre),
                    a = (int64_t)dmin((double)w->nb, (w->course_a - 0.5) * par_fenetre), haut = de;
            for (int64_t j = de; j < a; j++)
                if (fabsf(w->x[j]) > fabsf(w->x[haut]))
                    haut = j;
            w->curseur = (double)haut;
            w->nb_arriere = 0;
            if (!repere_ajouter(&w->arriere, &w->nb_arriere, &w->place_arriere, w->curseur, periode_a(w, w->curseur), true))
                return ECHEC_MEMOIRE;
            w->sens = -1;
        }
        float periode = periode_a(w, w->curseur);
        if (periode <= 0.0f)
            periode = w->sens < 0 ? w->note[w->course_de] : w->note[w->course_a - 1];
        double p = repere_suivant(w, w->curseur, periode, w->sens);
        if (w->sens < 0)
        {
            double avant = w->nb_reperes ? w->reperes[w->nb_reperes - 1].place + 0.7 * periode : 0.0;
            if (p >= avant && p >= (w->course_de - 0.5) * par_fenetre)
            {
                if (!repere_ajouter(&w->arriere, &w->nb_arriere, &w->place_arriere, p, periode, true))
                    return ECHEC_MEMOIRE;
                w->curseur = p;
                continue;
            }
            if (!reperes_combler(w, w->arriere[w->nb_arriere - 1].place))
                return ECHEC_MEMOIRE;
            for (int i = w->nb_arriere - 1; i >= 0; i--)
                if (!w->nb_reperes || w->arriere[i].place > w->reperes[w->nb_reperes - 1].place + 1.0)
                    if (!repere_ajouter(&w->reperes, &w->nb_reperes, &w->place_reperes, w->arriere[i].place,
                                        w->arriere[i].periode, true))
                        return ECHEC_MEMOIRE;
            w->curseur = w->arriere[0].place;
            w->sens = 1;
        }
        else if (p < w->nb && p < (w->course_a - 0.5) * par_fenetre)
        {
            if (!repere_ajouter(&w->reperes, &w->nb_reperes, &w->place_reperes, p, periode, true))
                return ECHEC_MEMOIRE;
            w->curseur = p;
        }
        else
            w->sens = 0;
        w->fait = (float)dmin(1.0, w->curseur / w->nb);
    }
    return ENCORE;
}

// ---------------------------------------------------------------------------
// Les grains (TD-PSOLA) : dans la sortie, un grain par période voulue ; chacun
// est le son autour du repère où l'on en est, sous une fenêtre qui va du
// repère d'avant à celui d'après. À ses propres périodes, le son se retrouve.

#define GRAIN_PRISE 8       // trames de chaque côté pour lire entre deux trames

static suite_t ph_grains(travail_t *w)
{
    if (!w->rang)
    {
        free(w->y);
        w->y = reels(w->ny);
        uint32_t tenu = (uint32_t)(w->freq * 0.020);
        if (!w->y || !morceaux_faire(w, 2 * tenu))
            return ECHEC_MEMOIRE;
        for (int i = 0; i < w->nb_morceaux; i++)
            w->morceaux[i].tenu += tenu;
        w->rang = 1;
        w->grain_avant = -1;
        w->sortie_t = w->reperes[0].place;
    }
    const repere_t *r = w->reperes;
    int nb = w->nb_reperes;
    for (int tour = 0; tour < 32; tour++)
    {
        double t = w->sortie_t;
        while (w->morceau < w->nb_morceaux - 1 && t >= w->morceaux[w->morceau + 1].vers)
            w->morceau++;
        double p = place_son(&w->morceaux[w->morceau], t, 0.0);
        while (w->grain < nb - 1 && fabs(r[w->grain + 1].place - p) <= fabs(r[w->grain].place - p))
            w->grain++;
        while (w->grain > 0 && fabs(r[w->grain - 1].place - p) < fabs(r[w->grain].place - p))
            w->grain--;
        int g = w->grain;
        double gauche = g ? r[g].place - r[g - 1].place : r[g].periode;
        double droite = g < nb - 1 ? r[g + 1].place - r[g].place : r[g].periode;
        double beta = r[g].note ? w->beta : 1.0;
        float force = (float)(1.0 / sqrt(beta));
        // Du bruit répété bourdonne : un sur deux à rebours.
        w->retourne = !r[g].note && g == w->grain_avant && !w->retourne;
        w->grain_avant = g;

        // Entre deux trames, toujours du même écart : un noyau par grain.
        int sens = w->retourne ? -1 : 1;
        if (w->retourne)
        {
            double e = gauche;
            gauche = droite;
            droite = e;
        }
        int64_t de = (int64_t)ceil(t - gauche), a = (int64_t)floor(t + droite);
        if (de < 0)
            de = 0;
        if (a >= (int64_t)w->ny)
            a = (int64_t)w->ny - 1;
        double source = r[g].place + sens * (de - t), entier = floor(source), fraction = source - entier;
        float noyau[2 * GRAIN_PRISE];
        float somme = 0.0f;
        for (int k = 0; k < 2 * GRAIN_PRISE; k++)
        {
            double d = k - (GRAIN_PRISE - 1) - fraction, c = cos(0.5 * M_PI * d / GRAIN_PRISE);
            noyau[k] = (float)(fabs(d) < 1e-9 ? 1.0 : (fabs(d) >= GRAIN_PRISE ? 0.0 : sin(M_PI * d) / (M_PI * d) * c * c));
            somme += noyau[k];
        }
        for (int k = 0; k < 2 * GRAIN_PRISE; k++)
            noyau[k] /= somme;
        int64_t j = (int64_t)entier - (GRAIN_PRISE - 1);
        for (int64_t i = de; i <= a; i++, j += sens)
        {
            float s = 0.0f;
            if (j >= 0 && j + 2 * GRAIN_PRISE <= (int64_t)w->nb)
                for (int k = 0; k < 2 * GRAIN_PRISE; k++)
                    s += w->x[j + k] * noyau[k];
            else
                for (int k = 0; k < 2 * GRAIN_PRISE; k++)
                    if (j + k >= 0 && j + k < (int64_t)w->nb)
                        s += w->x[j + k] * noyau[k];
            double d = i - t, u = d < 0.0 ? d / gauche : d / droite;
            w->y[i] += s * force * (float)(0.5 + 0.5 * cos(M_PI * u));
        }
        // Au dernier repère, il n'y a pas de période d'après.
        w->sortie_t += dmax(2.0, (w->retourne ? gauche : droite) / beta);
        w->fait = (float)dmin(1.0, w->sortie_t / w->ny);
        if (w->sortie_t - 2.0 * w->freq / HAUTEUR_MIN > w->ny)
            return SUIVANTE;
    }
    return ENCORE;
}

// Une voix transposée passe à côté de ses formants, ou tombe dessus : elle
// retrouve le niveau qu'elle avait (à 6 dB près au plus).
static suite_t ph_niveau(travail_t *w)
{
    double avant = 0.0, apres = 0.0;
    for (uint32_t i = 0; i < w->nb; i++)
        avant += w->x[i] * w->x[i];
    for (uint32_t i = 0; i < w->ny; i++)
        apres += w->y[i] * w->y[i];
    if (apres > 0.0)
    {
        float g = (float)dmax(0.5, dmin(2.0, sqrt(avant / w->nb / (apres / w->ny))));
        for (uint32_t i = 0; i < w->ny; i++)
            w->y[i] *= g;
    }
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Le tempo
//
// Le flux des attaques comparé à lui-même décalé : un temps est un décalage où
// il se ressemble, à une, deux et quatre fois. Entre un tempo et son double,
// le plus proche de 155 (la grosse caisse, comptée
// à part, dit le plus souvent lequel). Puis la grille des doubles croches est ajustée aux
// attaques, de proche en proche : au millième.

#define BPM_MILIEU 155.0

static float lu_entre(const float *t, int n, double i)
{
    int k = (int)i;
    return k < 0 || k >= n - 1 ? 0.0f : t[k] + (float)(i - k) * (t[k + 1] - t[k]);
}

// Un flux, sa moyenne d'alentour ôtée (200 ms de chaque côté) et un peu lissé,
// dans l ; sa ressemblance avec lui-même décalé de t pas, dans r. e : de
// travail, des zéros.
static void ressemblance(const float *flux, int n, double par_s, float *e, float *l, float *r, int retards)
{
    double cumul = 0.0, moyenne = 0.0;
    int de = 0, a = 0, large = (int)(0.2 * par_s);
    for (int i = 0; i < n; i++)
    {
        for (; a < n && a <= i + large; a++)
            cumul += flux[a];
        for (; de < i - large; de++)
            cumul -= flux[de];
        e[i] = fmaxf(0.0f, flux[i] - (float)(cumul / (a - de)));
    }
    for (int i = 0; i < n; i++)
    {
        for (int k = -2; k <= 2; k++)
            if (i + k >= 0 && i + k < n)
                l[i] += e[i + k] * (float)(3 - abs(k)) / 9.0f;
        moyenne += l[i] / n;
    }
    for (int t = 0; t < retards; t++)
    {
        double s = 0.0;
        for (int i = 0; i + t < n; i++)
            s += (l[i] - moyenne) * (l[i + t] - moyenne);
        r[t] = (float)(s / (n - t));
    }
}

// À quel point « t » pas font un temps : la ressemblance à une, deux, trois et
// quatre fois ; −1 : trop long pour le dire.
static double temps_de(const float *r, int retards, double t, const double part[4])
{
    double s = 0.0, p = 0.0;
    for (int m = 1; m <= 4; m++)
        if (m * t < retards - 1)
        {
            s += part[m - 1] * lu_entre(r, retards, m * t);
            p += part[m - 1];
        }
    return p > 0.0 ? s / p / r[0] : -1.0;
}

static suite_t ph_tempo(travail_t *w)
{
    int n = w->nb_flux;
    double par_s = w->freq / w->pas_flux, duree = w->nb / w->freq;
    double lent = 60.0 / TEMPS_BPM_MIN;
    temps_boucle_t *b = &w->boucle;

    // À défaut : toute la prise, en 1, 2, 4… temps, entre 85 et 170.
    int temps = 1;
    while (temps < 4096 && temps * 60.0 / duree < 85.0)
        temps *= 2;
    *b = (temps_boucle_t){ false, (float)(temps * 60.0 / duree), 0, temps, 0, w->nb, true };

    int retards = imin((int)(4.0 * lent * par_s) + 2, n * 2 / 3);
    // l : le flux de l'attaque ; g : celui de la grosse caisse ; r, s : ce qu'ils
    // se ressemblent, décalés.
    size_t place = (size_t)n * 3 + (size_t)imax(retards, 1) * 2;
    float *e = reels(place), *l = e + n, *g = l + n, *r = g + n, *s = r + imax(retards, 1);
    if (!e)
        return ECHEC_MEMOIRE;
    ressemblance(w->flux, n, par_s, e, l, r, retards);
    memset(e, 0, (size_t)n * sizeof(float));
    ressemblance(w->grave, n, par_s, e, g, s, retards);
    float haut = 0.0f, haut_grave = 0.0f;
    for (int i = 0; i < n; i++)
    {
        haut = fmaxf(haut, l[i]);
        haut_grave = fmaxf(haut_grave, g[i]);
    }
    // Des graves à plus de 40 dB sous la crête : une grosse caisse, peut-être.
    bool caisse = haut_grave > 10.0f && s[0] > 0.0f;

    double T = 0.0, mieux = 0.0, confiance = 0.0;
    // D'abord la famille : ce qui revient, surtout d'une mesure à l'autre.
    static const double FAMILLE[4] = { 1.0, 0.7, 0.3, 1.2 }, OCTAVE[4] = { 2.5, 0.7, 0.3, 0.7 };
    for (double bpm = TEMPS_BPM_MIN; bpm <= TEMPS_BPM_MAX && retards > 1 && r[0] > 1e-9f; bpm *= 1.002)
    {
        double t = 60.0 / bpm, o = log2(bpm / BPM_MILIEU) / 1.1;
        double c = t * par_s > n / 2 ? -1.0 : temps_de(r, retards, t * par_s, FAMILLE);      // deux temps au moins
        double note = c * exp(-0.5 * o * o);
        // Une boucle déjà coupée juste : un nombre entier de mesures.
        double mesures = round(duree / (4.0 * t));
        if (mesures >= 1.0 && fabs(duree - mesures * 4.0 * t) < 0.025)
            note *= 1.3;
        if (note > mieux)
        {
            mieux = note;
            T = t;
        }
    }
    // Puis lequel, de lui, de son double et de sa moitié : celui que marque
    // aussi la grosse caisse.
    double famille = T;
    mieux = 0.0;
    for (int k = -1; k <= 1 && famille > 0.0; k++)
        for (double t = famille * exp2(k) * 0.992; t < famille * exp2(k) * 1.008; t *= 1.001)
        {
            double o = log2(60.0 / t / BPM_MILIEU) / 1.1;
            if (60.0 / t < TEMPS_BPM_MIN || 60.0 / t > TEMPS_BPM_MAX || t * par_s > n / 2)
                continue;
            double c = temps_de(r, retards, t * par_s, OCTAVE);
            if (caisse)
                c = 0.5 * c + 0.5 * temps_de(s, retards, t * par_s, OCTAVE);
            double note = c > 0.0 ? c * sqrt(c) * exp(-0.5 * o * o) : 0.0;
            if (note > mieux)
            {
                mieux = note;
                confiance = c;
                T = t;
            }
        }
    b->confiance = (int)(100.0 * dmax(0.0, dmin(1.0, confiance)));

    if (T > 0.0 && w->nb_attaques >= 3 && b->confiance >= 15)
    {
        // Où tombe le premier temps : là où le flux, de temps en temps, pèse le plus.
        double phase = 0.0, poids = -1.0;
        for (double f = 0.0; f < T * par_s; f += 0.5)
        {
            double p = 0.0;
            for (double i = f; i < n - 1; i += T * par_s)
                p += lu_entre(l, n, i) + (caisse ? lu_entre(g, n, i) * haut / haut_grave : 0.0f);
            if (p > poids * 1.0001)
            {
                poids = p;
                phase = f / par_s;
            }
        }
        // La grille, sur les attaques des huit premiers temps, puis de seize…
        double premiere = w->attaques[0].place / w->freq;
        for (double portee = 8.0 * T;; portee *= 2.0)
        {
            for (int tour = 0; tour < 3; tour++)
            {
                double s = 0, sk = 0, skk = 0, st = 0, skt = 0, q = T / 4.0;
                for (int i = 0; i < w->nb_attaques; i++)
                {
                    double t = w->attaques[i].place / w->freq, k = round((t - phase) / q);
                    if (t > premiere + portee)
                        break;
                    if (fabs(t - phase - k * q) > 0.22 * q)
                        continue;
                    // Un temps compte plus qu'une double croche.
                    double p = w->attaques[i].force * (fmod(fabs(k), 4.0) < 0.5 ? 2.0 : 1.0);
                    s += p;
                    sk += p * k;
                    skk += p * k * k;
                    st += p * t;
                    skt += p * k * t;
                }
                double det = s * skk - sk * sk;
                if (det < 1e-6 * s * s || s <= 0.0)
                    break;
                double neuf = 4.0 * (s * skt - sk * st) / det;
                if (fabs(neuf / T - 1.0) > 0.04)
                    break;
                T = neuf;
                phase = (st - sk * T / 4.0) / s;
            }
            if (premiere + portee > duree)
                break;
        }

        b->trouve = true;
        b->bpm = (float)(60.0 / T);
        double total = duree / T, entier = round(total);
        if (entier >= 1.0 && fabs(total - entier) * T < dmax(0.015, 0.004 * duree))
        {
            b->temps = (int)entier;
        }
        else
        {
            // Le premier temps qui n'est pas avant la prise (à 20 ms près).
            phase -= floor((phase + 0.020) / T) * T;
            phase = dmax(0.0, phase);
            int k = (int)floor((duree - phase + 0.020) / T);
            if (k > 4)
                k -= k % 4;
            b->temps = imax(1, k);
            b->debut = (uint32_t)(phase * w->freq + 0.5);
            b->fin = (uint32_t)dmin(w->nb, (phase + b->temps * T) * w->freq + 0.5);
            b->entiere = false;
        }
    }
    free(e);
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Vers 16 bits : entier, baissé tout entier si une crête dépasse

static suite_t ph_sortir(travail_t *w)
{
    free(w->x);
    w->x = NULL;
    w->sortie = malloc((w->ny ? w->ny : 1) * sizeof(int16_t));
    if (!w->sortie)
        return ECHEC_MEMOIRE;
    float haut = 0.0f;
    for (uint32_t i = 0; i < w->ny; i++)
        haut = fmaxf(haut, fabsf(w->y[i]));
    w->gain = haut * 32768.0f > 32767.0f ? 32767.0f / 32768.0f / haut : 1.0f;
    for (uint32_t i = 0; i < w->ny; i++)
    {
        float v = w->y[i] * w->gain * 32768.0f;
        int s = (int)lrintf(v);
        w->sortie[i] = (int16_t)imax(-32767, imin(32767, s));
    }
    free(w->y);
    w->y = NULL;
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Lancer, avancer

static bool refuser(outil_temps_t *o, temps_etat_t pourquoi)
{
    o->etat = pourquoi;
    return false;
}

// Le début commun à tous ; nb_sortie : 0, rien n'en sort.
static travail_t *lancer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, double nb_sortie, double ms_min)
{
    outil_temps_oublier(o);
    temps_etat_t e = TEMPS_EN_COURS;
    if (!(freq >= 4000.0 && freq <= 192000.0))
        e = TEMPS_HORS_BORNES;
    else if (!pcm || !nb || nb * 1000.0 < ms_min * freq)
        e = TEMPS_TROP_COURT;
    else if (nb > TEMPS_TRAMES_MAX || nb_sortie > TEMPS_TRAMES_MAX)
        e = TEMPS_TROP_LONG;
    else if (!(o->travail = travail_neuf(pcm, nb, freq)))
        e = TEMPS_MEMOIRE;
    o->etat = e;
    if (e != TEMPS_EN_COURS)
        return NULL;
    o->travail->ny = (uint32_t)(nb_sortie + 0.5);
    o->travail->hausse = o->travail->beta = o->travail->lire_pas = 1.0;
    return o->travail;
}

// Rien à changer : le son lui-même.
static bool tel_quel(travail_t *w)
{
    w->y = w->x;
    w->x = NULL;
    w->ny = w->nb;
    phase_ajouter(w, ph_sortir, 1);
    return true;
}

static bool etirer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, double nb_sortie)
{
    travail_t *w = lancer(o, pcm, nb, freq, nb_sortie, TEMPS_MS_MIN);
    if (!w)
        return false;
    if (w->ny == w->nb)
        return tel_quel(w);
    float r = (float)w->ny / w->nb;
    phase_ajouter(w, ph_flux, 1);
    phase_ajouter(w, ph_attaques, 0.1f);
    phase_ajouter(w, ph_etirer, 6 * r);
    phase_ajouter(w, ph_sortir, 0.1f);
    return true;
}

bool outil_etirer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, float pour_cent)
{
    if (!(pour_cent >= TEMPS_ETIRER_MIN && pour_cent <= TEMPS_ETIRER_MAX))
    {
        outil_temps_oublier(o);
        return refuser(o, TEMPS_HORS_BORNES);
    }
    return etirer(o, pcm, nb, freq, floor(nb * (double)pour_cent / 100.0 + 0.5));
}

bool outil_caler(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, int temps, float bpm)
{
    double vers = temps_trames(temps, bpm, freq);
    if (nb && !(vers >= nb * 0.25 && vers <= nb * 4.0))
    {
        outil_temps_oublier(o);
        return refuser(o, TEMPS_HORS_BORNES);
    }
    return etirer(o, pcm, nb, freq, vers);
}

bool outil_transposer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, int centiemes, bool garder_timbre)
{
    if (centiemes < -TEMPS_CENTIEMES_MAX || centiemes > TEMPS_CENTIEMES_MAX)
    {
        outil_temps_oublier(o);
        return refuser(o, TEMPS_HORS_BORNES);
    }
    double hausse = exp2(centiemes / 1200.0);
    travail_t *w = lancer(o, pcm, nb, freq, ceil(nb * hausse), TEMPS_MS_MIN);
    if (!w)
        return false;
    if (!centiemes)
        return tel_quel(w);
    w->hausse = w->lire_pas = hausse;
    w->lire_nb = nb;
    w->timbre = garder_timbre;
    float r = (float)hausse;
    if (garder_timbre)
    {
        phase_ajouter(w, ph_hauteur, 5);
        phase_ajouter(w, ph_note, 0.1f);
    }
    phase_ajouter(w, ph_flux, 1);
    phase_ajouter(w, ph_attaques, 0.1f);
    phase_ajouter(w, ph_etirer, (garder_timbre ? 35 : 6) * r);
    phase_ajouter(w, ph_lire, 3);
    phase_ajouter(w, ph_sortir, 0.1f);
    return true;
}

bool outil_accorder(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, float pour_cent, int centiemes)
{
    if (!(pour_cent >= TEMPS_ETIRER_MIN && pour_cent <= TEMPS_ETIRER_MAX) || centiemes < -TEMPS_CENTIEMES_MAX ||
        centiemes > TEMPS_CENTIEMES_MAX)
    {
        outil_temps_oublier(o);
        return refuser(o, TEMPS_HORS_BORNES);
    }
    travail_t *w = lancer(o, pcm, nb, freq, floor(nb * (double)pour_cent / 100.0 + 0.5), TEMPS_MS_MIN);
    if (!w)
        return false;
    w->beta = exp2(centiemes / 1200.0);
    phase_ajouter(w, ph_flux, 1);
    phase_ajouter(w, ph_attaques, 0.1f);
    phase_ajouter(w, ph_hauteur, 5);
    phase_ajouter(w, ph_note, 0.1f);
    phase_ajouter(w, ph_reperes, 1);
    phase_ajouter(w, ph_grains, 1);
    if (centiemes)
        phase_ajouter(w, ph_niveau, 0.1f);
    phase_ajouter(w, ph_sortir, 0.1f);
    return true;
}

bool outil_tempo(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq)
{
    travail_t *w = lancer(o, pcm, nb, freq, 0.0, TEMPS_MS_MIN);
    if (!w)
        return false;
    phase_ajouter(w, ph_flux, 1);
    phase_ajouter(w, ph_attaques, 0.1f);
    phase_ajouter(w, ph_tempo, 0.1f);
    return true;
}

bool outil_reechantillonner(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double de, double vers)
{
    if (!(vers >= 4000.0 && vers <= 192000.0))
    {
        outil_temps_oublier(o);
        return refuser(o, TEMPS_HORS_BORNES);
    }
    double sortie = de > 0.0 ? dmax(1.0, floor(nb * vers / de + 0.5)) : 0.0;
    travail_t *w = lancer(o, pcm, nb, de, sortie, 0.0);
    if (!w)
        return false;
    if (de == vers)
        return tel_quel(w);
    w->lire_pas = de / vers;
    w->lire_nb = w->ny;
    w->y = w->x;
    w->x = NULL;
    w->ny = nb;
    phase_ajouter(w, ph_lire, 3);
    phase_ajouter(w, ph_sortir, 0.1f);
    return true;
}

bool outil_temps_avancer(outil_temps_t *o)
{
    travail_t *w = o->travail;
    if (o->etat != TEMPS_EN_COURS || !w)
        return false;
    suite_t s = w->phases[w->phase](w);
    if (s == ECHEC_MEMOIRE)
    {
        outil_temps_oublier(o);
        o->etat = TEMPS_MEMOIRE;
        return false;
    }
    if (s == SUIVANTE)
    {
        w->phase++;
        w->rang = 0;
        w->fait = 0.0f;
    }
    float tout = 0.0f, fait = 0.0f;
    for (int i = 0; i < w->nb_phases; i++)
    {
        tout += w->poids[i];
        fait += w->poids[i] * (i < w->phase ? 1.0f : (i == w->phase ? w->fait : 0.0f));
    }
    int avance = (int)(99.0f * fait / tout);
    o->avance = imax(o->avance, avance);
    if (w->phase < w->nb_phases)
        return true;
    o->avance = 100;
    o->gain = w->gain;
    o->part_note = w->part_note;
    o->boucle = w->boucle;
    o->etat = TEMPS_FINI;
    return false;
}

int16_t *outil_temps_prendre(outil_temps_t *o, uint32_t *nb)
{
    if (o->etat != TEMPS_FINI || !o->travail || !o->travail->sortie)
        return NULL;
    int16_t *s = o->travail->sortie;
    o->travail->sortie = NULL;
    if (nb)
        *nb = o->travail->ny;
    return s;
}

void outil_temps_oublier(outil_temps_t *o)
{
    travail_rendre(o->travail);
    memset(o, 0, sizeof *o);
    o->gain = 1.0f;
}

#else // La DS, la 3DS : des refus

static bool absent(outil_temps_t *o)
{
    *o = (outil_temps_t){ .etat = TEMPS_ABSENT, .gain = 1.0f };
    return false;
}

bool outil_etirer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, float pour_cent) { return absent(o); }
bool outil_transposer(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, int centiemes, bool garder_timbre)
{
    return absent(o);
}
bool outil_accorder(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, float pour_cent, int centiemes)
{
    return absent(o);
}
bool outil_tempo(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq) { return absent(o); }
bool outil_caler(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double freq, int temps, float bpm) { return absent(o); }
bool outil_reechantillonner(outil_temps_t *o, const int16_t *pcm, uint32_t nb, double de, double vers) { return absent(o); }
bool outil_temps_avancer(outil_temps_t *o) { return false; }
int16_t *outil_temps_prendre(outil_temps_t *o, uint32_t *nb) { return NULL; }
void outil_temps_oublier(outil_temps_t *o) { *o = (outil_temps_t){ .gain = 1.0f }; }

#endif

bool outil_temps_finir(outil_temps_t *o)
{
    while (outil_temps_avancer(o))
        ;
    return o->etat == TEMPS_FINI;
}
