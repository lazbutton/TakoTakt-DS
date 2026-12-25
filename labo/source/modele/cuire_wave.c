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
#include "moteur/rendu_sample.h"

// En ARM : le Thumb de la DS n'a pas de produit sur 64 bits, il y passe par un appel.
#if defined(__arm__) && !defined(__ARM_64BIT_STATE)
#define EN_ARM __attribute__((target("arm"), noinline))
#define EN_ARM_LIGNE __attribute__((target("arm"), always_inline))
#else
#define EN_ARM
#define EN_ARM_LIGNE
#endif

#define CYCLE WAVE_CYCLE
#define CRETE 29204             // la plus haute crête de la table : 1 dB sous le plein, comme outil_cycles
#define CORR_UN 16384           // deux morceaux pareils
#define POINTS 160              // au plus, d'une comparaison
#define HZ_MIN 45
#define HZ_MAX 1100
#define RETARDS_MAX (2 * PRISE_FREQ / HZ_MIN + 2)
#define ENDROITS 4              // où l'on écoute la hauteur de la prise

_Static_assert(WAVE_CYCLE == SPECTRE_CYCLE, "les deux tables ont les mêmes cycles");

// Tout ce qui fait une table. Des nombres seuls, sans trou : on les compare à l'octet.
typedef struct
{
    uint32_t lignee;            // la prise : avance quand ses échantillons changent
    uint32_t trames;
    int32_t debut, fin, racine, fine, cycles, lisse, envers, forte;
} demande_t;

// Deux places : la table qui joue, et celle d'avant ou celle qu'on coupe. Un réglage remis
// où il était, X tenu puis lâché n'attendent pas.
typedef struct
{
    bool la;                    // « d » dit quelque chose (même qu'aucune table ne se coupe : ech à NULL)
    demande_t d;
    uint32_t periode;
    int ecart;                  // de combien de demi-tons ROOT s'écarte de la prise
    int16_t *ech;
    wave_table_t t;
} place_t;
static place_t P[2];
static int servie = -1;         // la place donnée au synthé

// Celle qu'on coupe : un cycle ou deux par image sur la DS, le son rempli entre deux.
// (D'un trait, un cycle de quelques millisecondes après l'autre, le son d'un Lab chargé ne
// rattrape plus son retard : mesuré, quarante secondes.)
#define REPOS 6                 // les images qu'elle attend : sous un réglage qu'on tire, chaque cran en demande une
static struct
{
    int place;                  // −1 : rien ne se coupe
    int attente;
    demande_t d;
    const int16_t *prise;
    uint32_t de, a, periode, ici;       // les milieux du premier cycle et du dernier
    int k, nb, fois;
    int16_t *ech;
    int16_t modele[WAVE_CYCLE];
} N = { .place = -1 };

static uint32_t lignee, version_vue, serie;
static bool en_recuisson;

static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

EN_ARM static uint32_t racine_carree(uint64_t v)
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
EN_ARM static int ressemblance(const int16_t *x, uint32_t large, uint32_t retard)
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
        if (o->nb > 1)
            souffler();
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
        // (Seize retards durent 14 ms sur la DS : sous un son chargé, il décrochait.)
        if (l % 4 == 0)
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
static uint32_t periode_de_prise(const int16_t *x, int dite, uint32_t de, uint32_t a, int *ecart)
{
    uint32_t periode = periode_de(dite), max = prise_freq() / HZ_MIN;
    oreille_t o = { .x = x };
    *ecart = 0;
    max = (a - de) * 2 / 5 < max ? (a - de) * 2 / 5 : max;
    o.large = max;
    o.nb = max > prise_freq() / HZ_MAX + 2 ? endroits(x, de, a, o.large + max + 1, o.ou) : 0;
    if (o.nb)
    {
        int force, autre = 0;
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
EN_ARM_LIGNE static inline int32_t entre(const int16_t *x, uint32_t p)
{
    const int16_t *q = x + (p >> 16);
    const int32_t f = (int32_t)(p >> 8 & 255), a = q[-1], b = q[0], c = q[1], d = q[2];
    const int32_t v = 2 * a - 5 * b + 4 * c - d + ((f * (3 * (b - c) + d - a)) >> 8);
    return b + ((f * (c - a + ((f * v) >> 8))) >> 9);
}

// Une période qui commence à la trame « ici » : elle se fond dans la suivante d'un bout à
// l'autre, donc se referme sans marche. En 256es.
EN_ARM static void couper_cycle(const int16_t *x, uint32_t ici, uint32_t periode, int32_t z[CYCLE])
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
EN_ARM static bool monter(int32_t z[CYCLE], int16_t y[CYCLE])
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

EN_ARM static int64_t accord(const int16_t *y, const int16_t *modele, int tour, int pas)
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

// Le cycle N.k de N.nb, pris de N.de à N.a, le premier d'abord.
static void couper_un(void)
{
    const int16_t *x = N.prise;
    const uint32_t trames = N.d.trames, periode = N.periode;
    int16_t y[CYCLE];
    int32_t z[CYCLE];
    const int k = N.k++;
    const uint32_t milieu = N.de + (uint32_t)((uint64_t)(N.a - 1 - N.de) * (unsigned)k / (unsigned)(N.nb - 1));
    // La période qu'il a là, près de celle du cycle d'avant, sinon à deux demi-tons de
    // celle de la prise : la hauteur bouge (un vibrato, une voix qui glisse).
    oreille_t o = { .x = x, .large = 2 * (periode >> 8), .nb = 1 };
    const uint32_t long_ = 3 * (periode >> 8) + (periode >> 9) + 4;
    if (long_ < trames)
    {
        int force;
        o.ou[0] = milieu > long_ / 2 ? milieu - long_ / 2 : 0;
        o.ou[0] = o.ou[0] + long_ > trames ? trames - long_ : o.ou[0];
        uint32_t la = sommet_pres(&o, N.ici, 20, long_ - o.large, &force);
        if (!la || force < NETTE)
            la = sommet_pres(&o, periode, 8, long_ - o.large, &force);
        const bool pres = la > periode - periode / 5 && la < periode + periode / 5;
        N.ici = la && force >= NETTE && pres ? la : periode;
    }
    const uint32_t long_deux = 2 * (N.ici >> 8) + 5;
    uint32_t debut = milieu > N.ici >> 8 ? milieu - (N.ici >> 8) : 1;
    debut = debut < 1 ? 1 : debut + long_deux > trames ? trames - long_deux : debut;
    couper_cycle(x, debut, N.ici, z);
    int16_t *cycle = N.ech + k * CYCLE;
    if (!monter(z, y))
    {
        // Un trou : le cycle d'avant y tient (au début, celui du modèle).
        memcpy(cycle, k ? cycle - CYCLE : N.modele, sizeof(y));
        return;
    }
    const int tour = tour_de(y, N.modele);
    for (int i = 0; i < CYCLE; i++)
    {
        cycle[i] = y[(i + tour) & (CYCLE - 1)];
        N.modele[i] = (int16_t)(k ? (3 * N.modele[i] + cycle[i]) / 4 : cycle[i]);
    }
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
EN_ARM static void egaliser(int16_t *table, int nb)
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
        souffler();
    }
}

// Le sample qui joue lit cette place : on n'y touche pas.
static bool lue(int i)
{
    const sample_t *s = prise_cuite();
    return s && P[i].ech && s->zones[0].ech == P[i].ech;
}

// La table est faite (ech à NULL : aucune ne se coupe là) : elle prend sa place.
static int poser(int16_t *ech, uint32_t de, uint32_t a)
{
    const int i = N.place, nb = N.nb * N.fois;
    if (ech)
    {
        if (N.d.envers)
            retourner(ech, N.nb);
        egaliser(ech, N.nb);
        for (int k = nb - 1; N.fois > 1 && k > 0; k--)
        {
            memmove(ech + k * CYCLE, ech + k / N.fois * CYCLE, CYCLE * sizeof(int16_t));
            souffler();
        }
    }
    P[i] = (place_t){ .la = true, .d = N.d, .periode = N.periode, .ecart = P[i].ecart, .ech = ech };
    P[i].t = (wave_table_t){ .ech = ech, .nb = nb, .cycles = N.nb, .de = de, .a = a, .envers = N.d.envers != 0, .serie = ++serie };
    N.ech = NULL;
    N.place = -1;
    return i;
}

// Commencer. Rend la place faite, si elle l'est déjà (trop courte pour deux périodes, ou
// ROOT seul a changé, qui ne dit que les touches) ; −1 : elle se coupe.
static int commencer(void)
{
    const int i = N.place;
    uint32_t de = (uint32_t)((uint64_t)(uint32_t)N.d.debut * prise_freq() / 100),
             a = (uint32_t)((uint64_t)(uint32_t)N.d.fin * prise_freq() / 100);
    a = a > N.d.trames ? N.d.trames : a;
    serrer(N.prise, &de, &a);
    souffler();
    int ecart;
    N.periode = periode_de_prise(N.prise, 100 * N.d.racine + N.d.fine, de, a, &ecart);
    if (servie >= 0 && P[servie].la && P[servie].periode == N.periode)
    {
        demande_t d = N.d;
        d.racine = P[servie].d.racine;
        d.fine = P[servie].d.fine;
        if (!memcmp(&d, &P[servie].d, sizeof(d)))
        {
            P[servie].d = N.d;
            P[servie].ecart = ecart;
            N.place = -1;
            return servie;
        }
    }
    free(P[i].ech);
    P[i] = (place_t){ .ecart = ecart };
    N.nb = N.d.cycles;
    N.fois = N.d.lisse ? 1 : N.nb > 64 ? 2 : 4;
    N.k = 0;
    N.ech = malloc((size_t)N.nb * (size_t)N.fois * CYCLE * sizeof(int16_t));
    if (!N.ech)
        return poser(NULL, de, a);
    // Le milieu du premier cycle et celui du dernier : que toute leur période soit dans ce qui sonne.
    if (N.d.forte && par_les_outils(N.prise, de, a, N.nb, N.ech))
    {
        const uint32_t bord = bord_outil(a - de);
        return poser(N.ech, de + bord, a - bord);
    }
    const uint32_t bord = a - de > 4 * (N.periode >> 8) ? N.periode >> 8 : 0;
    N.de = de + bord;
    N.a = a - bord;
    N.ici = N.periode;
    if (N.d.trames < 2 * (N.periode >> 8) + (N.periode >> 9) + 10)     // deux périodes, et de quoi suivre la note
    {
        free(N.ech);
        return poser(NULL, de, a);
    }
    // Le premier cycle monte de zéro, comme un sinus (une parabole par demi-tour).
    for (int j = 0; j < CYCLE; j++)
    {
        const int d = j & 127, v = d * (128 - d) * 4;
        N.modele[j] = (int16_t)(j < 128 ? v : -v);
    }
    return -1;
}

// « cycles » de plus. Rend la place, une fois la table faite.
static int avancer(int cycles)
{
    for (; cycles > 0 && N.k < N.nb; cycles--)
    {
        couper_un();
        souffler();
    }
    return N.k < N.nb ? -1 : poser(N.ech, N.de, N.a);
}

static int tout_couper(void)
{
    N.attente = 0;
    const int i = N.ech ? -1 : commencer();
    return i >= 0 ? i : avancer(N.nb);
}

static void abandonner(void)
{
    free(N.ech);
    N.ech = NULL;
    N.place = -1;
    N.attente = 0;
}

// Une table est prête : le son se recuit, et cuire_wave la donne.
static void donner_au_synthe(void)
{
    en_recuisson = true;
    prise_recuire();
    en_recuisson = false;
    // (Sous X tenu, rien n'a recuit : ce n'est pas une prise neuve pour autant.)
    version_vue = prise_version();
}

int wave_avance(void)
{
    return N.place < 0 ? -1 : N.attente || !N.ech ? 0 : N.k * 100 / N.nb;
}

void wave_avancer(int cycles)
{
    if (N.place < 0)
        return;
    int fait = -1;
    if (N.attente)
        fait = --N.attente ? -1 : commencer();
    else
        fait = avancer(cycles);
    if (fait >= 0)
        donner_au_synthe();
}

void wave_finir(void)
{
    if (N.place < 0)
        return;
    tout_couper();
    donner_au_synthe();
}

void wave_liberer(void)
{
    if (N.place >= 0)
        abandonner();
    for (int i = 0; i < 2; i++)
        if (P[i].la && !lue(i))
        {
            free(P[i].ech);
            P[i] = (place_t){ 0 };
            if (servie == i)
                servie = -1;
        }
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

// Une seule zone, celle de la prise choisie. Sa fin tourne sur le dernier cycle : qui ne
// connaît pas les tables l'entend toute, puis tient sa note. Sans table : celui du socle,
// la prise d'un trait.
static void servir(cuisson_t *c, int i)
{
    servie = i;
    if (!P[i].ech)
        return;
    sample_t *t = c->sample;
    memset(t, 0, sizeof(*t));
    t->frequence = SAMPLE_FREQ_PLEINE;
    t->canaux = 1;
    t->nb_zones = 1;
    t->cycle = CYCLE;
    t->nb_cycles = (uint16_t)P[i].t.nb;
    t->zones[0] = (sample_zone_t){ .ech = P[i].ech, .tete = (uint32_t)(P[i].t.nb - 1) * CYCLE, .boucle = CYCLE,
                                   .racine = (uint8_t)borner(SPECTRE_CYCLE_RACINE + P[i].ecart, 0, 127),
                                   .centiemes = SPECTRE_CYCLE_CENTIEMES, .derniere = 127 };
    *c->nb_tranches = 0;
}

void cuire_wave(cuisson_t *c)
{
    const son_t *s = c->son;
    if (en_recuisson)
        version_vue = prise_version();
    else if (version_vue != prise_version())
    {
        version_vue = prise_version();
        lignee++;
    }
    if (!wave_coupee(s))
        return;
    if (s == son() && (c->id == R_WAVE_SCAN || c->id == R_WAVE_RATE))
        suivre(c->id);
    demande_t d;
    memset(&d, 0, sizeof(d));
    d.lignee = lignee;
    d.trames = c->trames;
    d.debut = son_lire(s, R_REC_START);
    d.fin = son_lire(s, R_REC_END);
    d.racine = son_lire(s, R_REC_ROOT);
    d.fine = son_lire(s, R_REC_FINE);
    d.cycles = 16 << borner(son_lire(s, R_WAVE_CYCLES), 0, 3);
    d.lisse = son_lire(s, R_WAVE_SMOOTH) != 0;
    d.envers = son_lire(s, R_REC_REVERSE) != 0;
    d.forte = labo_est_forte();
    if (!c->prise || d.debut >= d.fin || (uint64_t)(uint32_t)d.debut * prise_freq() / 100 >= c->trames)
        return;

    for (int i = 0; i < 2; i++)
        if (P[i].la && !memcmp(&P[i].d, &d, sizeof(d)))
        {
            abandonner();           // une autre en route n'a plus d'objet
            servir(c, i);
            return;
        }
    // En attendant, la table d'avant de la même prise ; sinon la note du socle.
    const bool avant = servie >= 0 && P[servie].ech && P[servie].d.lignee == lignee;
    if (N.place < 0 || memcmp(&N.d, &d, sizeof(d)))
    {
        abandonner();
        N.place = lue(0) ? 1 : lue(1) ? 0 : servie == 0 ? 1 : 0;
        N.attente = REPOS;
        N.d = d;
        N.prise = c->prise;
    }
    // La machine forte la coupe sur-le-champ ; un rendu en sample ne peut pas attendre.
    if (d.forte || rendu()->etat == RENDU_EN_COURS)
        servir(c, tout_couper());
    else if (avant)
        servir(c, servie);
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
    return c && servie >= 0 && P[servie].ech && c->cycle && c->zones[0].ech == P[servie].ech ? &P[servie].t : NULL;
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
