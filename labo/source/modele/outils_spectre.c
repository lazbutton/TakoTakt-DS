// Les outils du spectre (outils_spectre.h) : nettoyer, étaler, la table
// d'ondes. Une machine forte seulement.
//
// Un travail est une suite de phases ; chacune avance d'un morceau à la fois.
//
//   nettoyer   les niveaux, le silence, la plus basse note, le coupe-bas, le
//              souffle, puis le nettoyage
//   étaler     la nappe
//   cycles     la hauteur, son chemin, les cycles, puis la table

#include "modele/outils_spectre.h"

#include <stddef.h>

#include "coeur/commun.h"

#if MACHINE_FORTE

#include <math.h>
#include <stdlib.h>
#include <string.h>

typedef struct spectre_travail travail_t;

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

#define CANDIDATS 5
#define HAUTEURS_MAX 512

typedef struct
{
    double milieu;                  // de sa fenêtre, en trames
    double puissance;
    int nb;                         // ses candidats
    float periode[CANDIDATS], cout[CANDIDATS];
    float choisie;                  // 0 : pas de note
} hauteur_t;

#define PHASES_MAX 8
#define HARMONIQUES (SPECTRE_CYCLE / 2)     // 1 à 127 servent

typedef struct
{
    float *re, *im;     // le spectre d'une fenêtre
    float *lisse;       // sa puissance, chaque raie avec ses deux voisines
} vue_t;

struct spectre_travail
{
    phase_t phases[PHASES_MAX];
    float poids[PHASES_MAX];    // leur part du temps
    int nb_phases, phase;
    float fait;                 // de la phase en cours, 0 à 1
    uint32_t rang;              // où elle en est ; 0 à son début

    double freq;
    float *x;                   // le son, à ±1
    uint32_t nb;
    float *y;                   // ce qu'on en fait, puis la sortie elle-même (ph_sortir)
    uint32_t ny;
    bool pret;
    float gain, haut;           // haut : la crête

    fft_t fft;
    float *fenetre;             // de Hann
    float *re, *im;             // de travail

    // Nettoyer
    float plancher;             // ce qui reste du souffle (1 : tout)
    int pas;                    // trames par niveau (10 ms)
    int nb_niveaux;
    float *niveaux;             // la puissance de chacun
    float passe_y, passe_x;     // le filtre qui les mesure
    float sonne;                // au-dessus, le niveau est du son
    bool appris, creux;         // creux : pas au début
    uint32_t silence_de, silence_a;
    double souffle, coupe_bas;
    double *somme;              // la puissance moyenne du son, raie par raie
    int nb_somme;
    double b[2][3], a[2][2], z[2][2];   // le coupe-bas : deux cellules
    float *bruit;               // la puissance du souffle, raie par raie
    float *avant;               // ce que la fenêtre d'avant a gardé
    vue_t vues[3];

    // Étaler
    double etendue;             // toute la nappe, même si on n'en rend que le début
    uint32_t alea;

    // La table
    hauteur_t *h;
    int nb_h, nb_notes;
    double *r;                  // l'énergie, de travail
    int cycles, part_note;
    double (*ar)[HARMONIQUES], (*ai)[HARMONIQUES];      // les harmoniques de chaque cycle
};

// ---------------------------------------------------------------------------
// Des outils pour les outils

static inline int imin(int a, int b) { return a < b ? a : b; }
static inline int imax(int a, int b) { return a > b ? a : b; }
static inline double dmin(double a, double b) { return a < b ? a : b; }
static inline double dmax(double a, double b) { return a > b ? a : b; }

static float *reels(size_t n) { return calloc(n ? n : 1, sizeof(float)); }

// Le sommet d'une parabole par trois points : son écart au point du milieu.
static double sommet(double a, double b, double c)
{
    double d = a - 2.0 * b + c;
    if (fabs(d) < 1e-15)
        return 0.0;
    return dmax(-0.5, dmin(0.5, 0.5 * (a - c) / d));
}

static void fft_rendre(fft_t *f)
{
    free(f->cosinus);
    free(f->sinus);
    free(f->place);
    memset(f, 0, sizeof *f);
}

// n : une puissance de deux, 65 536 au plus.
static bool fft_preparer(fft_t *f, int n)
{
    f->cosinus = reels((size_t)n);
    f->sinus = reels((size_t)n);
    f->place = calloc((size_t)n, sizeof(uint16_t));
    if (!f->cosinus || !f->sinus || !f->place)
        return false;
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
    for (int h = 1; h < n; h *= 2)
        for (int i = 0; i < n; i += 2 * h)
            papillons(re + i, im + i, re + i + h, im + i + h, f->cosinus + h, f->sinus + h, h);
}

// La puissance de deux la plus proche de ms millisecondes.
static int puissance_de_deux(double freq, double ms)
{
    int n = 64;
    while (n < 65536 && n * 1.4142 < freq * ms / 1000.0)
        n *= 2;
    return n;
}

// La transformée, sa fenêtre et de quoi travailler.
static bool taille_preparer(travail_t *w, int n)
{
    w->re = reels((size_t)n);
    w->im = reels((size_t)n);
    w->fenetre = reels((size_t)n);
    if (!w->re || !w->im || !w->fenetre || !fft_preparer(&w->fft, n))
        return false;
    for (int i = 0; i < n; i++)
        w->fenetre[i] = 0.5f - 0.5f * (float)cos(2.0 * M_PI * i / n);
    return true;
}

// La fenêtre qui commence à « de » (des zéros hors du son), transformée dans re, im.
static void spectre(const travail_t *w, int64_t de, float *re, float *im)
{
    int n = w->fft.n;
    for (int i = 0; i < n; i++)
    {
        int64_t j = de + i;
        re[i] = j >= 0 && j < (int64_t)w->nb ? w->x[j] * w->fenetre[i] : 0.0f;
        im[i] = 0.0f;
    }
    fft(&w->fft, re, im);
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
        w->x[i] = pcm[i] / 32768.0f;
    return w;
}

static void travail_rendre(travail_t *w)
{
    if (!w)
        return;
    fft_rendre(&w->fft);
    for (int i = 0; i < 3; i++)
    {
        free(w->vues[i].re);
        free(w->vues[i].im);
        free(w->vues[i].lisse);
    }
    void *tout[] = { w->x,     w->y,     w->fenetre, w->re, w->im, w->niveaux, w->somme,
                     w->bruit, w->avant, w->h,       w->r,  w->ar, w->ai };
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
// Nettoyer : où est le silence
//
// Le niveau, tous les 10 ms, sans ce qui est sous 100 Hz (un ronflement
// cacherait le début du son). Le silence du début va de la première trame qui
// n'est pas nulle (un fichier peut commencer par de vrais zéros, où il n'y a
// rien à apprendre) au premier niveau qui dépasse de 6 dB.

#define NIVEAUX_PAR_TOUR 400
#define SILENCE_MIN      10         // en niveaux de 10 ms
#define SILENCE_MAX      200
#define CREUX            25         // la longueur d'un creux, loin du début
#define NUL              3e-10f     // la puissance d'un vrai zéro, à un tiers de trame près

static suite_t ph_niveaux(travail_t *w)
{
    if (!w->rang)
    {
        w->pas = (int)lround(w->freq / 100.0);
        w->nb_niveaux = (int)(w->nb / (uint32_t)w->pas);
        w->niveaux = reels((size_t)w->nb_niveaux);
        if (!w->niveaux)
            return ECHEC_MEMOIRE;
        w->passe_x = w->x[0];
    }
    float a = (float)exp(-2.0 * M_PI * 100.0 / w->freq), y = w->passe_y, x = w->passe_x;
    for (int k = 0; k < NIVEAUX_PAR_TOUR && w->rang < (uint32_t)w->nb_niveaux; k++, w->rang++)
    {
        const float *s = w->x + (size_t)w->rang * (size_t)w->pas;
        float e = 0.0f;
        for (int i = 0; i < w->pas; i++)
        {
            y = a * (y + s[i] - x);
            x = s[i];
            e += y * y;
        }
        w->niveaux[w->rang] = e / w->pas;
    }
    w->passe_y = y;
    w->passe_x = x;
    w->fait = (float)w->rang / w->nb_niveaux;
    return w->rang < (uint32_t)w->nb_niveaux ? ENCORE : SUIVANTE;
}

static int croissant(const void *a, const void *b)
{
    float x = *(const float *)a, y = *(const float *)b;
    return x < y ? -1 : x > y;
}

static suite_t ph_silence(travail_t *w)
{
    const float *p = w->niveaux;
    int n = w->nb_niveaux, d = 0;
    float fort = 0.0f;
    for (int i = 2; i < n; i++)
        fort = fmaxf(fort, (p[i - 2] + p[i - 1] + p[i]) / 3.0f);
    while (d < n && p[d] < NUL)
        d++;
    if (d)
        d++;        // celui où les zéros finissent n'est qu'à moitié plein

    float niveau = 0.0f;
    if (d + SILENCE_MIN <= n)
    {
        float debut[6];
        memcpy(debut, p + d, sizeof debut);
        qsort(debut, 6, sizeof *debut, croissant);
        float ref = 0.5f * (debut[2] + debut[3]);
        int a = d;
        while (a < n && a < d + SILENCE_MAX && p[a] < 4.0f * ref && p[a] > ref / 16.0f)
            a++;
        if (a < n && a < d + SILENCE_MAX)
            a -= 2;         // l'attaque commence avant de se voir
        if (a - d >= SILENCE_MIN && fort > 10.0f * ref)
        {
            w->appris = true;
            w->silence_de = (uint32_t)d * (uint32_t)w->pas;
            w->silence_a = (uint32_t)a * (uint32_t)w->pas;
            niveau = ref;
        }
    }
    // Sinon le creux le plus calme, bien plus bas que le son et bien plat.
    if (!w->appris)
    {
        float mieux = fort / 100.0f;
        for (int i = 0; i + CREUX <= n; i++)
        {
            float s = 0.0f, haut = 0.0f, bas = 1.0f;
            for (int j = i; j < i + CREUX; j++)
            {
                s += p[j];
                haut = fmaxf(haut, p[j]);
                bas = fminf(bas, p[j]);
            }
            s /= CREUX;
            if (s < mieux && haut < 3.0f * s && bas > NUL)
            {
                mieux = niveau = s;
                w->appris = w->creux = true;
                w->silence_de = (uint32_t)i * (uint32_t)w->pas;
                w->silence_a = (uint32_t)(i + CREUX) * (uint32_t)w->pas;
            }
        }
    }
    w->sonne = fmaxf(10.0f * niveau, fort / 1000.0f);

    int taille = puissance_de_deux(w->freq, 62.5), m = taille / 2 + 1;
    w->bruit = reels((size_t)m);
    w->somme = calloc((size_t)m, sizeof(double));
    if (!taille_preparer(w, taille) || !w->bruit || !w->somme)
        return ECHEC_MEMOIRE;
    return SUIVANTE;
}

// La puissance moyenne du silence, raie par raie, dans bruit.
static int apprendre(travail_t *w)
{
    int n = w->fft.n, m = n / 2, nb = 0;
    memset(w->bruit, 0, (size_t)(m + 1) * sizeof(float));
    for (uint32_t de = w->silence_de; de + (uint32_t)n <= w->silence_a; de += (uint32_t)n / 4, nb++)
    {
        spectre(w, de, w->re, w->im);
        for (int k = 0; k <= m; k++)
            w->bruit[k] += w->re[k] * w->re[k] + w->im[k] * w->im[k];
    }
    for (int k = 0; k <= m && nb; k++)
        w->bruit[k] /= nb;
    return nb;
}

// ---------------------------------------------------------------------------
// Le coupe-bas : sous la plus basse note
//
// Le spectre moyen de ce qui sonne ; sa première raie qui dépasse nettement
// le silence et n'est pas 30 dB sous la plus forte est la plus basse note, à
// peu près (en dessous plutôt : une note déborde d'une raie). On coupe à 0,7
// fois elle, entre 20 et 120 Hz : 0,5 dB sur cette raie, 24 dB par octave
// deux fois sous la coupe. En avant puis en arrière : rien ne bouge dans le temps.

#define FENETRES_PAR_TOUR 16
#define TRAMES_PAR_TOUR   65536

static suite_t ph_grave(travail_t *w)
{
    int n = w->fft.n, m = n / 2;
    if (!w->rang && w->appris && !apprendre(w))
        w->appris = false;
    uint32_t nb = w->nb / (uint32_t)m;
    for (int t = 0; t < FENETRES_PAR_TOUR && w->rang < nb; t++, w->rang++)
    {
        int64_t de = (int64_t)w->rang * m - m / 2;
        int niveau = imin(w->nb_niveaux - 1, (int)((w->rang * (uint32_t)m + (uint32_t)m / 2) / (uint32_t)w->pas));
        if (w->niveaux[niveau] < w->sonne)
            continue;
        spectre(w, de, w->re, w->im);
        for (int k = 0; k <= m; k++)
            w->somme[k] += w->re[k] * w->re[k] + w->im[k] * w->im[k];
        w->nb_somme++;
    }
    w->fait = nb ? (float)w->rang / nb : 1.0f;
    if (w->rang < nb)
        return ENCORE;

    double fort = 0.0;
    int basse = 0;
    for (int k = 1; k <= m; k++)
        fort = dmax(fort, w->somme[k]);
    for (int k = 1; k <= m && !basse && fort > 0.0; k++)
        if (w->somme[k] > 1e-3 * fort && (!w->appris || w->somme[k] > 4.0 * w->bruit[k] * w->nb_somme))
            basse = k;
    w->coupe_bas = dmax(20.0, dmin(120.0, 0.7 * basse * w->freq / n));

    // Butterworth du quatrième ordre, en deux cellules.
    static const double Q[2] = { 0.54119610, 1.30656296 };
    double g = tan(M_PI * w->coupe_bas / w->freq);
    for (int i = 0; i < 2; i++)
    {
        double c = 1.0 / (1.0 + g / Q[i] + g * g);
        w->b[i][0] = w->b[i][2] = c;
        w->b[i][1] = -2.0 * c;
        w->a[i][0] = 2.0 * (g * g - 1.0) * c;
        w->a[i][1] = (1.0 - g / Q[i] + g * g) * c;
    }
    return SUIVANTE;
}

static double cellules(travail_t *w, double v)
{
    for (int i = 0; i < 2; i++)
    {
        double s = w->b[i][0] * v + w->z[i][0];
        w->z[i][0] = w->b[i][1] * v - w->a[i][0] * s + w->z[i][1];
        w->z[i][1] = w->b[i][2] * v - w->a[i][1] * s;
        v = s;
    }
    return v;
}

// Comme si la première trame durait depuis toujours : pas de marche au départ.
static void cellules_poser(travail_t *w, double v)
{
    memset(w->z, 0, sizeof w->z);
    w->z[0][0] = -w->b[0][0] * v;
    w->z[0][1] = w->b[0][2] * v;
}

static suite_t ph_couper(travail_t *w)
{
    if (!w->rang)
    {
        w->y = malloc(w->nb * sizeof(float));
        if (!w->y)
            return ECHEC_MEMOIRE;
        w->ny = w->nb;
        cellules_poser(w, w->x[0]);
    }
    for (int k = 0; k < TRAMES_PAR_TOUR && w->rang < 2 * w->nb; k++, w->rang++)
    {
        if (w->rang < w->nb)
        {
            w->y[w->rang] = (float)cellules(w, w->x[w->rang]);
            continue;
        }
        uint32_t i = 2 * w->nb - 1 - w->rang;
        if (w->rang == w->nb)
            cellules_poser(w, w->y[i]);
        // Le grave est ce que le filtre ôte : il en reste autant que du souffle.
        float coupe = (float)cellules(w, w->y[i]);
        w->x[i] = coupe + w->plancher * (w->x[i] - coupe);
    }
    w->fait = 0.5f * w->rang / w->nb;
    return w->rang < 2 * w->nb ? ENCORE : SUIVANTE;
}

// ---------------------------------------------------------------------------
// Le souffle, appris une seconde fois, le grave coupé
//
// Sur un silence court, sa mesure est incertaine : elle se lisse d'autant plus
// sur les raies voisines, sans rien perdre d'une raie qui dépasse (le
// ronflement d'un secteur, un sifflement).

static suite_t ph_souffle(travail_t *w)
{
    int n = w->fft.n, m = n / 2;
    if (w->appris)
    {
        int nb = apprendre(w), large = nb >= 24 ? 0 : (nb >= 12 ? 1 : (nb >= 6 ? 2 : 4));
        double somme = 0.0;
        for (int k = 1; k < m; k++)
            somme += w->bruit[k];
        // Parseval ; une fenêtre de Hann garde 3/8 de la puissance.
        w->souffle = 10.0 * log10(2.0 * somme / ((double)n * n * 0.375) + 1e-12);

        float *lisse = w->re, tenu = 0.0f;
        for (int k = 0; k <= m; k++)
        {
            float s = 0.0f, loin = 0.0f;
            int nb_s = 0, nb_loin = 0;
            for (int j = imax(0, k - 8); j <= imin(m, k + 8); j++)
            {
                loin += w->bruit[j];
                nb_loin++;
                if (abs(j - k) <= large)
                {
                    s += w->bruit[j];
                    nb_s++;
                }
            }
            lisse[k] = fmaxf(w->bruit[k], s / nb_s);
            if (k * w->freq > 300.0 * n)
                tenu = fmaxf(tenu, w->bruit[k] * nb_loin / (loin + 1e-20f));
        }
        // Un creux où une raie sort du reste : une note qui s'éteint, pas du souffle.
        if (w->creux && tenu > 6.0f)
            w->appris = false;
        else
            memcpy(w->bruit, lisse, (size_t)(m + 1) * sizeof(float));
    }
    if (!w->appris)
    {
        w->souffle = 0.0;
        w->silence_de = w->silence_a = 0;
    }
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Le nettoyage
//
// Des fenêtres de 62 ms qui se recouvrent aux trois quarts. Une raie est du
// son si sa puissance, mesurée avec ses voisines et les fenêtres d'avant et
// d'après, dépasse celle du souffle : à moins de trois fois, elle est baissée
// au plancher, toujours le même (rien qui scintille) ; à plus de six, elle
// passe par un filtre de Wiener ; entre deux, l'un se fond dans l'autre. La
// force du son qu'il lui faut vient de la fenêtre d'avant et de celle-ci,
// en deux temps : une attaque ne l'attend pas.

static suite_t ph_nettoyer(travail_t *w)
{
    int n = w->fft.n, m = n / 2, hop = n / 4;
    if (!w->rang)
    {
        if (!w->appris)
        {
            free(w->y);
            w->y = w->x;
            w->x = NULL;
            return SUIVANTE;
        }
        w->avant = reels((size_t)m + 1);
        if (!w->avant)
            return ECHEC_MEMOIRE;
        for (int i = 0; i < 3; i++)
        {
            w->vues[i].re = reels((size_t)n);
            w->vues[i].im = reels((size_t)n);
            w->vues[i].lisse = reels((size_t)m + 1);
            if (!w->vues[i].re || !w->vues[i].im || !w->vues[i].lisse)
                return ECHEC_MEMOIRE;
        }
        memset(w->y, 0, w->ny * sizeof(float));
    }
    // Les fenêtres 0 à nb − 1 ; au tour r, on lit la r et on rend la r − 1.
    uint32_t nb = (w->nb + (uint32_t)hop - 1) / (uint32_t)hop + 3;
    float bas = logf(w->plancher), rendu = 1.0f / (1.5f * n);
    for (int tour = 0; tour < FENETRES_PAR_TOUR / 2 && w->rang <= nb; tour++, w->rang++)
    {
        vue_t *v = &w->vues[w->rang % 3];
        if (w->rang < nb)
        {
            spectre(w, ((int64_t)w->rang - 3) * hop, v->re, v->im);
            float g = 0.0f, ici = v->re[0] * v->re[0] + v->im[0] * v->im[0];
            for (int k = 0; k <= m; k++)
            {
                float d = k < m ? v->re[k + 1] * v->re[k + 1] + v->im[k + 1] * v->im[k + 1] : 0.0f;
                v->lisse[k] = (g + ici + d) / 3.0f;
                g = ici;
                ici = d;
            }
        }
        else
        {
            memset(v->lisse, 0, (size_t)(m + 1) * sizeof(float));
        }
        if (!w->rang)
            continue;

        vue_t *c = &w->vues[(w->rang + 2) % 3];
        const float *l0 = w->vues[(w->rang + 1) % 3].lisse, *l1 = c->lisse, *l2 = v->lisse;
        for (int k = 0; k <= m; k++)
        {
            float b = w->bruit[k] + 1e-20f;
            float r = (l0[k] + l1[k] + l2[k]) / (3.0f * b);
            float son = fmaxf(0.0f, fminf(1.0f, (r - 3.0f) / 3.0f));
            float gamma = (c->re[k] * c->re[k] + c->im[k] * c->im[k]) / b;
            float xi = 0.96f * w->avant[k] / b + 0.04f * fmaxf(gamma - 1.0f, 0.0f);
            float g = xi / (1.0f + xi);
            xi = g * g * gamma;
            g = xi / (1.0f + xi);
            w->avant[k] = g * g * gamma * b;
            g = fmaxf(g, w->plancher);
            if (son <= 0.0f)
                g = w->plancher;
            else if (son < 1.0f)
                g = expf(son * logf(g) + (1.0f - son) * bas);
            c->re[k] *= g;
            c->im[k] *= g;
            if (k && k < m)
            {
                c->re[n - k] *= g;
                c->im[n - k] *= g;
            }
        }
        fft(&w->fft, c->im, c->re);
        int64_t de = ((int64_t)w->rang - 4) * hop;
        for (int i = 0; i < n; i++)
            if (de + i >= 0 && de + i < (int64_t)w->ny)
                w->y[de + i] += c->re[i] * w->fenetre[i] * rendu;
    }
    w->fait = (float)w->rang / (nb + 1);
    return w->rang <= nb ? ENCORE : SUIVANTE;
}

// ---------------------------------------------------------------------------
// Étaler
//
// Une fenêtre d'une demi-seconde avance très lentement dans la prise ; de
// chacune on ne garde que la force des raies, leurs phases sont tirées au
// sort : le son de cet endroit, sans rien qui bouge. La sortie les fond l'une
// dans l'autre à puissance égale (deux tirages n'ont rien de commun).

static suite_t ph_etaler(travail_t *w)
{
    if (!w->rang)
    {
        int n = puissance_de_deux(w->freq, 500.0);
        while ((uint32_t)n > w->nb)
            n /= 2;
        w->y = reels(w->ny);
        if (!w->y || !taille_preparer(w, n))
            return ECHEC_MEMOIRE;
    }
    int n = w->fft.n, m = n / 2;
    uint32_t nb = (w->ny + (uint32_t)m - 1) / (uint32_t)m + 1;
    double u = dmin(1.0, (double)w->rang * m / w->etendue);
    spectre(w, (int64_t)(u * (w->nb - (uint32_t)n) + 0.5), w->re, w->im);
    w->re[0] = w->im[0] = w->re[m] = w->im[m] = 0.0f;
    for (int k = 1; k < m; k++)
    {
        float force = sqrtf(w->re[k] * w->re[k] + w->im[k] * w->im[k]);
        w->alea = w->alea * 1664525u + 1013904223u;
        float phase = (float)(w->alea >> 8) * (float)(2.0 * M_PI / 16777216.0);
        w->re[k] = w->re[n - k] = force * cosf(phase);
        w->im[k] = force * sinf(phase);
        w->im[n - k] = -w->im[k];
    }
    fft(&w->fft, w->im, w->re);
    // La fenêtre de Hann avait pris 3/8 de la puissance ; sa racine, ici, fait
    // que deux voisines en gardent ensemble toujours autant.
    float rendu = (float)(sqrt(8.0 / 3.0) / n);
    int64_t de = ((int64_t)w->rang - 1) * m;
    for (int i = 0; i < n; i++)
        if (de + i >= 0 && de + i < (int64_t)w->ny)
            w->y[de + i] += w->re[i] * sqrtf(w->fenetre[i]) * rendu;
    w->rang++;
    w->fait = (float)w->rang / nb;
    return w->rang < nb ? ENCORE : SUIVANTE;
}

// ---------------------------------------------------------------------------
// La table d'ondes : la hauteur
//
// Tous les 10 ms (ou 512 fois dans la prise, si elle est longue), le son contre
// lui-même décalé, de 40 à 2 000 Hz : chaque sommet est une période possible.
// Un chemin choisit ensuite : le son doit se ressembler, la période la plus
// courte l'emporte à peu près égales, et sauter d'une octave coûte cher.

#define HAUTEUR_MIN 40.0
#define HAUTEUR_MAX 2000.0
#define COUT_SANS   0.5f        // moins ressemblant que cela : pas de note
#define COUT_GRAVE  0.06f       // par octave
#define COUT_SAUT   0.6f        // par octave, d'une fenêtre à l'autre
#define PART_NOTE   10          // en dessous, la prise n'a pas de note

static suite_t ph_hauteur(travail_t *w)
{
    if (!w->rang)
    {
        int n = puissance_de_deux(w->freq, 125.0);
        while ((uint32_t)n > w->nb)
            n /= 2;
        double pas = dmax(w->freq / 100.0, (w->nb - (uint32_t)n) / (HAUTEURS_MAX - 1.0));
        w->nb_h = imin(HAUTEURS_MAX, (int)((w->nb - (uint32_t)n) / pas) + 1);
        w->h = calloc((size_t)w->nb_h, sizeof *w->h);
        w->r = calloc((size_t)n + 1, sizeof *w->r);
        if (!w->h || !w->r || !taille_preparer(w, 2 * n))
            return ECHEC_MEMOIRE;
    }
    int n = w->fft.n / 2;
    hauteur_t *h = &w->h[w->rang];
    uint32_t de = w->nb_h > 1 ? (uint32_t)((double)(w->nb - (uint32_t)n) * w->rang / (w->nb_h - 1)) : (w->nb - (uint32_t)n) / 2;
    h->milieu = de + 0.5 * n;
    const float *x = w->x + de;
    double moyenne = 0.0;
    for (int i = 0; i < n; i++)
        moyenne += x[i];
    moyenne /= n;
    memset(w->im, 0, 2 * (size_t)n * sizeof(float));
    memset(w->re + n, 0, (size_t)n * sizeof(float));
    w->r[0] = 0.0;
    for (int i = 0; i < n; i++)
    {
        w->re[i] = x[i] - (float)moyenne;
        w->r[i + 1] = w->r[i] + (double)w->re[i] * w->re[i];
    }
    double tout = w->r[n];
    // Son niveau au milieu : c'est là que se prendra un cycle, et une fenêtre
    // longue déborde d'un silence sur le son d'à côté.
    h->puissance = (w->r[n * 5 / 8] - w->r[n * 3 / 8]) / (n / 4);
    if (h->puissance > 1e-9)
    {
        fft(&w->fft, w->re, w->im);
        for (int k = 0; k < 2 * n; k++)
        {
            w->re[k] = w->re[k] * w->re[k] + w->im[k] * w->im[k];
            w->im[k] = 0.0f;
        }
        fft(&w->fft, w->re, w->im);
        // La ressemblance à chaque décalage, de −1 à 1.
        int court = imax(3, (int)(w->freq / HAUTEUR_MAX)), loin = imin((int)(w->freq / HAUTEUR_MIN) + 1, n * 2 / 3);
        for (int t = 0; t <= loin + 1; t++)
        {
            double e = w->r[n - t] + tout - w->r[t];
            w->re[t] = e > 1e-6 * tout ? (float)(2.0 * w->re[t] / (2.0 * n) / e) : 0.0f;
        }
        int t = 1;
        while (t <= loin && w->re[t] > 0.0f)
            t++;
        for (t = imax(t, court); t <= loin; t++)
        {
            if (w->re[t] < 1.0f - COUT_SANS || w->re[t] <= w->re[t - 1] || w->re[t] < w->re[t + 1])
                continue;
            float s = (float)sommet(w->re[t - 1], w->re[t], w->re[t + 1]);
            float haut = w->re[t] - 0.25f * (w->re[t - 1] - w->re[t + 1]) * s;
            float periode = t + s, cout = 1.0f - fminf(1.0f, haut) + COUT_GRAVE * log2f(periode / court);
            int i = h->nb < CANDIDATS ? h->nb++ : CANDIDATS;
            if (i == CANDIDATS && cout >= h->cout[--i])
                continue;
            for (; i > 0 && h->cout[i - 1] > cout; i--)
            {
                h->cout[i] = h->cout[i - 1];
                h->periode[i] = h->periode[i - 1];
            }
            h->cout[i] = cout;
            h->periode[i] = periode;
        }
    }
    w->rang++;
    w->fait = (float)w->rang / w->nb_h;
    return w->rang < (uint32_t)w->nb_h ? ENCORE : SUIVANTE;
}

// Le chemin ; les fenêtres qui serviront se rangent au début de h, sans les
// silences (40 dB sous la plus forte), et, s'il y a une note, seulement celles
// qui l'ont.
static suite_t ph_chemin(travail_t *w)
{
    double fort = 0.0;
    int sonnent = 0, notes = 0;
    for (int i = 0; i < w->nb_h; i++)
        fort = dmax(fort, w->h[i].puissance);
    for (int i = 0; i < w->nb_h; i++)
        if (w->h[i].puissance >= 1e-4 * fort)
        {
            w->h[sonnent] = w->h[i];
            notes += w->h[sonnent++].nb > 0;
        }
    w->part_note = 100 * notes / sonnent;
    if (w->part_note < PART_NOTE || fort <= 1e-9)
    {
        w->part_note = 0;
        w->nb_notes = sonnent;
        return SUIVANTE;
    }
    int n = 0;
    for (int i = 0; i < sonnent; i++)
        if (w->h[i].nb)
            w->h[n++] = w->h[i];
    w->nb_notes = n;

    uint8_t (*venu)[CANDIDATS] = calloc((size_t)n, sizeof *venu);
    if (!venu)
        return ECHEC_MEMOIRE;
    for (int i = 1; i < n; i++)
        for (int c = 0; c < w->h[i].nb; c++)
        {
            float mieux = INFINITY;
            for (int p = 0; p < w->h[i - 1].nb; p++)
            {
                float saut = w->h[i - 1].cout[p] + COUT_SAUT * fabsf(log2f(w->h[i].periode[c] / w->h[i - 1].periode[p]));
                if (saut < mieux)
                {
                    mieux = saut;
                    venu[i][c] = (uint8_t)p;
                }
            }
            w->h[i].cout[c] += mieux;
        }
    int c = 0;
    for (int k = 1; k < w->h[n - 1].nb; k++)
        if (w->h[n - 1].cout[k] < w->h[n - 1].cout[c])
            c = k;
    for (int i = n - 1; i >= 0; c = venu[i--][c])
        w->h[i].choisie = w->h[i].periode[c];
    free(venu);
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Les cycles
//
// Un cycle est l'ensemble des harmoniques de la note à cet endroit, mesurées
// sur quatre périodes sous une fenêtre de Hann (chacune tombe là où les autres
// ne sont rien) et rejouées sur 256 trames : il est périodique par
// construction, rien ne s'y replie. Chaque cycle est tourné pour ressembler
// aux autres ; puis chaque harmonique prend, dans toute la table, la même
// phase, celle qu'elle a en moyenne : de l'un à l'autre, seules leurs forces changent.

// L'harmonique « rang » d'une période autour de « milieu ».
static void harmonique(const travail_t *w, double milieu, double periode, double longueur, double rang, double *re, double *im)
{
    int64_t de = (int64_t)ceil(milieu - longueur / 2), a = (int64_t)floor(milieu + longueur / 2);
    if (de < 0)
        de = 0;
    if (a > (int64_t)w->nb - 1)
        a = (int64_t)w->nb - 1;
    double t = 2.0 * M_PI * rang / periode, c = cos(t * (de - milieu)), s = -sin(t * (de - milieu));
    double cp = cos(t), sp = -sin(t), r = 0.0, m = 0.0, f = 2.0 * M_PI / longueur;
    double hc = cos(f * (de - milieu)), hs = sin(f * (de - milieu)), hcp = cos(f), hsp = sin(f);
    for (int64_t i = de; i <= a; i++)
    {
        double v = w->x[i] * (0.5 + 0.5 * hc), garde = c;
        r += v * c;
        m += v * s;
        c = c * cp - s * sp;
        s = garde * sp + s * cp;
        garde = hc;
        hc = hc * hcp - hs * hsp;
        hs = garde * hsp + hs * hcp;
    }
    *re = r * 4.0 / longueur;
    *im = m * 4.0 / longueur;
}

static double dans(double v, double bord, double nb) { return dmax(bord, dmin(nb - 1.0 - bord, v)); }

static suite_t ph_cycles(travail_t *w)
{
    if (!w->rang)
    {
        w->ar = calloc((size_t)w->cycles, sizeof *w->ar);
        w->ai = calloc((size_t)w->cycles, sizeof *w->ai);
        if (!w->ar || !w->ai)
            return ECHEC_MEMOIRE;
    }
    int i = w->cycles > 1 ? (int)lround((double)w->rang * (w->nb_notes - 1) / (w->cycles - 1)) : (w->nb_notes - 1) / 2;
    double milieu = w->h[i].milieu, periode = w->part_note ? w->h[i].choisie : w->freq * SPECTRE_CYCLE / FREQ_ECH;

    // La période, plus finement : de combien tournent les premières harmoniques
    // en deux périodes, d'un côté à l'autre.
    if (w->part_note && 6.0 * periode < w->nb)
    {
        double m = dans(milieu, 3.0 * periode, w->nb), haut = 0.0, bas = 0.0;
        for (int h = 1; h <= 8 && h < 0.49 * periode; h++)
        {
            double r0, i0, r1, i1;
            harmonique(w, m - periode, periode, 4.0 * periode, h, &r0, &i0);
            harmonique(w, m + periode, periode, 4.0 * periode, h, &r1, &i1);
            double r = r1 * r0 + i1 * i0, s = i1 * r0 - r1 * i0;
            haut += h * hypot(r, s) * atan2(s, r);
            bas += h * (double)h * hypot(r, s);
        }
        // L'angle, en tours d'harmonique 1, sur deux périodes.
        double ecart = bas > 0.0 ? haut / bas / (2.0 * M_PI) / 2.0 : 0.0;
        if (fabs(ecart) < 0.03)
            periode /= 1.0 + ecart;
    }
    double longueur = (4.0 * periode < w->nb ? 4.0 : 2.0) * periode, puissance = 0.0;
    milieu = dans(milieu, longueur / 2, w->nb);
    double *ar = w->ar[w->rang], *ai = w->ai[w->rang];
    for (int h = 1; h < HARMONIQUES && h < 0.49 * periode; h++)
    {
        harmonique(w, milieu, periode, longueur, h, &ar[h], &ai[h]);
        puissance += 0.5 * (ar[h] * ar[h] + ai[h] * ai[h]);
    }
    for (int h = 1; h < HARMONIQUES && puissance > 1e-12; h++)
    {
        ar[h] /= sqrt(puissance);
        ai[h] /= sqrt(puissance);
    }
    w->rang++;
    w->fait = (float)w->rang / w->cycles;
    return w->rang < (uint32_t)w->cycles ? ENCORE : SUIVANTE;
}

#define TOURS 1024      // les rotations essayées
#define CRETE 29204.0   // celle de la table : 1 dB sous le plein

// Tourner un cycle de t (en tours de sa fondamentale).
static void tourner(double *ar, double *ai, double t)
{
    for (int h = 1; h < HARMONIQUES; h++)
    {
        double c = cos(2.0 * M_PI * h * t), s = sin(2.0 * M_PI * h * t), r = ar[h];
        ar[h] = r * c - ai[h] * s;
        ai[h] = r * s + ai[h] * c;
    }
}

static suite_t ph_table(travail_t *w)
{
    double mr[HARMONIQUES] = { 0 }, mi[HARMONIQUES] = { 0 };
    fft_rendre(&w->fft);
    free(w->re);
    free(w->im);
    w->re = reels(TOURS);
    w->im = reels(TOURS);
    w->y = reels(w->ny);
    if (!w->re || !w->im || !w->y || !fft_preparer(&w->fft, TOURS))
        return ECHEC_MEMOIRE;

    // Deux passages : contre ceux d'avant, puis contre tous.
    for (int passage = 0; passage < 2; passage++)
        for (int c = 0; c < w->cycles; c++)
        {
            double *ar = w->ar[c], *ai = w->ai[c];
            if (passage || c)
            {
                memset(w->re, 0, TOURS * sizeof(float));
                memset(w->im, 0, TOURS * sizeof(float));
                for (int h = 1; h < HARMONIQUES; h++)
                {
                    double r = mr[h] - (passage ? ar[h] : 0.0), i = mi[h] - (passage ? ai[h] : 0.0);
                    // Ce cycle par le conjugué des autres ; l'inverse : re et im échangés.
                    w->im[h] = (float)(ar[h] * r + ai[h] * i);
                    w->re[h] = (float)(ai[h] * r - ar[h] * i);
                }
                fft(&w->fft, w->re, w->im);
                int t = 0;
                for (int i = 1; i < TOURS; i++)
                    if (w->im[i] > w->im[t])
                        t = i;
                double tour = t + sommet(w->im[(t + TOURS - 1) % TOURS], w->im[t], w->im[(t + 1) % TOURS]);
                for (int h = 1; h < HARMONIQUES && passage; h++)
                {
                    mr[h] -= ar[h];
                    mi[h] -= ai[h];
                }
                tourner(ar, ai, tour / TOURS);
            }
            for (int h = 1; h < HARMONIQUES; h++)
            {
                mr[h] += ar[h];
                mi[h] += ai[h];
            }
        }

    // La table entière part d'où monte sa fondamentale.
    tourner(mr, mi, (-0.25 * 2.0 * M_PI - atan2(mi[1], mr[1])) / (2.0 * M_PI));
    double haut = 0.0;
    for (int h = 1; h < HARMONIQUES; h++)
    {
        double r = hypot(mr[h], mi[h]);
        mr[h] = r > 0.0 ? mr[h] / r : 1.0;
        mi[h] = r > 0.0 ? mi[h] / r : 0.0;
    }
    for (int c = 0; c < w->cycles; c++)
    {
        double force[HARMONIQUES];
        for (int h = 1; h < HARMONIQUES; h++)
            force[h] = hypot(w->ar[c][h], w->ai[c][h]);
        for (int i = 0; i < SPECTRE_CYCLE; i++)
        {
            double v = 0.0;
            for (int h = 1; h < HARMONIQUES; h++)
            {
                int k = h * i % SPECTRE_CYCLE * (TOURS / SPECTRE_CYCLE);
                // cos et sin d'un tour entier, de la table de la transformée (un demi-tour).
                double signe = k < TOURS / 2 ? 1.0 : -1.0;
                k = TOURS / 2 + k % (TOURS / 2);
                double co = signe * w->fft.cosinus[k], si = -signe * w->fft.sinus[k];
                v += force[h] * (mr[h] * co - mi[h] * si);
            }
            w->y[c * SPECTRE_CYCLE + i] = (float)v;
            haut = dmax(haut, fabs(v));
        }
    }
    for (uint32_t i = 0; i < w->ny && haut > 0.0; i++)
        w->y[i] *= (float)(CRETE / 32768.0 / haut);
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Vers 16 bits : baissé tout entier si une crête dépasse, et sur place (deux
// octets pour quatre : la trame i s'écrit toujours là où tout est déjà lu)

#define SORTIR_PAR_TOUR (1u << 20)

static suite_t ph_sortir(travail_t *w)
{
    uint32_t i = w->rang % w->ny, a = w->ny - i < SORTIR_PAR_TOUR ? w->ny : i + SORTIR_PAR_TOUR;
    bool lire = w->rang < w->ny;
    if (!w->rang)
    {
        free(w->x);
        w->x = NULL;
        w->haut = 0.0f;
    }
    w->rang += a - i;
    w->fait = 0.5f * w->rang / w->ny;
    if (lire)
    {
        for (; i < a; i++)
            w->haut = fmaxf(w->haut, fabsf(w->y[i]));
        w->gain = w->haut * 32768.0f > 32767.0f ? 32767.0f / 32768.0f / w->haut : 1.0f;
        return ENCORE;
    }
    unsigned char *place = (unsigned char *)w->y;
    for (; i < a; i++)
    {
        float v;
        memcpy(&v, place + 4 * (size_t)i, sizeof v);
        int16_t s = (int16_t)imax(-32767, imin(32767, (int)lrintf(v * w->gain * 32768.0f)));
        memcpy(place + 2 * (size_t)i, &s, sizeof s);
    }
    if (w->rang < 2 * w->ny)
        return ENCORE;
    float *serre = realloc(w->y, w->ny * sizeof(int16_t));
    if (serre)
        w->y = serre;
    w->pret = true;
    return SUIVANTE;
}

// ---------------------------------------------------------------------------
// Lancer, avancer

static bool refuser(outil_spectre_t *o, spectre_etat_t pourquoi)
{
    outil_spectre_oublier(o);
    o->etat = pourquoi;
    return false;
}

static travail_t *lancer(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, double nb_sortie)
{
    spectre_etat_t e = SPECTRE_EN_COURS;
    if (!(freq >= 4000.0 && freq <= 192000.0))
        e = SPECTRE_HORS_BORNES;
    else if (!pcm || nb * 1000.0 < SPECTRE_MS_MIN * freq)
        e = SPECTRE_TROP_COURT;
    else if (nb > SPECTRE_TRAMES_MAX || nb_sortie > SPECTRE_TRAMES_MAX)
        e = SPECTRE_TROP_LONG;
    outil_spectre_oublier(o);
    if (e == SPECTRE_EN_COURS && !(o->travail = travail_neuf(pcm, nb, freq)))
        e = SPECTRE_MEMOIRE;
    o->etat = e;
    if (o->travail)
        o->travail->ny = (uint32_t)(nb_sortie + 0.5);
    return o->travail;
}

bool outil_nettoyer(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, int force)
{
    if (force < 0 || force > 100)
        return refuser(o, SPECTRE_HORS_BORNES);
    travail_t *w = lancer(o, pcm, nb, freq, nb);
    if (!w)
        return false;
    if (!force)
    {
        w->y = w->x;
        w->x = NULL;
        phase_ajouter(w, ph_sortir, 1);
        return true;
    }
    w->plancher = (float)pow(10.0, -0.36 * force / 20.0);
    phase_ajouter(w, ph_niveaux, 0.3f);
    phase_ajouter(w, ph_silence, 0.1f);
    phase_ajouter(w, ph_grave, 1);
    phase_ajouter(w, ph_couper, 1);
    phase_ajouter(w, ph_souffle, 0.1f);
    phase_ajouter(w, ph_nettoyer, 5);
    phase_ajouter(w, ph_sortir, 0.1f);
    return true;
}

bool outil_etaler(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, float fois, uint32_t trames, uint32_t graine)
{
    if (!(fois >= SPECTRE_FOIS_MIN && fois <= SPECTRE_FOIS_MAX))
        return refuser(o, SPECTRE_HORS_BORNES);
    double etendue = floor(nb * (double)fois + 0.5);
    travail_t *w = lancer(o, pcm, nb, freq, trames && trames < etendue ? trames : etendue);
    if (!w)
        return false;
    w->etendue = etendue;
    // Deux graines voisines partent loin l'une de l'autre.
    w->alea = (graine + 1u) * 2654435761u;
    w->alea ^= w->alea >> 15;
    w->alea *= 2246822519u;
    w->alea ^= w->alea >> 13;
    phase_ajouter(w, ph_etaler, 20);
    phase_ajouter(w, ph_sortir, 1);
    return true;
}

bool outil_cycles(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, int cycles)
{
    if (cycles < 1 || cycles > SPECTRE_CYCLES_MAX)
        return refuser(o, SPECTRE_HORS_BORNES);
    travail_t *w = lancer(o, pcm, nb, freq, cycles * SPECTRE_CYCLE);
    if (!w)
        return false;
    w->cycles = cycles;
    phase_ajouter(w, ph_hauteur, 5);
    phase_ajouter(w, ph_chemin, 0.1f);
    phase_ajouter(w, ph_cycles, 5);
    phase_ajouter(w, ph_table, 0.5f);
    phase_ajouter(w, ph_sortir, 0.1f);
    return true;
}

bool outil_spectre_avancer(outil_spectre_t *o)
{
    travail_t *w = o->travail;
    if (o->etat != SPECTRE_EN_COURS || !w)
        return false;
    suite_t s = w->phases[w->phase](w);
    if (s == ECHEC_MEMOIRE)
        return refuser(o, SPECTRE_MEMOIRE);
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
    o->avance = imax(o->avance, imin(99, (int)(99.0f * fait / tout)));
    if (w->phase < w->nb_phases)
        return true;
    o->avance = 100;
    o->gain = w->gain;
    o->appris = w->appris;
    o->silence_de = w->silence_de;
    o->silence_a = w->silence_a;
    o->souffle = (float)w->souffle;
    o->coupe_bas = (float)w->coupe_bas;
    o->nb_cycles = w->cycles;
    o->part_note = w->part_note;
    o->etat = SPECTRE_FINI;
    return false;
}

int16_t *outil_spectre_prendre(outil_spectre_t *o, uint32_t *nb)
{
    if (o->etat != SPECTRE_FINI || !o->travail || !o->travail->pret)
        return NULL;
    void *s = o->travail->y;
    o->travail->y = NULL;
    o->travail->pret = false;
    if (nb)
        *nb = o->travail->ny;
    return s;
}

void outil_spectre_oublier(outil_spectre_t *o)
{
    travail_rendre(o->travail);
    memset(o, 0, sizeof *o);
    o->gain = 1.0f;
}

#else // La DS, la 3DS : des refus

static bool absent(outil_spectre_t *o)
{
    *o = (outil_spectre_t){ .etat = SPECTRE_ABSENT, .gain = 1.0f };
    return false;
}

bool outil_nettoyer(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, int force) { return absent(o); }
bool outil_etaler(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, float fois, uint32_t trames, uint32_t graine)
{
    return absent(o);
}
bool outil_cycles(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, int cycles) { return absent(o); }
bool outil_spectre_avancer(outil_spectre_t *o) { return false; }
int16_t *outil_spectre_prendre(outil_spectre_t *o, uint32_t *nb) { return NULL; }
void outil_spectre_oublier(outil_spectre_t *o) { *o = (outil_spectre_t){ .gain = 1.0f }; }

#endif

bool outil_spectre_finir(outil_spectre_t *o)
{
    while (outil_spectre_avancer(o))
        ;
    return o->etat == SPECTRE_FINI;
}
