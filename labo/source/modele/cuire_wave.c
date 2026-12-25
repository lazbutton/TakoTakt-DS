// TakoTakt Lab : WAVE, ce qu'il cuit et son nuage (fiche T16 ; voir cuire_wave.h). Le
// mode d'emploi des accroches : modele/type.h, « Les accroches du modèle ».

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "modele/cuire_wave.h"
#include "modele/outils_spectre.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"

#define CYCLE WAVE_CYCLE
#define CRETE 29204             // la plus haute crête de la table : 1 dB sous le plein, comme outil_cycles
#define CORR_UN 16384           // deux morceaux pareils
#define POINTS 160              // au plus, d'une comparaison
#define HZ_MIN 45
#define HZ_MAX 1100
#define RETARDS_MAX (2 * PRISE_FREQ / HZ_MIN + 2)
#define ENDROITS 4              // où l'on écoute la hauteur de la prise

_Static_assert(WAVE_CYCLE == SPECTRE_CYCLE, "les deux tables ont les mêmes cycles");

// La table en cours, et celle d'avant : le synthé la lit jusqu'à la fin de la cuisson
// qui la remplace. Elle se rend à la suivante.
static struct
{
    bool la;                    // « cle » dit quelque chose (même qu'aucune table ne se coupe)
    struct
    {
        const int16_t *prise;
        uint32_t version, trames, de, a, periode;
        int cycles;
        bool lisse, envers, forte;
    } cle;
    int16_t *ech, *avant;
    wave_table_t t;
} W;

static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

static uint32_t racine_carree(uint64_t v)
{
    uint64_t r = 0, bit = 1ull << 62;
    while (bit > v)
        bit >>= 2;
    for (; bit; bit >>= 2)
    {
        if (v >= r + bit)
        {
            v -= r + bit;
            r = (r >> 1) + bit;
        }
        else
        {
            r >>= 1;
        }
    }
    return (uint32_t)r;
}

// ---------------------------------------------------------------------------
// La hauteur

// À quel point « large » trames ressemblent à celles d'un retard plus loin : de −CORR_UN
// à CORR_UN, quels que soient leurs niveaux.
static int ressemblance(const int16_t *x, uint32_t large, uint32_t retard)
{
    const uint32_t saut = 1 + large / POINTS;
    const int16_t *y = x + retard;
    int64_t xy = 0, xx = 0, yy = 0;
    int32_t sx = 0, sy = 0, n = 0;
    for (uint32_t i = 0; i < large; i += saut, n++)
    {
        const int32_t a = x[i], b = y[i];
        xy += (int64_t)a * b;
        xx += (int64_t)a * a;
        yy += (int64_t)b * b;
        sx += a;
        sy += b;
    }
    xy = xy * n - (int64_t)sx * sy;
    xx = xx * n - (int64_t)sx * sx;
    yy = yy * n - (int64_t)sy * sy;
    const int64_t niveau = (int64_t)racine_carree((uint64_t)xx) * racine_carree((uint64_t)yy);
    return niveau > 0 ? (int)(xy * CORR_UN / niveau) : 0;
}

// Les endroits où la prise sonne le plus fort, dans [de, a[, pour « long_ » trames.
static int endroits(const int16_t *x, uint32_t de, uint32_t a, uint32_t long_, uint32_t ou[ENDROITS])
{
    if (a - de < long_)
        return 0;
    enum { ESSAYES = 16 };
    uint32_t place[ESSAYES], force[ESSAYES];
    int n = 0;
    for (int k = 0; k < ESSAYES; k++)
    {
        place[k] = de + (uint32_t)((uint64_t)(a - de - long_) * (unsigned)k / (ESSAYES - 1));
        force[k] = 0;
        for (uint32_t i = 0; i < long_; i += 1 + long_ / 64)
            force[k] += (uint32_t)abs(x[place[k] + i]);
    }
    while (n < ENDROITS)
    {
        int m = 0;
        for (int k = 1; k < ESSAYES; k++)
            m = force[k] > force[m] ? k : m;
        if (!force[m])
            break;
        ou[n++] = place[m];
        force[m] = 0;
    }
    return n;
}

typedef struct
{
    const int16_t *x;
    uint32_t ou[ENDROITS], large;
    int nb;
} oreille_t;

static int ecouter(const oreille_t *o, uint32_t retard)
{
    int r = 0;
    for (int k = 0; k < o->nb; k++)
        r += ressemblance(o->x + o->ou[k], o->large, retard);
    return r / o->nb;
}

// Le sommet entre trois retards voisins, en 256es de trame.
static uint32_t affiner(uint32_t retard, int avant, int ici, int apres)
{
    const int creux = 2 * ici - avant - apres;
    const int ecart = creux > 0 ? borner(128 * (apres - avant) / creux, -128, 128) : 0;
    return (retard << 8) + (uint32_t)ecart;
}

// Le retard qui ressemble le plus, un vrai sommet, à un « part »-ième près de celui-ci
// (en 256es de trame) ; 0 : il n'y en a pas. « force » : sa ressemblance.
static uint32_t sommet_pres(const oreille_t *o, uint32_t periode, uint32_t part, uint32_t max, int *force)
{
    const uint32_t ecart = periode / part + 256, bas = (periode - ecart) >> 8, haut = ((periode + ecart) >> 8) + 1;
    *force = 0;
    if (periode <= ecart || bas < 2 || haut + 1 > max)
        return 0;
    uint32_t trouve = 0;
    int avant = ecouter(o, bas - 1), ici = ecouter(o, bas);
    for (uint32_t l = bas; l <= haut; l++)
    {
        const int apres = ecouter(o, l + 1);
        if (ici > avant && ici >= apres && ici > *force)
        {
            *force = ici;
            trouve = affiner(l, avant, ici, apres);
        }
        avant = ici;
        ici = apres;
    }
    return trouve;
}

#define NETTE (CORR_UN * 6 / 10)        // en dessous, ce n'est pas une période
#define PAREILLES (CORR_UN * 6 / 100)   // deux retards qui se valent : le plus court est la période

// Dans toute l'étendue, sans rien savoir : le plus court des meilleurs retards.
static uint32_t chercher(const oreille_t *o, uint32_t max)
{
    static int16_t r[RETARDS_MAX];
    const uint32_t min = prise_freq() / HZ_MAX;
    int mieux = 0;
    for (uint32_t l = min - 1; l <= max; l++)
    {
        r[l] = (int16_t)ecouter(o, l);
        if (l % 16 == 0)
            souffler();
    }
    for (int passe = 0; passe < 2; passe++)
        for (uint32_t l = min; l < max; l++)
        {
            if (r[l] <= r[l - 1] || r[l] < r[l + 1])
                continue;
            if (!passe)
                mieux = r[l] > mieux ? r[l] : mieux;
            else if (mieux >= NETTE && r[l] >= mieux - PAREILLES)
                return affiner(l, r[l - 1], r[l], r[l + 1]);
        }
    return 0;
}

// Une période de cette hauteur (en centièmes de demi-ton), en 256es de trame.
static uint32_t periode_de(int centiemes)
{
    const float hz = 440.0f * powf(2.0f, (float)(centiemes - 6900) / 1200.0f);
    return (uint32_t)(256.0f * (float)prise_freq() / hz + 0.5f);
}

// La période de la prise, d'après la note que disent ROOT et FINE si on l'y trouve, sinon
// d'après elle seule ; et de combien de demi-tons ROOT s'en écarte.
static uint32_t periode_de_prise(const cuisson_t *c, uint32_t de, uint32_t a, int *ecart)
{
    const int dite = 100 * son_lire(c->son, R_REC_ROOT) + son_lire(c->son, R_REC_FINE);
    uint32_t periode = periode_de(dite), max = prise_freq() / HZ_MIN;
    oreille_t o = { .x = c->prise };
    *ecart = 0;
    max = (a - de) * 2 / 5 < max ? (a - de) * 2 / 5 : max;
    o.large = max;
    o.nb = max > prise_freq() / HZ_MAX + 2 ? endroits(c->prise, de, a, o.large + max + 1, o.ou) : 0;
    if (o.nb)
    {
        int force, autre;
        uint32_t trouvee = sommet_pres(&o, periode, 33, max, &force);
        if (trouvee && force >= NETTE)
        {
            // Une période plus courte qui vaut autant : ROOT est une octave (une douzième) trop bas.
            for (uint32_t n = 2; n <= 3; n++)
            {
                const uint32_t courte = trouvee / n >= periode_de(9600) ? sommet_pres(&o, trouvee / n, 33, max, &autre) : 0;
                if (courte && autre >= force - PAREILLES)
                {
                    trouvee = courte;
                    n = 1;                  // et de nouveau : deux octaves
                }
            }
        }
        else
        {
            trouvee = chercher(&o, max);
        }
        if (trouvee)
        {
            // L'écart, au demi-ton : la table est juste sur ses touches.
            const float centiemes = 1200.0f * log2f((float)trouvee / (float)periode);
            *ecart = (int)lroundf(centiemes / 100.0f);
            return trouvee;
        }
    }
    // Pas de note : des tranches de la hauteur de ROOT, assez courtes pour tenir.
    const uint32_t bas = periode_de(3600), haut = periode_de(8400);
    periode = periode > bas ? bas : periode < haut ? haut : periode;
    return periode;
}

// ---------------------------------------------------------------------------
// Les cycles, en entiers

// La prise entre ses trames, à la place p (Q16) : une cubique par quatre d'entre elles.
static inline int32_t entre(const int16_t *x, uint32_t p)
{
    const int16_t *q = x + (p >> 16);
    const int32_t f = (int32_t)(p >> 8 & 255), a = q[-1], b = q[0], c = q[1], d = q[2];
    const int32_t v = 2 * a - 5 * b + 4 * c - d + ((f * (3 * (b - c) + d - a)) >> 8);
    return b + ((f * (c - a + ((f * v) >> 8))) >> 9);
}

// Une période qui commence à la trame « ici » : elle se fond dans la suivante d'un bout à
// l'autre, donc se referme sans marche. En 256es.
static void couper_cycle(const int16_t *x, uint32_t ici, uint32_t periode, int32_t z[CYCLE])
{
    const uint32_t tour = periode << 8;
    uint32_t p = 0;
    // (Plus d'une trame par point : la moyenne de deux, pour ne pas replier les aigus.)
    const uint32_t demi = periode > (CYCLE << 8) ? periode >> 1 : 0;
    x += ici;
    for (int i = 0; i < CYCLE; i++, p += periode)
    {
        int32_t un = entre(x, p), deux = entre(x, p + tour);
        if (demi)
        {
            un = (un + entre(x, p + demi)) / 2;
            deux = (deux + entre(x, p + tour + demi)) / 2;
        }
        z[i] = i * un + (CYCLE - i) * deux;
    }
}

// Sans composante continue, la crête à CRETE. Faux : du silence.
static bool monter(int32_t z[CYCLE], int16_t y[CYCLE])
{
    int32_t moyenne = 0, haut = 0;
    for (int i = 0; i < CYCLE; i++)
        moyenne += z[i] >> 8;
    for (int i = 0; i < CYCLE; i++)
    {
        z[i] -= moyenne;
        haut = abs(z[i]) > haut ? abs(z[i]) : haut;
    }
    if (haut < 4 << 8)
        return false;
    const int32_t gain = (int32_t)(((int64_t)CRETE << 16) / haut);
    for (int i = 0; i < CYCLE; i++)
        y[i] = (int16_t)(((int64_t)z[i] * gain) >> 16);
    return true;
}

static int64_t accord(const int16_t *y, const int16_t *modele, int tour, int pas)
{
    int64_t s = 0;
    for (int i = 0; i < CYCLE; i += pas)
        s += y[(i + tour) & (CYCLE - 1)] * modele[i];
    return s;
}

// De combien le tourner pour qu'il ressemble le plus à ce modèle.
static int tour_de(const int16_t *y, const int16_t *modele)
{
    int mieux = 0;
    int64_t fort = INT64_MIN;
    for (int t = 0; t < CYCLE; t += 4)
    {
        const int64_t s = accord(y, modele, t, 4);
        if (s > fort)
        {
            fort = s;
            mieux = t;
        }
    }
    const int autour = mieux;
    fort = INT64_MIN;
    for (int t = autour - 3; t <= autour + 3; t++)
    {
        const int64_t s = accord(y, modele, t & (CYCLE - 1), 2);
        if (s > fort)
        {
            fort = s;
            mieux = t;
        }
    }
    return mieux & (CYCLE - 1);
}

// « nb » cycles pris de « de » à « a », le premier d'abord. Faux : pas la place de deux périodes.
static bool couper(const int16_t *x, uint32_t trames, uint32_t de, uint32_t a, uint32_t periode, int nb, int16_t *table)
{
    const uint32_t reserve = 2 * (periode >> 8) + (periode >> 9) + 8;      // deux périodes, et de quoi suivre la note
    if (trames < reserve + 2)
        return false;
    int16_t modele[CYCLE], y[CYCLE];
    int32_t z[CYCLE];
    // Le premier cycle monte de zéro, comme un sinus (une parabole par demi-tour).
    for (int i = 0; i < CYCLE; i++)
    {
        const int d = i & 127, v = d * (128 - d) * 4;
        modele[i] = (int16_t)(i < 128 ? v : -v);
    }
    uint32_t ici = periode;
    for (int k = 0; k < nb; k++)
    {
        const uint32_t milieu = de + (uint32_t)((uint64_t)(a - 1 - de) * (unsigned)k / (unsigned)(nb - 1));
        // La période qu'il a là, près de celle du cycle d'avant, sinon à deux demi-tons de
        // celle de la prise : la hauteur bouge (un vibrato, une voix qui glisse).
        oreille_t o = { .x = x, .large = 2 * (periode >> 8), .nb = 1 };
        const uint32_t long_ = 3 * (periode >> 8) + (periode >> 9) + 4;
        if (long_ < trames)
        {
            int force;
            o.ou[0] = milieu > long_ / 2 ? milieu - long_ / 2 : 0;
            o.ou[0] = o.ou[0] + long_ > trames ? trames - long_ : o.ou[0];
            uint32_t la = sommet_pres(&o, ici, 20, long_ - o.large, &force);
            if (!la || force < NETTE)
                la = sommet_pres(&o, periode, 8, long_ - o.large, &force);
            const bool pres = la > periode - periode / 5 && la < periode + periode / 5;
            ici = la && force >= NETTE && pres ? la : periode;
        }
        const uint32_t long_deux = 2 * (ici >> 8) + 5;
        uint32_t debut = milieu > ici >> 8 ? milieu - (ici >> 8) : 1;
        debut = debut < 1 ? 1 : debut + long_deux > trames ? trames - long_deux : debut;
        couper_cycle(x, debut, ici, z);
        int16_t *cycle = table + k * CYCLE;
        if (!monter(z, y))
        {
            // Un trou : le cycle d'avant y tient (au début, celui du modèle).
            memcpy(cycle, k ? cycle - CYCLE : modele, sizeof(y));
            continue;
        }
        const int tour = tour_de(y, modele);
        for (int i = 0; i < CYCLE; i++)
        {
            cycle[i] = y[(i + tour) & (CYCLE - 1)];
            modele[i] = (int16_t)(k ? (3 * modele[i] + cycle[i]) / 4 : cycle[i]);
        }
        souffler();
    }
    return true;
}

// ---------------------------------------------------------------------------
// Par les outils du spectre, sur une machine forte

static bool par_l_outil(const int16_t *x, uint32_t nb, int cycles, int16_t *table)
{
    static outil_spectre_t o;
    bool bon = outil_cycles(&o, x, nb, prise_freq(), cycles);
    while (bon && outil_spectre_avancer(&o))
        souffler();
    uint32_t fait = 0;
    int16_t *p = bon ? outil_spectre_prendre(&o, &fait) : NULL;
    bon = p && fait == (uint32_t)cycles * CYCLE;
    if (bon)
        memcpy(table, p, fait * sizeof(int16_t));
    free(p);
    outil_spectre_oublier(&o);
    return bon;
}

// Le premier cycle de l'outil est au milieu de sa première fenêtre (un huitième de seconde,
// moins si la prise est plus courte) ; le dernier, de la dernière.
static uint32_t bord_outil(uint32_t nb)
{
    uint32_t n = 4096;
    while (n > nb)
        n /= 2;
    return n / 2;
}

static bool par_les_outils(const int16_t *x, uint32_t de, uint32_t a, int cycles, int16_t *table)
{
    // L'outil en fait SPECTRE_CYCLES_MAX : au-delà, une moitié de la prise après l'autre.
    if (cycles <= SPECTRE_CYCLES_MAX)
        return par_l_outil(x + de, a - de, cycles, table);
    const uint32_t milieu = de + (a - de) / 2, bord = bord_outil(a - de);
    return par_l_outil(x + de, milieu + bord - de, cycles / 2, table)
           && par_l_outil(x + milieu - bord, a + bord - milieu, cycles / 2, table + cycles / 2 * CYCLE);
}

// ---------------------------------------------------------------------------
// La table

// Ce qui sonne de [de, a[, à la trame : les bouts à 21 dB sous le plus fort n'ont rien à y faire.
static void serrer(const int16_t *x, uint32_t *de, uint32_t *a)
{
    enum { PARTS = 64 };
    int crete[PARTS], haut = 0, premier = 0, dernier = PARTS - 1;
    const uint32_t long_ = *a - *de;
    if (long_ < PARTS * 16)
        return;
    for (int k = 0; k < PARTS; k++)
    {
        const uint32_t debut = *de + (uint32_t)((uint64_t)long_ * (unsigned)k / PARTS), saut = 1 + long_ / PARTS / 128;
        crete[k] = 0;
        for (uint32_t i = 0; i < long_ / PARTS; i += saut)
            crete[k] = abs(x[debut + i]) > crete[k] ? abs(x[debut + i]) : crete[k];
        haut = crete[k] > haut ? crete[k] : haut;
    }
    if (!haut)
        return;
    while (crete[premier] * 11 < haut)
        premier++;
    while (crete[dernier] * 11 < haut)
        dernier--;
    *a = *de + (uint32_t)((uint64_t)long_ * (unsigned)(dernier + 1) / PARTS);
    *de += (uint32_t)((uint64_t)long_ * (unsigned)premier / PARTS);
    const uint32_t part = long_ / PARTS;
    for (uint32_t i = 0; i < part && *a - *de > 1 && abs(x[*de]) * 11 < haut; i++)
        ++*de;
    for (uint32_t i = 0; i < part && *a - *de > 1 && abs(x[*a - 1]) * 11 < haut; i++)
        --*a;
}

static void retourner(int16_t *table, int nb)
{
    int16_t garde[CYCLE];
    for (int k = 0; k < nb / 2; k++)
    {
        int16_t *a = table + k * CYCLE, *b = table + (nb - 1 - k) * CYCLE;
        memcpy(garde, a, sizeof(garde));
        memcpy(a, b, sizeof(garde));
        memcpy(b, garde, sizeof(garde));
    }
}

// Tous les cycles au même niveau : celui du plus pointu, qui garde sa crête.
static void egaliser(int16_t *table, int nb)
{
    uint32_t bas = UINT32_MAX;
    static uint32_t niveau[128];
    for (int k = 0; k < nb; k++)
    {
        uint64_t s = 0;
        for (int i = 0; i < CYCLE; i++)
            s += (uint32_t)(table[k * CYCLE + i] * table[k * CYCLE + i]);
        niveau[k] = racine_carree(s);
        bas = niveau[k] < bas ? niveau[k] : bas;
    }
    for (int k = 0; k < nb; k++)
    {
        const int32_t gain = niveau[k] ? (int32_t)(((uint64_t)bas << 15) / niveau[k]) : 0;
        for (int i = 0; i < CYCLE; i++)
        {
            int16_t *e = &table[k * CYCLE + i];
            *e = (int16_t)((*e * gain) >> 15);
        }
    }
}

// La table de « cle », dans une réserve neuve ; NULL : la prise est trop courte, ou plus de mémoire.
static int16_t *faire(uint32_t de, uint32_t a)
{
    const int nb = W.cle.cycles, fois = W.cle.lisse ? 1 : nb > 64 ? 2 : 4;
    int16_t *table = malloc((size_t)nb * (size_t)fois * CYCLE * sizeof(int16_t));
    if (!table)
        return NULL;
    // Le milieu du premier cycle et celui du dernier : que toute leur période soit dans ce qui sonne.
    uint32_t bord = bord_outil(a - de);
    if (!(W.cle.forte && par_les_outils(W.cle.prise, de, a, nb, table)))
    {
        bord = a - de > 4 * (W.cle.periode >> 8) ? W.cle.periode >> 8 : 0;
        if (!couper(W.cle.prise, W.cle.trames, de + bord, a - bord, W.cle.periode, nb, table))
        {
            free(table);
            return NULL;
        }
    }
    de += bord;
    a -= bord;
    if (W.cle.envers)
        retourner(table, nb);
    egaliser(table, nb);
    for (int k = nb * fois - 1; fois > 1 && k > 0; k--)
        memmove(table + k * CYCLE, table + k / fois * CYCLE, CYCLE * sizeof(int16_t));
    W.t.nb = nb * fois;
    W.t.cycles = nb;
    W.t.de = de;
    W.t.a = a;
    W.t.envers = W.cle.envers;
    return table;
}

// ---------------------------------------------------------------------------
// RATE et SCAN : ce qu'ils règlent du patch

int wave_attaque(int rate)
{
    // L'enveloppe : 0,001 × 10 000^(p / 127) s ; RATE : 0,2 × 100^(rate / 100) s. (Dix secondes au plus.)
    return borner((7306 * 2 + 127 * borner(rate, 0, 100) + 100) / 200, 0, 127);
}

int wave_vitesse(int rate)
{
    // Le LFO : 0,05 × 400^(p / 127) Hz, un tour en RATE.
    return borner((9762 * (100 - borner(rate, 0, 100)) + 5000) / 10000, 0, 127);
}

// Ce que valaient les réglages empruntés, dans R_WAVE_KEPT ; 0 : rien d'emprunté. SCAN n'en
// tient qu'une sorte à la fois : l'attaque du filtre, ou la vitesse et la forme du LFO.
#define GARDE_ENV 1
#define GARDE_LFO 129
_Static_assert(GARDE_LFO + 127 * 8 + 7 <= 2000, "la borne de R_WAVE_KEPT (reglages.c)");

static void rendre(int scan, int rate)
{
    const int garde = son_valeur(R_WAVE_KEPT);
    if (!garde || (garde < GARDE_LFO ? scan == WAVE_ENV : scan == WAVE_LFO || scan == WAVE_LOOP))
        return;
    son_regler(R_WAVE_KEPT, 0);
    if (garde < GARDE_LFO)
    {
        if (son_valeur(P_FA) == wave_attaque(rate))
            son_regler(P_FA, garde - GARDE_ENV);
        return;
    }
    if (son_valeur(P_LFO_VITESSE) == wave_vitesse(rate))
        son_regler(P_LFO_VITESSE, (garde - GARDE_LFO) / 8);
    if (son_valeur(P_LFO_FORME) == LFO_SCIE)
        son_regler(P_LFO_FORME, (garde - GARDE_LFO) % 8);
}

static void suivre(int id)
{
    const int scan = son_valeur(R_WAVE_SCAN), rate = son_valeur(R_WAVE_RATE);
    if (id == R_WAVE_SCAN)
        rendre(scan, rate);
    if (scan == WAVE_OFF)
        return;
    if (scan == WAVE_ENV)
    {
        if (!son_valeur(R_WAVE_KEPT))
            son_regler(R_WAVE_KEPT, GARDE_ENV + son_valeur(P_FA));
        son_regler(P_FA, wave_attaque(rate));
        return;
    }
    if (!son_valeur(R_WAVE_KEPT))
        son_regler(R_WAVE_KEPT, GARDE_LFO + 8 * son_valeur(P_LFO_VITESSE) + son_valeur(P_LFO_FORME));
    son_regler(P_LFO_VITESSE, wave_vitesse(rate));
    if (id == R_WAVE_SCAN)
        son_regler(P_LFO_FORME, scan == WAVE_LOOP ? LFO_SCIE : (son_valeur(R_WAVE_KEPT) - GARDE_LFO) % 8);
}

// ---------------------------------------------------------------------------
// Les accroches

bool wave_coupee(const son_t *s)
{
    if (type_choisi(s))
        return true;
    for (int id = R_WAVE_POSITION; id <= R_WAVE_SMOOTH; id++)
        if (son_lire(s, id) != REGLAGES[id].depart)
            return true;
    return false;
}

void cuire_wave(cuisson_t *c)
{
    const son_t *s = c->son;
    if (!wave_coupee(s))
        return;
    if (s == son() && (c->id == R_WAVE_SCAN || c->id == R_WAVE_RATE))
        suivre(c->id);
    uint32_t de = (uint32_t)((uint64_t)(uint32_t)son_lire(s, R_REC_START) * prise_freq() / 100),
             a = (uint32_t)((uint64_t)(uint32_t)son_lire(s, R_REC_END) * prise_freq() / 100);
    a = a > c->trames ? c->trames : a;
    if (!c->prise || de >= a)
        return;
    serrer(c->prise, &de, &a);
    int ecart;
    const uint32_t periode = periode_de_prise(c, de, a, &ecart);
    typeof(W.cle) cle;
    memset(&cle, 0, sizeof(cle));
    cle.prise = c->prise;
    cle.version = prise_version();
    cle.trames = c->trames;
    cle.de = de;
    cle.a = a;
    cle.periode = periode;
    cle.cycles = 16 << borner(son_lire(s, R_WAVE_CYCLES), 0, 3);
    cle.lisse = son_lire(s, R_WAVE_SMOOTH) != 0;
    cle.envers = son_lire(s, R_REC_REVERSE) != 0;
    cle.forte = labo_est_forte();
    if (!W.la || memcmp(&cle, &W.cle, sizeof(cle)))
    {
        free(W.avant);
        W.avant = W.ech;
        memcpy(&W.cle, &cle, sizeof(cle));
        W.la = true;
        W.ech = faire(de, a);
        W.t.ech = W.ech;
        W.t.serie++;
    }
    if (!W.ech)
        return;                 // celui du socle : la prise d'un trait
    // Une seule zone, celle de la prise choisie. Sa fin tourne sur le dernier cycle : qui ne
    // connaît pas les tables l'entend toute, puis tient sa note.
    sample_t *t = c->sample;
    memset(t, 0, sizeof(*t));
    t->frequence = SAMPLE_FREQ_PLEINE;
    t->canaux = 1;
    t->nb_zones = 1;
    t->cycle = CYCLE;
    t->nb_cycles = (uint16_t)W.t.nb;
    t->zones[0] = (sample_zone_t){ .ech = W.ech, .tete = (uint32_t)(W.t.nb - 1) * CYCLE, .boucle = CYCLE,
                                   .racine = (uint8_t)borner(SPECTRE_CYCLE_RACINE + ecart, 0, 127),
                                   .centiemes = SPECTRE_CYCLE_CENTIEMES, .derniere = 127 };
    *c->nb_tranches = 0;
}

// Le trajet dans la table, en 127es : d'où il part, et sur combien.
static void trajet(const son_t *s, int *depart, int *long_)
{
    // Un son d'avant les types dont POSITION n'a pas bougé : la place est celle de son nuage.
    const int position = son_lire(s, R_WAVE_POSITION);
    int p = type_choisi(s) || position ? (position * 127 + 50) / 100 : son_lire(s, R_CLOUD_POSITION);
    const int scan = son_lire(s, R_WAVE_SCAN);
    *long_ = scan == WAVE_OFF ? 0 : (son_lire(s, R_WAVE_DEPTH) * 127 + 50) / 100;
    if (scan == WAVE_LFO)
        p -= *long_ / 2;        // le LFO va et vient autour de POSITION
    *depart = borner(p, 0, 127 - *long_);
}

int wave_repos(const son_t *s)
{
    int depart, long_;
    trajet(s, &depart, &long_);
    return (son_lire(s, R_WAVE_SCAN) == WAVE_LFO ? depart + long_ / 2 : depart) * 65535 / 127;
}

void nuage_wave(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // En table d'ondes, le synthé n'écoute du nuage que la place et ce qui la pousse
    // (synthe.h) : ni la vitesse de la tête, ni la fenêtre. Loop passe donc par le LFO.
    int depart, long_;
    trajet(s, &depart, &long_);
    const int pousse = (son_lire(s, R_WAVE_DEPTH) * 63 + 50) / 100;
    bloc[G_LECTURE] = LECTURE_TABLE;
    bloc[G_GEL] = 0;
    bloc[G_PLACE] = (uint8_t)depart;
    switch (son_lire(s, R_WAVE_SCAN))
    {
        case WAVE_ENV:
            bloc[G_ENV_PLACE] = (uint8_t)(64 + pousse);
            break;
        case WAVE_LFO:
            bloc[G_PLACE] = (uint8_t)(depart + long_ / 2);
            bloc[G_LFO_PLACE] = (uint8_t)(64 + pousse);
            break;
        case WAVE_LOOP:
            // (Les dents de scie du LFO descendent : poussées à l'envers, elles montent.)
            bloc[G_PLACE] = (uint8_t)(depart + long_ / 2);
            bloc[G_LFO_PLACE] = (uint8_t)(64 - pousse);
            break;
        default:
            break;
    }
}

// ---------------------------------------------------------------------------
// Pour l'écran

const wave_table_t *wave_table(void)
{
    const sample_t *c = prise_cuite();
    return c && W.ech && c->cycle && c->zones[0].ech == W.ech ? &W.t : NULL;
}

void wave_cycle(const wave_table_t *t, int place, int16_t cycle[WAVE_CYCLE])
{
    const uint32_t ou = (uint32_t)((uint64_t)(uint32_t)borner(place, 0, 65535) * (uint32_t)(t->nb - 1) * 256 / 65535);
    const int k = (int)(ou >> 8), part = (int)(ou & 255);
    const int16_t *a = t->ech + k * CYCLE, *b = k < t->nb - 1 ? a + CYCLE : a;
    for (int i = 0; i < CYCLE; i++)
        cycle[i] = (int16_t)(a[i] + (((b[i] - a[i]) * part) >> 8));
}

uint32_t wave_trame(const wave_table_t *t, int place)
{
    const uint32_t loin = (uint32_t)((uint64_t)(t->a - 1 - t->de) * (uint32_t)borner(place, 0, 65535) / 65535);
    return t->envers ? t->a - 1 - loin : t->de + loin;
}

int wave_place_de(const wave_table_t *t, uint32_t trame)
{
    const uint32_t dernier = t->a - 1;
    trame = trame < t->de ? t->de : trame > dernier ? dernier : trame;
    return dernier > t->de ? (int)((uint64_t)(t->envers ? dernier - trame : trame - t->de) * 65535 / (dernier - t->de)) : 0;
}
