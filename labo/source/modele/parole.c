// TakoTakt Lab : les mots d'un TALK (fiche T18 ; voir parole.h).
//
// Deux étages. L'oreille (ecoute.h) dit où commencent les syllabes : partout, la DS
// comprise. La voix (« MACHINE_FORTE ») se mesure puis se refait :
//
//   mesurer   la hauteur toutes les 5 ms (à quel retard le son se ressemble, puis le
//             chemin le moins cher d'une mesure à l'autre) ; et une marque par période,
//             chacune calée sur la précédente ;
//   refaire   la voix, une période après l'autre, chacune prise à sa marque et reposée à
//             l'écart de la note voulue (PSOLA) ; ce qui n'est pas la voix, recopié ;
//             l'une et l'autre fondues à chaque passage.
//
// Mesurer ne dépend que de la prise, de START, d'END et de REVERSE : tourner FLATTEN ne
// fait que refaire.

#include "modele/parole.h"

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "modele/ecoute.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

#define NB_MAINS 8                      // R_TALK_HAND et la suite : deux places par numéro

// Une phrase se cuit d'un trait (4 ms pour 2,6 s, 66 pour une minute : plus que l'avance du
// son de l'iPhone) : le son se remplit en route, une fois sur « tous » passages d'une boucle.
// Ce que le synthé lit pendant ce temps est l'autre place, et la cuisson d'avant.
static inline void souffler(int k, int tous)
{
    if (k % tous == tous - 1 && synthe_attente)
        synthe_attente();
}

// ---------------------------------------------------------------------------
// La prise, reconnue à ses échantillons : prise_version avance aussi quand rien n'en a
// changé (la phrase cuite qu'on garde).

static uint32_t empreinte_de(const int16_t *pcm, uint32_t nb)
{
    static struct
    {
        const int16_t *pcm;
        uint32_t nb, version, e;
    } vue;
    if (vue.pcm != pcm || vue.nb != nb || vue.version != prise_version())
    {
        uint32_t h = 2166136261u ^ nb;
        uint32_t mot;
        for (uint32_t i = 0; i + 1 < nb; i += 2)
        {
            memcpy(&mot, pcm + i, sizeof(mot));
            h = (h ^ mot) * 16777619u;
            h ^= h >> 15;
            souffler((int)(i / 2), 2048);       // (huit secondes : 20 ms sur la DS)
        }
        vue.pcm = pcm;
        vue.nb = nb;
        vue.version = prise_version();
        vue.e = h;
    }
    return vue.e;
}

// ---------------------------------------------------------------------------
// Les syllabes, dans la prise

static ecoute_t OREILLE;

// Ce que l'oreille entend d'une phrase, gardé tant qu'elle est la même.
static struct
{
    uint32_t prise, de, a, freq;
    int nb;
    uint32_t ou[PAROLE_MAX];
} ENTENDUES;

static bool deja_entendue(uint32_t prise, uint32_t de, uint32_t a)
{
    return ENTENDUES.nb && ENTENDUES.prise == prise && ENTENDUES.de == de && ENTENDUES.a == a && ENTENDUES.freq == prise_freq();
}

static void entendre(const int16_t *pcm, uint32_t nb, uint32_t de, uint32_t a)
{
    const uint32_t e = empreinte_de(pcm, nb), f = prise_freq();
    if (deja_entendue(e, de, a))
        return;
    ecoute_attaques(&OREILLE, pcm, nb, de, a);
    // Trop près de la fin, ou de la précédente, ce n'en est pas une de plus.
    const uint32_t mini = f / 16;
    uint32_t ou[ECOUTE_ATTAQUES_MAX], force[ECOUTE_ATTAQUES_MAX];
    int n = 0;
    for (int i = 0; i < OREILLE.nb_syllabes; i++)
    {
        const uint32_t la = OREILLE.syllabes[i].ou;
        if (la < de || la + mini > a || (n && la < ou[n - 1] + mini))
            continue;
        ou[n] = la;
        force[n++] = OREILLE.syllabes[i].force;
    }
    for (; n > PAROLE_MAX; n--)
    {
        int faible = 0;
        for (int i = 1; i < n; i++)
            faible = force[i] < force[faible] ? i : faible;
        memmove(ou + faible, ou + faible + 1, (size_t)(n - 1 - faible) * sizeof(ou[0]));
        memmove(force + faible, force + faible + 1, (size_t)(n - 1 - faible) * sizeof(force[0]));
    }
    if (!n)
        ou[n++] = de;
    ENTENDUES.prise = e;
    ENTENDUES.de = de;
    ENTENDUES.a = a;
    ENTENDUES.freq = f;
    ENTENDUES.nb = n;
    memcpy(ENTENDUES.ou, ou, (size_t)n * sizeof(ou[0]));
}

// Les places posées à la main : 0, aucune ; sinon la place plus un.
static int lire_mains(const son_t *s, uint8_t places[PAROLE_MAX])
{
    int n = 0;
    for (int k = 0; k < 2 * NB_MAINS; k++)
    {
        const int v = son_lire(s, R_TALK_HAND + k / 2), p = (k & 1 ? v >> 7 : v & 127) - 1;
        if (p >= 0 && (!n || p > places[n - 1]))
            places[n++] = (uint8_t)p;
    }
    return n;
}
_Static_assert(2 * NB_MAINS == PAROLE_MAX, "une place par syllabe");

// Où elles commencent, dans la prise, de gauche à droite.
static int couper(const son_t *s, const int16_t *pcm, uint32_t nb, uint32_t de, uint32_t a, uint32_t ou[PAROLE_MAX])
{
    const int cuts = son_lire(s, R_TALK_CUTS);
    uint8_t places[PAROLE_MAX];
    if (cuts == PAROLE_HAND)
    {
        const int n = lire_mains(s, places);
        for (int k = 0; k < n; k++)
            ou[k] = de + (uint32_t)(((uint64_t)(a - de) * places[k] + PAROLE_PLACES / 2) / PAROLE_PLACES);
        if (n)
            return n;
    }
    entendre(pcm, nb, de, a);
    int n = ENTENDUES.nb;
    memcpy(ou, ENTENDUES.ou, sizeof(ENTENDUES.ou));
    if (cuts == PAROLE_EQUAL)
    {
        const uint32_t debut = ou[0];
        n = n < 2 ? PAROLE_EGALES : n;
        for (int k = 0; k < n; k++)
            ou[k] = debut + (uint32_t)((uint64_t)(a - debut) * (unsigned)k / (unsigned)n);
    }
    return n;
}

// Les places de ces syllabes, une chacune, dans le sens où on joue la phrase ; rend leur
// nombre (deux syllabes au même endroit n'en font qu'une).
static int placer(parole_t *p, const uint32_t *ou, int n, bool envers)
{
    const uint32_t long_ = p->fin - p->debut;
    int m = 0;
    for (int i = 0; i < n; i++)
    {
        // À l'envers, la dernière se dit la première, de sa fin à son début.
        const int k = envers ? n - 1 - i : i;
        syllabe_t *y = &p->s[m];
        memset(y, 0, sizeof(*y));
        y->debut = ou[k];
        y->fin = k + 1 < n ? ou[k + 1] : p->fin;
        const uint32_t la = envers ? p->fin - y->fin : y->debut - p->debut;
        int place = (int)(((uint64_t)la * PAROLE_PLACES + long_ / 2) / long_);
        if (m && place <= p->s[m - 1].place)
            place = p->s[m - 1].place + 1;
        if (place >= PAROLE_PLACES)
            break;
        y->place = (uint8_t)place;
        m++;
    }
    p->nb = m;
    return m;
}

// START et END, en trames de la prise ; faux : pas de quoi faire une phrase.
static bool bornes_de(const son_t *s, uint32_t nb, uint32_t *de, uint32_t *a)
{
    const uint32_t f = prise_freq();
    uint32_t d = (uint32_t)son_lire(s, R_REC_START) * f / 100, e = (uint32_t)son_lire(s, R_REC_END) * f / 100;
    e = e < nb ? e : nb;
    *de = d;
    *a = e;
    return e > d && e - d >= f / 50;
}

// ---------------------------------------------------------------------------
// SPEED, GLIDE

int parole_vitesse(const son_t *s)
{
    const int v = son_lire(s, R_TALK_SPEED);
    return borner(100 + (v + (v < 0 ? -1 : 1)) / 2, 0, 200);
}

int parole_glisse(const son_t *s)
{
    // La glisse du synthé dure 5 × 400^(p / 127) ms (synthe_init) ; le p de chaque dizaine
    // de ms, en centièmes, et une droite entre deux.
    static const int16_t P[21] = { 0, 1469, 2939, 3798, 4408, 4881, 5267, 5594, 5877, 6127, 6350,
                                   6552, 6737, 6906, 7063, 7210, 7346, 7475, 7596, 7711, 7820 };
    const int ms = borner(son_lire(s, R_TALK_GLIDE), 0, 200), k = ms / 10;
    if (!ms)
        return 0;
    const int c = k < 20 ? P[k] + (P[k + 1] - P[k]) * (ms - 10 * k) / 10 : P[20];
    return borner((c + 50) / 100, 1, 127);
}

#if MACHINE_FORTE
// ---------------------------------------------------------------------------
// La voix

#define PAS_S 200                       // les mesures par seconde
#define FENETRE 200                     // ce qu'on compare, à 8 kHz : 24 ms
#define RETARD_MIN 9                    // 909 Hz
#define RETARD_MAX 136                  // 60 Hz
#define ETATS 5                         // quatre hauteurs possibles, et pas de voix
#define MARGE_X 4096                    // du silence de chaque côté de la phrase

typedef float v4f __attribute__((vector_size(16)));

static inline v4f prendre4(const float *p)
{
    v4f v;
    memcpy(&v, p, sizeof(v));
    return v;
}

static float produit(const float *a, const float *b, int n)     // n : un multiple de 8
{
    v4f s = { 0, 0, 0, 0 }, t = s;
    for (int i = 0; i < n; i += 8)
    {
        s += prendre4(a + i) * prendre4(b + i);
        t += prendre4(a + i + 4) * prendre4(b + i + 4);
    }
    s += t;
    return (s[0] + s[1]) + (s[2] + s[3]);
}

// Un passage où la voix sonne, et ses marques.
typedef struct
{
    int m0, nb;                         // ses marques
    double de, a;                       // en trames de la phrase
} passage_t;

typedef struct
{
    uint32_t prise, de, a, freq, envers;
} cle_voix_t;

static struct
{
    bool la;
    cle_voix_t cle;
    uint32_t n;                         // les trames de la phrase
    float *x;                           // MARGE_X, la phrase, MARGE_X
    int nb_mesures;
    float *note, *force;                // toutes les 5 ms : la note (−1 : pas de voix), le niveau
    double *marque;
    int nb_marques;
    passage_t *passage;
    int nb_passages;
    float centre;                       // la note du milieu ; −1 : pas de voix du tout
} V;

// La période d'une note, en trames de la phrase cuite, telle que la joue le synthé (qui
// compte en FREQ_ECH ce qui sort à 32 728).
static double periode_de(double note)
{
    const double f = (double)FREQ_ECH * prise_freq() / SAMPLE_FREQ_PLEINE;
    return f / (440.0 * pow(2, (note - 69) / 12));
}

static double note_de(double periode)
{
    const double f = (double)FREQ_ECH * prise_freq() / SAMPLE_FREQ_PLEINE;
    return 69 + 12 * log2(f / periode / 440.0);
}

static void oublier_voix(void)
{
    free(V.x);
    free(V.note);
    free(V.force);
    free(V.marque);
    free(V.passage);
    memset(&V, 0, sizeof(V));
}

// La phrase à 8 kHz (une trame sur « d »), pour y chercher la hauteur.
static float *reduire(const float *x, uint32_t n, int d, int garde, int *nb)
{
    const int demi = 8 * d, m = (int)(n / (uint32_t)d) + 1;
    float *y = calloc((size_t)(m + 2 * garde), sizeof(float));
    float noyau[2 * 8 * 4 + 1], somme = 0;
    if (!y)
        return NULL;
    for (int i = -demi; i <= demi; i++)
    {
        // Sous 1,6 kHz : au-dessus, un formant aigu bat plus vite que les trames, et le double
        // de la période s'y ressemble mieux qu'elle.
        const double u = i * 0.4 / d;
        noyau[i + demi] = (float)((i ? sin(M_PI * u) / (M_PI * u) : 1) * (0.5 + 0.5 * cos(M_PI * i / (demi + 1))));
        somme += noyau[i + demi];
    }
    for (int k = 0; k < m; k++)
    {
        const float *q = x + (size_t)k * (size_t)d - demi;
        float v = 0;
        for (int i = 0; i <= 2 * demi; i++)
            v += q[i] * noyau[i];
        y[garde + k] = v / somme;
    }
    *nb = m;
    return y;
}

// La hauteur la plus probable de chaque mesure : ses quatre meilleurs retards, puis le
// chemin qui coûte le moins (changer de hauteur coûte, s'arrêter de parler aussi).
typedef struct
{
    float note[ETATS], cout[ETATS];
    int8_t dou[ETATS];
} pas_t_;

static void chercher_retards(const float *y, const double *carres, int c, float plancher, pas_t_ *p)
{
    float r[RETARD_MAX + 2];
    for (int e = 0; e < ETATS; e++)
    {
        p->note[e] = -1;
        p->cout[e] = 1e6f;
    }
    p->cout[0] = 0.45f;                 // pas de voix
    for (int l = RETARD_MIN - 1; l <= RETARD_MAX + 1; l++)
    {
        const int a = c - FENETRE / 2 - l / 2, b = a + l;
        const double ea = carres[a + FENETRE] - carres[a], eb = carres[b + FENETRE] - carres[b];
        r[l] = ea < plancher || eb < plancher ? 0 : produit(y + a, y + b, FENETRE) / (float)sqrt(ea * eb);
    }
    for (int l = RETARD_MIN; l <= RETARD_MAX; l++)
    {
        if (r[l] < 0.4f || r[l] < r[l - 1] || r[l] <= r[l + 1])
            continue;
        // Entre deux trames : la place du sommet, et sa hauteur.
        const float creux = r[l - 1] - 2 * r[l] + r[l + 1], pente = r[l - 1] - r[l + 1];
        const float ou = (float)l + (creux < 0 ? 0.5f * pente / creux : 0);
        const float sommet = r[l] - (creux < 0 ? 0.125f * pente * pente / creux : 0);
        // À ressemblance presque égale, le retard le plus court : le double d'une période
        // se ressemble autant qu'elle.
        float cout = 1 - sommet + 0.12f * (float)l / RETARD_MAX;
        float note = ou;
        for (int e = 1; e < ETATS; e++)
            if (cout < p->cout[e])
            {
                const float n = p->note[e], k = p->cout[e];
                p->note[e] = note;
                p->cout[e] = cout;
                note = n;
                cout = k;
            }
    }
}

static bool suivre_la_hauteur(void)
{
    const uint32_t f = V.cle.freq;
    const int d = f > 20000 ? 4 : 2, garde = 2 * RETARD_MAX + FENETRE;
    int m;
    float *y = reduire(V.x + MARGE_X, V.n, d, garde, &m);
    const int total = m + 2 * garde;
    double *carres = malloc((size_t)(total + 1) * sizeof(double));
    pas_t_ *p = malloc((size_t)V.nb_mesures * sizeof(pas_t_));
    if (!y || !carres || !p)
    {
        free(y);
        free(carres);
        free(p);
        return false;
    }
    float haut = 0;
    carres[0] = 0;
    for (int i = 0; i < total; i++)
        carres[i + 1] = carres[i] + (double)y[i] * y[i];
    for (int k = 0; k < V.nb_mesures; k++)
        haut = V.force[k] > haut ? V.force[k] : haut;
    const float plancher = FENETRE * (haut * 0.006f) * (haut * 0.006f) + 1;      // −44 dB
    const double octave = f / (double)d;
    for (int k = 0; k < V.nb_mesures; k++)
    {
        const int c = garde + (int)((uint64_t)(unsigned)k * f / PAS_S / (unsigned)d);
        chercher_retards(y, carres, c < garde + m ? c : garde + m - 1, plancher, &p[k]);
        souffler(k, 32);
        for (int e = 1; e < ETATS; e++)         // en octaves, pour compter les sauts
            p[k].note[e] = p[k].note[e] > 0 ? (float)log2(octave / p[k].note[e]) : -1;
        for (int e = 0; e < ETATS; e++)
        {
            float mieux = k ? 1e9f : 0;
            p[k].dou[e] = 0;
            for (int q = 0; k && q < ETATS; q++)
            {
                const bool voix = p[k].note[e] >= 0, avant = p[k - 1].note[q] >= 0;
                const float saut = voix && avant ? 2 * fabsf(p[k].note[e] - p[k - 1].note[q]) : voix != avant ? 0.25f : 0;
                if (p[k - 1].cout[q] + saut < mieux)
                {
                    mieux = p[k - 1].cout[q] + saut;
                    p[k].dou[e] = (int8_t)q;
                }
            }
            p[k].cout[e] += mieux;
        }
    }
    int e = 0;
    for (int q = 1; q < ETATS; q++)
        e = p[V.nb_mesures - 1].cout[q] < p[V.nb_mesures - 1].cout[e] ? q : e;
    for (int k = V.nb_mesures - 1; k >= 0; k--)
    {
        V.note[k] = p[k].note[e] < 0 ? -1 : (float)note_de(f / exp2((double)p[k].note[e]));
        e = p[k].dou[e];
    }
    free(y);
    free(carres);
    free(p);
    return true;
}

static float note_a(double trame)
{
    int k = (int)(trame * PAS_S / V.cle.freq + 0.5);
    k = borner(k, 0, V.nb_mesures - 1);
    for (int e = 0; e < 8; e++)         // au bord d'un passage : la mesure la plus proche
    {
        if (k - e >= 0 && V.note[k - e] >= 0)
            return V.note[k - e];
        if (k + e < V.nb_mesures && V.note[k + e] >= 0)
            return V.note[k + e];
    }
    return V.centre;
}

// La marque qui suit « ou » (sens 1) ou la précède (−1) : à une période de là, où le son
// ressemble le plus à ce qu'il est ici.
static double marque_suivante(double ou, int sens)
{
    const double periode = periode_de(note_a(ou));
    const int large = ((int)periode + 7) & ~7, jeu = (int)(periode * 0.2) + 1;
    const int ici = (int)floor(ou + 0.5);
    const int vers = (int)floor(ici + sens * periode + 0.5);
    const float *x = V.x + MARGE_X;
    const int bas = -(MARGE_X - large - jeu), haut = (int)V.n + MARGE_X - large - jeu;
    if (vers < bas || vers > haut || ici < bas || ici > haut)
        return ou + sens * periode;
    const float *ref = x + ici - large / 2;
    float r[2 * 1024 + 3];
    int mieux = 0;
    float plus = -1e30f;
    for (int d = -jeu - 1; d <= jeu + 1; d++)
    {
        const float *q = x + vers + d - large / 2;
        const float e = produit(q, q, large);
        r[d + jeu + 1] = produit(ref, q, large) / sqrtf(e + 1);
        // (à peine moins loin de la période attendue : dans du bruit, elle fait foi)
        const float v = r[d + jeu + 1] * (1 - 0.1f * (float)abs(d) / (float)jeu);
        if (abs(d) <= jeu && v > plus)
        {
            plus = v;
            mieux = d;
        }
    }
    const float g = r[mieux + jeu], c = r[mieux + jeu + 1], h = r[mieux + jeu + 2], creux = g - 2 * c + h;
    const double fin = creux < 0 ? borner((int)(500 * (g - h) / creux), -500, 500) / 1000.0 : 0;
    return vers + mieux + fin + (ou - ici);
}

static bool marquer(void)
{
    const uint32_t f = V.cle.freq;
    int nb_p = 0, voix = 0;
    for (int k = 0; k < V.nb_mesures; k++)
    {
        voix += V.note[k] >= 0;
        nb_p += V.note[k] >= 0 && (!k || V.note[k - 1] < 0);
    }
    // Au plus une marque par trois mesures à 900 Hz… : la période la plus courte compte.
    const size_t place = (size_t)(voix + 4 * nb_p + 4) * (900 / PAS_S + 2) + 64;
    V.marque = malloc(place * sizeof(double));
    V.passage = malloc((size_t)(nb_p + 1) * sizeof(passage_t));
    if (!V.marque || !V.passage)
        return false;
    for (int k = 0; k < V.nb_mesures; k++)
    {
        if (V.note[k] < 0 || (k && V.note[k - 1] >= 0))
            continue;
        int fin = k, fort = k;
        while (fin + 1 < V.nb_mesures && V.note[fin + 1] >= 0)
            fin++;
        for (int q = k; q <= fin; q++)
            fort = V.force[q] > V.force[fort] ? q : fort;
        const double de = (k - 0.5) * f / PAS_S, a = (fin + 0.5) * f / PAS_S;
        passage_t *p = &V.passage[V.nb_passages++];
        p->m0 = V.nb_marques;
        p->de = de < 0 ? 0 : de;
        p->a = a > V.n ? V.n : a;
        // La première, là où la période la plus forte a le plus d'énergie.
        const double ici = (double)fort * f / PAS_S, periode = periode_de(V.note[fort]);
        const int demi = (int)(periode / 2), court = ((int)(periode / 4) + 7) & ~7;
        double ou = ici;
        float plus = -1;
        for (int i = -demi; i <= demi; i++)
        {
            const float *q = V.x + MARGE_X + (int)ici + i - court / 2;
            const float e = produit(q, q, court);
            if (e > plus)
            {
                plus = e;
                ou = floor(ici) + i;
            }
        }
        // Vers le début, à rebours, puis vers la fin ; une de plus de chaque côté.
        double *m = V.marque + V.nb_marques;
        int n = 0;
        const int reste = (int)(place - (size_t)V.nb_marques);
        double la = ou;
        for (; n < reste / 2 - 2 && la > p->de - periode; n++)
        {
            m[n] = la;
            la = marque_suivante(la, -1);
            souffler(n, 64);
        }
        m[n++] = la;
        for (int i = 0; i < n / 2; i++)
        {
            const double t = m[i];
            m[i] = m[n - 1 - i];
            m[n - 1 - i] = t;
        }
        la = marque_suivante(ou, 1);
        for (; n < reste - 2 && la < p->a + periode; n++)
        {
            m[n] = la;
            la = marque_suivante(la, 1);
            souffler(n, 64);
        }
        m[n++] = la;
        p->nb = n;
        V.nb_marques += n;
        k = fin;
    }
    return true;
}

static int par_valeur(const void *a, const void *b)
{
    const float x = *(const float *)a, y = *(const float *)b;
    return (x > y) - (x < y);
}

static bool mesurer(const cuisson_t *c, const cle_voix_t *cle)
{
    if (V.la && !memcmp(&V.cle, cle, sizeof(*cle)))
        return true;
    oublier_voix();
    const uint32_t f = cle->freq;
    V.cle = *cle;
    V.n = cle->a - cle->de;
    V.nb_mesures = (int)((uint64_t)V.n * PAS_S / f) + 1;
    V.x = calloc((size_t)V.n + 2 * MARGE_X, sizeof(float));
    V.note = malloc((size_t)V.nb_mesures * sizeof(float));
    V.force = malloc((size_t)V.nb_mesures * sizeof(float));
    if (!V.x || !V.note || !V.force)
    {
        oublier_voix();
        return false;
    }
    for (uint32_t i = 0; i < V.n; i++)
        V.x[MARGE_X + i] = cle->envers ? c->prise[cle->a - 1 - i] : c->prise[cle->de + i];
    for (int k = 0; k < V.nb_mesures; k++)
    {
        // Le niveau, sur 15 ms.
        const int large = ((int)(f * 15 / 1000) + 7) & ~7;
        const float *q = V.x + MARGE_X + (int)((uint64_t)(unsigned)k * f / PAS_S) - large / 2;
        V.force[k] = sqrtf(produit(q, q, large) / (float)large);
        souffler(k, 256);
    }
    if (!suivre_la_hauteur())
    {
        oublier_voix();
        return false;
    }
    // Une voix de moins de 30 ms n'en est pas une.
    for (int k = 0; k < V.nb_mesures; k++)
    {
        int fin = k;
        while (fin < V.nb_mesures && V.note[fin] >= 0)
            fin++;
        for (int q = k; fin - k < 6 && q < fin; q++)
            V.note[q] = -1;
        k = fin;
    }
    // Le milieu : la note au-dessus de laquelle la voix passe la moitié de son temps, là
    // où elle s'entend.
    float haut = 0;
    for (int k = 0; k < V.nb_mesures; k++)
        haut = V.note[k] >= 0 && V.force[k] > haut ? V.force[k] : haut;
    float *tri = malloc((size_t)V.nb_mesures * sizeof(float));
    int n = 0;
    for (int k = 0; tri && k < V.nb_mesures; k++)
        if (V.note[k] >= 0 && V.force[k] > 0.1f * haut)
            tri[n++] = V.note[k];
    V.centre = -1;
    if (n)
    {
        qsort(tri, (size_t)n, sizeof(float), par_valeur);
        V.centre = tri[n / 2];
    }
    free(tri);
    if (!marquer())
    {
        oublier_voix();
        return false;
    }
    V.la = true;
    return true;
}

// ---------------------------------------------------------------------------
// La phrase refaite

// Lire la phrase entre deux trames, plus vite ou plus lentement (FORMANT) sans repli : un
// sinus cardinal fenêtré, à PHASES places entre deux trames.
#define PHASES 256
#define LOBES 8
#define DEMI_MAX 16
static float NOYAU[(PHASES + 1) * 2 * DEMI_MAX];
static int noyau_demi;
static float CLOCHE[1025];              // une demi-cloche, de 1 à 0

static void faire_le_noyau(double vitesse)
{
    static double fait;
    if (!CLOCHE[0])
        for (int i = 0; i <= 1024; i++)
            CLOCHE[i] = (float)(0.5 + 0.5 * cos(M_PI * i / 1024));
    if (fait == vitesse)
        return;
    fait = vitesse;
    const double coupe = vitesse > 1 ? 1 / vitesse : 1;
    noyau_demi = ((int)ceil(LOBES / coupe) + 3) & ~3;
    noyau_demi = noyau_demi > DEMI_MAX ? DEMI_MAX : noyau_demi;
    for (int p = 0; p <= PHASES; p++)
    {
        float *t = NOYAU + p * 2 * noyau_demi;
        double somme = 0;
        for (int j = 0; j < 2 * noyau_demi; j++)
        {
            const double u = j - (noyau_demi - 1) - (double)p / PHASES, a = u / noyau_demi;
            const double c = fabs(u) < 1e-9 ? 1 : sin(M_PI * u * coupe) / (M_PI * u * coupe);
            const double w = fabs(a) < 1 ? c * (0.42 + 0.5 * cos(M_PI * a) + 0.08 * cos(2 * M_PI * a)) : 0;
            t[j] = (float)w;
            somme += w;
        }
        for (int j = 0; j < 2 * noyau_demi; j++)
            t[j] = (float)(t[j] / somme);
    }
}

static inline float lire(double ou)
{
    const double bas = floor(ou);
    const int i = (int)bas, p = (int)((ou - bas) * PHASES + 0.5);
    if (i < -MARGE_X + DEMI_MAX || i > (int)V.n + MARGE_X - DEMI_MAX - 1)
        return 0;
    return produit(V.x + MARGE_X + i - noyau_demi + 1, NOYAU + p * 2 * noyau_demi, 2 * noyau_demi);
}

static inline float cloche(double u)    // de 0 (1) à 1 (0)
{
    return u >= 1 ? 0 : CLOCHE[(int)(u * 1024 + 0.5)];
}

// Le temps de la phrase cuite contre celui de la prise : droit d'une syllabe à l'autre.
typedef struct
{
    int nb;
    double prise[PAROLE_MAX + 2], cuite[PAROLE_MAX + 2];
} temps_t;

static double passer(const double *de, const double *vers, int nb, double t)
{
    int k = 0;
    while (k < nb - 2 && t >= de[k + 1])
        k++;
    return vers[k] + (t - de[k]) * (vers[k + 1] - vers[k]) / (de[k + 1] - de[k]);
}
static double en_cuite(const temps_t *t, double la) { return passer(t->prise, t->cuite, t->nb, la); }
static double en_prise(const temps_t *t, double la) { return passer(t->cuite, t->prise, t->nb, la); }

static void accorder_les_temps(temps_t *t, const parole_t *p)
{
    t->nb = 1;
    t->prise[0] = t->cuite[0] = 0;
    const bool envers = V.cle.envers;
    for (int k = 0; k < p->nb; k++)
    {
        const double la = envers ? p->fin - p->s[k].fin : p->s[k].debut - p->debut;
        const double vers = (double)V.n * p->s[k].place / PAROLE_PLACES;
        if (la > t->prise[t->nb - 1] + 1 && vers > t->cuite[t->nb - 1] + 1 && la < V.n - 1 && vers < V.n - 1)
        {
            t->prise[t->nb] = la;
            t->cuite[t->nb++] = vers;
        }
    }
    t->prise[t->nb] = t->cuite[t->nb] = V.n;
    t->nb++;
}

typedef struct
{
    double note;                        // celle de la phrase
    double plat;                        // FLATTEN, de 0 à 1
    double vitesse;                     // FORMANT : à quelle vitesse se lit une période
    float souffle;                      // BREATH, en amplitude
} voulu_t;

// Un passage où la voix sonne : une période après l'autre, posées à leur écart, ajoutées à
// « voix » (qui commence à la trame « base » de la phrase cuite, et en a « place »).
static void poser_la_voix(const passage_t *p, const temps_t *t, const voulu_t *v, float *voix, int base, int place)
{
    const double *m = V.marque + p->m0;
    int j = 1, posees = 0;
    const double fin = en_cuite(t, m[p->nb - 2]);
    for (double o = en_cuite(t, m[1]); o <= fin + 1;)
    {
        const double la = en_prise(t, o);
        while (j < p->nb - 2 && fabs(m[j + 1] - la) <= fabs(m[j] - la))
            j++;
        const double avant = m[j] - m[j - 1], apres = m[j + 1] - m[j];
        const double ici = note_a(la), voulue = v->note + (1 - v->plat) * (ici - V.centre), ecart = periode_de(voulue);
        // Autant de puissance qu'avant : des périodes plus serrées, ou lues moins vite,
        // chacune un peu moins fort.
        const float g = (float)sqrt(v->vitesse * ecart / ((avant + apres) / 2));
        // Ce qui revient d'une période à l'autre est la voix ; le reste, du souffle.
        const float sienne = g * (0.5f + 0.5f * v->souffle), voisine = g * 0.25f * (1 - v->souffle);
        const int bas = (int)ceil(o - avant / v->vitesse), haut = (int)floor(o + apres / v->vitesse);
        for (int i = bas; i <= haut; i++)
        {
            const double u = (i - o) * v->vitesse;
            const int k = i - base;
            if (k < 0 || k >= place)
                continue;
            float y = sienne * lire(m[j] + u);
            if (voisine > 0)
                y += voisine * (lire(m[j - 1] + u) + lire(m[j + 1] + u));
            voix[k] += y * cloche(u < 0 ? -u / avant : u / apres);
        }
        o += ecart;
        souffler(posees++, 32);
    }
}

// Ce qui n'est pas la voix, recopié par morceaux de 20 ms. Le temps s'étire à peine : plutôt
// que de décaler chacun d'un rien, ce qui brouillerait une consonne, le même décalage sert
// tant qu'il reste juste à 4 ms près ; au début d'une syllabe, c'est le sien.
static void poser_le_reste(const temps_t *t, const voulu_t *v, float *sortie)
{
    const int demi = (int)(V.cle.freq / 100), n = (int)V.n;
    int q = 0;
    double de = 0, a = -1;              // le passage où l'on est, dans la phrase cuite
    double decalage = 0;
    for (int k = 0; k * demi < n + demi; k++)
    {
        const int o = k * demi;
        souffler(k, 16);
        while (q < V.nb_passages && a < o + demi)
        {
            de = en_cuite(t, V.passage[q].de);
            a = en_cuite(t, V.passage[q++].a);
        }
        if (o - demi > de + demi && o + demi < a - demi)
            continue;                   // en pleine voix : rien n'en resterait
        const double juste = o < n ? en_prise(t, o) - o : 0;
        decalage = fabs(juste - decalage) > V.cle.freq * 0.004 ? floor(juste + 0.5) : decalage;
        for (int i = 1; i < t->nb - 1; i++)
            if (t->cuite[i] > o - demi && t->cuite[i] <= o + demi)
                decalage = floor(t->prise[i] - t->cuite[i] + 0.5);
        const double la = o + decalage;
        for (int i = -demi + 1; i < demi; i++)
            if (o + i >= 0 && o + i < n)
                sortie[o + i] += v->souffle * lire(la + i * v->vitesse) * cloche(abs(i) / (double)demi);
    }
}

// La phrase entière dans « sortie » (V.n trames, à zéro) ; faux : pas de mémoire.
static bool refaire(const temps_t *t, const voulu_t *v, float *sortie)
{
    const double fondu = V.cle.freq * 0.003;        // de chaque côté d'un passage
    faire_le_noyau(v->vitesse);
    poser_le_reste(t, v, sortie);
    for (int k = 0; k < V.nb_passages; k++)
    {
        const passage_t *p = &V.passage[k];
        const double de = en_cuite(t, p->de) - fondu, a = en_cuite(t, p->a) + fondu;
        const int base = (int)floor(de), place = (int)ceil(a) - base + 1;
        float *voix = calloc((size_t)place, sizeof(float));
        if (!voix)
            return false;
        poser_la_voix(p, t, v, voix, base, place);
        for (int i = 0; i < place; i++)
        {
            const int o = base + i;
            if (o < 0 || o >= (int)V.n)
                continue;
            const double g = fmin(1, fmax(0, fmin(o - de, a - o) / (2 * fondu)));
            sortie[o] = sortie[o] * (float)(1 - g) + voix[i] * (float)g;
        }
        free(voix);
    }
    return true;
}

// ---------------------------------------------------------------------------
// La phrase cuite

// Où tenir une syllabe : le milieu du plus long passage de sa voyelle, là où la voix
// sonne et reste forte ; sans voix, là où elle est la plus forte, sans bouger. Et où elle
// finit : là où l'on ne l'entend plus.
static void chercher_les_voyelles(parole_t *p, const temps_t *t)
{
    const double f = V.cle.freq;
    for (int k = 0; k < p->nb; k++)
    {
        syllabe_t *y = &p->s[k];
        y->de = (uint32_t)((uint64_t)V.n * y->place / PAROLE_PLACES);
        const uint32_t suite = k + 1 < p->nb ? (uint32_t)((uint64_t)V.n * p->s[k + 1].place / PAROLE_PLACES) : V.n;
        const int m0 = borner((int)ceil(en_prise(t, y->de) * PAS_S / f), 0, V.nb_mesures - 1);
        const int m1 = borner((int)floor(en_prise(t, suite) * PAS_S / f), m0, V.nb_mesures - 1);
        int fort = m0, mieux = 0, ou = -1, dernier = m0;
        for (int q = m0; q <= m1; q++)
            fort = V.force[q] > V.force[fort] ? q : fort;
        for (int q = m0; q <= m1; q++)
        {
            int e = q;
            while (e <= m1 && V.note[e] >= 0 && V.force[e] > 0.4f * V.force[fort])
                e++;
            if (e - q > mieux)
            {
                mieux = e - q;
                ou = q;
            }
            q = e > q ? e - 1 : q;
        }
        for (int q = m0; q <= m1; q++)
            dernier = V.force[q] > 0.02f * V.force[fort] ? q : dernier;
        const double milieu = ou < 0 ? fort : ou + (mieux - 1) / 2.0;
        y->tenue = (uint32_t)borner((int)en_cuite(t, milieu * f / PAS_S), (int)y->de, (int)suite - 1);
        // Autour, le tiers du passage, et pas plus de 60 ms de chaque côté.
        const double large = ou < 0 ? 0 : fmin((mieux - 1) * f / PAS_S / 3, f * 0.06);
        y->large = (uint32_t)fmin(large, fmin(y->tenue - y->de, suite - y->tenue));
        const double a = en_cuite(t, fmin(V.n, (dernier + 2) * f / PAS_S));
        y->a = (uint32_t)borner((int)a, (int)(y->de + (suite - y->de) / 4), (int)suite);
    }
}

// L'intonation, pour l'écran : dans le sens où la prise est dessinée.
static void relever_intonation(parole_t *p, double plat)
{
    for (int i = 0; i < PAROLE_POINTS; i++)
    {
        const double u = (i + 0.5) / PAROLE_POINTS;
        const int k = borner((int)((V.cle.envers ? 1 - u : u) * V.n * PAS_S / V.cle.freq + 0.5), 0, V.nb_mesures - 1);
        p->origine[i] = p->donnee[i] = PAROLE_SANS_VOIX;
        if (V.note[k] < 0)
            continue;
        p->origine[i] = (int16_t)borner((int)lrint(100 * (V.note[k] - V.centre)), -4800, 4800);
        p->donnee[i] = (int16_t)lrint((1 - plat) * p->origine[i]);
    }
}

// Tout ce qui fait une phrase. Des nombres seuls, sans trou : on les compare à l'octet.
typedef struct
{
    cle_voix_t voix;
    int32_t root, plat, formant, souffle;
    int32_t nb;
    uint32_t coupes[PAROLE_MAX];
} cle_t;

// Deux places : celle qui joue, et la précédente, qu'un réglage remis où il était ou X
// lâché redemande.
typedef struct
{
    int16_t *ech;
    bool finie;
    cle_t cle;
    parole_t p;
} place_t;
static place_t P[2];
static int servie = -1;                 // celle que joue le synthé
static bool a_garder;                   // la phrase du son en cours n'est peut-être pas celle qu'il garde

static bool lue(int i)
{
    const sample_t *s = prise_cuite();
    return s && P[i].ech && s->zones[0].ech == P[i].ech;
}

static void vider(int i)
{
    free(P[i].ech);
    P[i].ech = NULL;
    P[i].finie = false;
    if (servie == i)
        servie = -1;
}

static uint32_t serie;
static void servir(int i)
{
    static struct
    {
        uint32_t trames;
        int nb;
        uint8_t places[PAROLE_MAX];
    } vue, ici;
    memset(&ici, 0, sizeof(ici));
    ici.trames = P[i].p.trames;
    ici.nb = P[i].p.nb;
    for (int k = 0; k < ici.nb; k++)
        ici.places[k] = P[i].p.s[k].place;
    if (memcmp(&ici, &vue, sizeof(ici)))
        serie++;
    vue = ici;
    servie = i;
}

static bool faire(place_t *q, const cuisson_t *c, const cle_t *k)
{
    if (!mesurer(c, &k->voix))
        return false;
    parole_t *p = &q->p;
    memset(p, 0, sizeof(*p));
    p->debut = k->voix.de;
    p->fin = k->voix.a;
    if (!placer(p, k->coupes, k->nb, k->voix.envers))
        return false;
    // Sa note : ROOT si la voix en est proche, sinon la plus proche de la voix.
    p->note = V.centre < 0 || fabs(V.centre - k->root) <= 6 ? k->root : (int)lrintf(V.centre);
    temps_t t;
    accorder_les_temps(&t, p);
    const voulu_t v = { .note = p->note, .plat = k->plat / 100.0, .vitesse = exp2(k->formant / 12.0),
                        .souffle = sqrtf((float)k->souffle / 100) };
    float *sortie = calloc(V.n, sizeof(float));
    int16_t *ech = malloc(V.n * sizeof(int16_t));
    if (!sortie || !ech || !refaire(&t, &v, sortie))
    {
        free(sortie);
        free(ech);
        return false;
    }
    float crete = 0;
    for (uint32_t i = 0; i < V.n; i++)
        crete = fabsf(sortie[i]) > crete ? fabsf(sortie[i]) : crete;
    const float gain = crete > 32700 ? 32700 / crete : 1;
    for (uint32_t i = 0; i < V.n; i++)
        ech[i] = (int16_t)lrintf(sortie[i] * gain);
    free(sortie);
    p->trames = V.n;
    chercher_les_voyelles(p, &t);
    relever_intonation(p, v.plat);
    free(q->ech);
    q->ech = ech;
    q->cle = *k;
    q->finie = true;
    return true;
}
#endif

const int16_t *parole_cuire(const cuisson_t *c, uint32_t debut, uint32_t fin, uint32_t *trames, int *note)
{
#if MACHINE_FORTE
    if (!labo_est_forte() || fin <= debut || fin > c->trames)
        return NULL;
    const son_t *s = c->son;
    cle_t k;
    memset(&k, 0, sizeof(k));
    k.voix = (cle_voix_t){ .prise = empreinte_de(c->prise, c->trames), .de = debut, .a = fin, .freq = prise_freq(),
                           .envers = son_lire(s, R_REC_REVERSE) != 0 };
    k.root = son_lire(s, R_REC_ROOT);
    k.plat = son_lire(s, R_TALK_FLATTEN);
    k.formant = son_lire(s, R_TALK_FORMANT);
    k.souffle = son_lire(s, R_TALK_BREATH);
    k.nb = couper(s, c->prise, c->trames, debut, fin, k.coupes);
    int i = P[0].finie && !memcmp(&P[0].cle, &k, sizeof(k)) ? 0 : P[1].finie && !memcmp(&P[1].cle, &k, sizeof(k)) ? 1 : -1;
    if (i < 0)
    {
        // Dans la place qui ne joue pas : le synthé lit l'autre jusqu'au retour.
        i = lue(0) ? 1 : lue(1) ? 0 : servie == 0 ? 1 : 0;
        P[i].finie = false;
        if (!faire(&P[i], c, &k))
        {
            vider(i);
            return NULL;
        }
    }
    servir(i);
    if (s == son())
        a_garder = true;
    *trames = P[i].p.trames;
    *note = P[i].p.note;
    return P[i].ech;
#else
    (void)c;
    (void)debut;
    (void)fin;
    (void)trames;
    (void)note;
    return NULL;
#endif
}

const parole_t *parole_jouee(void)
{
#if MACHINE_FORTE
    if (labo_est_forte() && servie >= 0 && lue(servie))
        return &P[servie].p;
#endif
    return NULL;
}

uint32_t parole_serie(void)
{
#if MACHINE_FORTE
    return serie;
#else
    return 0;
#endif
}

void parole_garder(void)
{
#if MACHINE_FORTE
    if (!a_garder || son_geste_en_cours() || historique_entendu() != son() || historique_prise_ailleurs()
        || rendu()->etat == RENDU_EN_COURS)
        return;
    a_garder = false;
    if (!parole_jouee() || !prise_de(son()) || son_valeur(R_TYPE) != TYPE_TALK)
        return;
    const place_t *q = &P[servie];
    uint32_t nb;
    int type;
    const int16_t *f = prise_faite(&nb, &type);
    if (f && type == TYPE_TALK && nb == q->p.trames)
    {
        // Celle du fichier a pu être calculée par une autre version, à un cheveu près : c'est
        // la même.
        uint32_t i = 0;
        while (i < nb && abs(f[i] - q->ech[i]) <= 32)
            i++;
        if (i == nb)
            return;
    }
    // Elle se déduit du reste : la garder ne change pas le son (« EDITED »).
    const bool modifie = son_modifie();
    if (prise_faite_poser(q->ech, q->p.trames, TYPE_TALK) && !modifie)
        son_marquer(false);
#endif
}

void parole_liberer(void)
{
#if MACHINE_FORTE
    for (int i = 0; i < 2; i++)
        if (!lue(i))
            vider(i);
    oublier_voix();
#endif
}

// ---------------------------------------------------------------------------
// Pour l'écran

const parole_t *parole_lire(void)
{
    static parole_t VUE;
    static uint32_t cle;
    const parole_t *p = parole_jouee();
    if (p)
        return p;
    uint32_t nb, de, a;
    const int16_t *pcm = prise_gardee(&nb);
    if (!pcm || !prise_de(son()) || !bornes_de(son(), nb, &de, &a))
    {
        memset(&VUE, 0, sizeof(VUE));
        cle = 0;
        return &VUE;
    }
    uint32_t h = (empreinte_de(pcm, nb) ^ de * 31u ^ a) * 16777619u;
    h = (h ^ (uint32_t)son_valeur(R_REC_REVERSE)) * 16777619u;
    for (int id = R_TALK_CUTS; id < R_TALK_HAND + NB_MAINS; id++)
        h = (h ^ (uint32_t)son_valeur(id)) * 16777619u;
    if (VUE.nb && h == cle)
        return &VUE;
    // Écouter dure plus que l'avance du son de la DS : pas tant qu'une note sonne.
    if (!labo_est_forte() && labo_voix() && !deja_entendue(empreinte_de(pcm, nb), de, a))
    {
        memset(&VUE, 0, sizeof(VUE));
        return &VUE;
    }
    cle = h;
    uint32_t ou[PAROLE_MAX];
    const int n = couper(son(), pcm, nb, de, a, ou);
    memset(&VUE, 0, sizeof(VUE));
    VUE.debut = de;
    VUE.fin = a;
    VUE.note = son_valeur(R_REC_ROOT);
    for (int i = 0; i < PAROLE_POINTS; i++)
        VUE.origine[i] = VUE.donnee[i] = PAROLE_SANS_VOIX;
    placer(&VUE, ou, n, son_valeur(R_REC_REVERSE) != 0);
    return &VUE;
}

// Une place de plus à droite des autres ; rend leur nombre.
static int ajouter_place(uint8_t *places, int n, uint32_t la, uint32_t l)
{
    int v = (int)(((uint64_t)la * PAROLE_PLACES + l / 2) / l);
    v = n && v <= places[n - 1] ? places[n - 1] + 1 : v;
    if (v < PAROLE_PLACES)
        places[n++] = (uint8_t)v;
    return n;
}

int parole_places(uint8_t places[PAROLE_MAX])
{
    const parole_t *p = parole_lire();
    int n = 0;
    for (int k = 0; k < p->nb; k++)         // de gauche à droite, même à l'envers
        n = ajouter_place(places, n, p->s[son_valeur(R_REC_REVERSE) ? p->nb - 1 - k : k].debut - p->debut, p->fin - p->debut);
    return n;
}

int parole_places_entendues(uint8_t places[PAROLE_MAX])
{
    uint32_t nb, de, a;
    const int16_t *pcm = prise_gardee(&nb);
    if (!pcm || !prise_de(son()) || !bornes_de(son(), nb, &de, &a))
        return 0;
    entendre(pcm, nb, de, a);
    int n = 0;
    for (int k = 0; k < ENTENDUES.nb; k++)
        n = ajouter_place(places, n, ENTENDUES.ou[k] - de, a - de);
    return n;
}

void parole_poser(const uint8_t *places, int nb)
{
    nb = borner(nb, 1, PAROLE_MAX);
    const bool seul = !son_geste_en_cours();
    if (seul)
        son_geste_debut();
    for (int k = 0; k < NB_MAINS; k++)
    {
        const int bas = 2 * k < nb ? places[2 * k] + 1 : 0, haut = 2 * k + 1 < nb ? places[2 * k + 1] + 1 : 0;
        son_regler(R_TALK_HAND + k, borner(bas, 0, 127) | borner(haut, 0, 127) << 7);
    }
    son_regler(R_TALK_CUTS, PAROLE_HAND);
    if (seul)
        son_geste_fin();
}

bool parole_caler(void)
{
#if MACHINE_FORTE
    if (!parole_jouee() || historique_entendu() != son() || V.centre < 0 || !V.la
        || memcmp(&V.cle, &P[servie].cle.voix, sizeof(V.cle)) || fabs(V.centre - son_valeur(R_REC_ROOT)) <= 6)
        return false;
    const int note = (int)lrintf(V.centre);
    const bool seul = !son_geste_en_cours();
    if (seul)
        son_geste_debut();
    son_regler(R_REC_ROOT, note);
    son_regler(R_REC_FINE, (int)lrintf(100 * (V.centre - (float)note)));
    if (seul)
        son_geste_fin();
    return true;
#else
    return false;
#endif
}
