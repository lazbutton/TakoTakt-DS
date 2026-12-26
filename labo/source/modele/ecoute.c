// Ce que le Lab entend (voir ecoute.h).
//
// Une seule oreille, en direct comme sur une prise finie. Le son y passe trame
// par trame, à 16 kHz ; toutes les 16 trames (une milliseconde : un pas), deux
// niveaux :
//
//   niveau   le son et, plus fort, ses écarts d'une trame à l'autre : les aigus
//            d'une charley, d'un « s », y comptent autant qu'une grosse caisse ;
//   voix     le son sous 750 Hz : les voyelles, sans leurs consonnes.
//
// Un coup est là où « niveau » monte d'un coup ; une syllabe, une bosse de « voix »
// entre deux creux. C'est l'idée des tranches (chercher_attaques de
// prise_cuite.c), qui ne lisent, elles, que la prise gardée, entière et d'un
// trait : l'essai vérifie que les deux coupent aux mêmes endroits.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/accords.h"
#include "ds/micro.h"
#include "modele/ecoute.h"
#include "modele/outils_temps.h"
#include "moteur/moteur.h"

// Les boucles chaudes en ARM sur la DS (le reste est en Thumb).
#ifdef ARM9
#define EN_ARM __attribute__((target("arm"), noinline))
#else
#define EN_ARM
#endif

#define PAS 16                                      // trames à 16 kHz

static inline uint32_t umin(uint32_t a, uint32_t b) { return a < b ? a : b; }
static inline uint32_t umax(uint32_t a, uint32_t b) { return a > b ? a : b; }
static inline int32_t absolu(int32_t v) { return v < 0 ? -v : v; }

// Les trames de la prise pour une d'ici : 1, ou 2 à 32 kHz.
static inline uint32_t fois(void) { return prise_freq() > 24000 ? 2 : 1; }

// Le logarithme en base 2 de v (au moins 1), en Q16 : un bit par carré.
static int32_t log2_q16(uint32_t v)
{
    const int e = 31 - __builtin_clz(v);
    uint64_t m = (uint64_t)v << (31 - e);
    int32_t r = e << 16;
    for (int bit = 1 << 15; bit; bit >>= 1)
    {
        m = m * m >> 31;
        if (m >> 32)
        {
            m >>= 1;
            r += bit;
        }
    }
    return r;
}

// ---------------------------------------------------------------------------
// La hauteur
//
// La ressemblance du son avec lui-même décalé, comme la note de la prise
// (prise_note, qui fait foi une fois la prise finie), mais en entiers et par
// morceaux d'une milliseconde et demie : le micro ouvert, l'écran suit. Les
// petits décalages se comparent à 16 kHz, les grands à 8 ; la période trouvée se
// précise ensuite à 16 kHz, à une, deux, quatre et huit fois. Les aigus sont
// adoucis d'abord (1 2 1) : les harmoniques d'une note haute tomberaient entre
// deux trames, et feraient croire à l'octave du dessous.

#define FENETRE   512               // 31 ms, à 16 kHz
#define FENETRE_8 352               // 43 ms, à 8
#define LAGS_16   41                // de 0 à 40 trames ; puis de 42 à 330 (50 Hz), de deux en deux
#define CLAIRE    2458              // 0,6 : en dessous, du bruit
#define LOG2_DO0  866297            // log2(16384 × 256 / 440) : la justesse du synthé (prise.c)

_Static_assert(LAGS_16 + 145 == ECOUTE_LAGS && FENETRE_8 + 165 <= ECOUTE_SON / 2, "les décalages");

static inline int lag(int i) { return i < LAGS_16 ? i : 2 * (i - 20); }

EN_ARM static int32_t produit(const int16_t *a, const int16_t *b, int n)
{
    int32_t s = 0;
    for (int i = 0; i < n; i++)
        s += a[i] * b[i];
    return s;
}

// h->son à ±1000 (les sommes de 512 produits tiennent en 32 bits) et sa moitié ;
// faux : du silence.
EN_ARM static bool hauteur_preparer(ecoute_hauteur_t *h)
{
    int16_t *x = h->son;
    int32_t crete = 0, somme = 0, ecarts = 0;
    for (int i = 0; i < ECOUTE_SON; i++)
    {
        const int32_t v = absolu(x[i]);
        somme += v;
        if (v > crete)
            crete = v;
    }
    h->force = somme / ECOUTE_SON;
    h->clarte = 0;
    h->cents = -1;
    h->aigu = 0;
    if (crete < 64)
        return false;
    const int32_t g = 1000 * 32768 / crete;
    somme = 1;
    for (int i = 0; i < ECOUTE_SON; i++)
    {
        x[i] = (int16_t)((x[i] * g) >> 15);
        somme += absolu(x[i]);
        if (i)
            ecarts += absolu(x[i] - x[i - 1]);
    }
    h->aigu = 64 * ecarts / somme;
    int32_t avant = x[0];
    for (int i = 0; i < ECOUTE_SON; i++)
    {
        const int32_t v = x[i], apres = i + 1 < ECOUTE_SON ? x[i + 1] : v;
        x[i] = (int16_t)((avant + 2 * v + apres + 2) >> 2);
        avant = v;
    }
    for (int i = 0; i < ECOUTE_SON / 2; i++)
        h->moitie[i] = x[2 * i];
    return true;
}

static void hauteur_comparer(ecoute_hauteur_t *h, int de, int a)
{
    for (int i = de; i < a; i++)
    {
        const bool plein = i < LAGS_16;
        const int16_t *w = plein ? h->son : h->moitie;
        const int n = plein ? FENETRE : FENETRE_8, t = plein ? i : i - 20;
        if (i == 0 || i == LAGS_16)
        {
            h->e0 = produit(w, w, n);
            h->et = produit(w + t, w + t, n);
        }
        h->v[i] = (int16_t)(2 * produit(w, w + t, n) / (((h->e0 + h->et) >> 12) + 1));
        h->et += w[t + n] * w[t + n] - w[t] * w[t];
    }
}

// À 16 kHz, décalé de m trames, en Q20.
static int32_t repete(const ecoute_hauteur_t *h, int32_t e0, int m)
{
    const int16_t *w = h->son;
    return (int32_t)((int64_t)produit(w, w + m, FENETRE) * (1 << 21) / ((int64_t)e0 + produit(w + m, w + m, FENETRE) + 1));
}

static void hauteur_conclure(ecoute_hauteur_t *h)
{
    const int16_t *v = h->v;
    int i = 1, haut = 0;
    while (i < ECOUTE_LAGS - 1 && v[i] > 0)
        i++;
    for (int k = i; k < ECOUTE_LAGS - 1; k++)
        if (v[k] > haut)
            haut = v[k];
    h->clarte = (int)umin((uint32_t)haut, 4096);
    if (haut < CLAIRE)
        return;

    // Le premier sommet presque aussi haut que le plus haut : les suivants sont ses
    // multiples. Un sommet de quelques trames tombe entre deux décalages.
    int32_t periode = 0;            // Q8
    for (; i < ECOUTE_LAGS - 1 && !periode; i++)
    {
        const int32_t a = v[i - 1], b = v[i], c = v[i + 1], d = a - 2 * b + c;
        if (b < a || b < c || d >= 0)
            continue;
        if (16 * (b - (a - c) * (a - c) / (8 * d)) >= (lag(i) < 8 ? 13 : 14) * haut)
            periode = 256 * lag(i) + (a - c) * 128 * (lag(i + 1) - lag(i)) / d;
    }
    if (periode < 256)
        return;

    const int32_t e0 = produit(h->son, h->son, FENETRE);
    for (int k = 1; k <= 8; k *= 2)
    {
        const int pas = (int)umax((uint32_t)periode >> 13, 1);      // un trente-deuxième de période
        int m = (k * periode + 128) >> 8, tours = 0;
        if (m <= 4 * pas || m + 4 * pas + FENETRE > ECOUTE_SON)
        {
            if (k == 1)
                continue;
            break;
        }
        int32_t a = repete(h, e0, m - pas), b = repete(h, e0, m), c = repete(h, e0, m + pas);
        for (; tours < 3 && (a > b || c > b); tours++)
        {
            const int vers = a > c ? -pas : pas;
            const int32_t neuf = repete(h, e0, m + 2 * vers);
            m += vers;
            if (vers < 0)
            {
                c = b;
                b = a;
                a = neuf;
            }
            else
            {
                a = b;
                b = c;
                c = neuf;
            }
        }
        const int32_t d = a - 2 * b + c;
        // Trop loin pour un son qui bouge : ce qu'on a suffit.
        if (a > b || c > b || d >= 0 || b < 192 * h->clarte)
            break;
        periode = (int32_t)((256 * m + (int64_t)(a - c) * 128 * pas / d) / k);
    }
    const int32_t cents = 6900 + (((LOG2_DO0 - log2_q16((uint32_t)periode)) * 1200 + 32768) >> 16);
    h->cents = cents >= 0 && cents < 12750 ? cents : -1;
}

// h->son est rempli : h->etape à 0, puis ceci tant qu'il rend vrai.
static bool hauteur_avancer(ecoute_hauteur_t *h)
{
    // Autant de travail à chaque fois : 21 décalages à 16 kHz, 29 à 8.
    static const uint8_t BORNES[] = { 0, 21, LAGS_16, 70, 99, 128, 157, ECOUTE_LAGS };
    const int k = h->etape++;
    if (k == 0)
        return hauteur_preparer(h);
    if (k < (int)sizeof(BORNES))
    {
        hauteur_comparer(h, BORNES[k - 1], BORNES[k]);
        return true;
    }
    hauteur_conclure(h);
    return false;
}

// ---------------------------------------------------------------------------
// La note tenue, en direct : trois mesures sur les cinq dernières (0,8 s) qui
// s'accordent. Elle reste une seconde après la voix.

#define ACCORD    70                // centièmes : un vibrato y tient (comme prise.c)
#define SANS_NOTE_MAX 8             // mesures

static int milieu_de(int16_t *v, int n)
{
    for (int i = 1; i < n; i++)
        for (int k = i; k > 0 && v[k - 1] > v[k]; k--)
        {
            const int16_t t = v[k];
            v[k] = v[k - 1];
            v[k - 1] = t;
        }
    return n ? v[n / 2] : 0;
}

static void note_poser(ecoute_t *e, int cents)
{
    e->note = (cents + 50) / 100;
    e->centiemes = cents - 100 * e->note;
}

static void note_en_direct(ecoute_t *e, int cents)
{
    int16_t v[ECOUTE_RECENTES];
    int n = 0, accord = 0, somme = 0;
    memmove(e->recentes, e->recentes + 1, (ECOUTE_RECENTES - 1) * sizeof(e->recentes[0]));
    e->recentes[ECOUTE_RECENTES - 1] = (int16_t)cents;
    for (int i = 0; i < ECOUTE_RECENTES; i++)
        if (e->recentes[i] >= 0)
            v[n++] = e->recentes[i];
    const int milieu = milieu_de(v, n);
    for (int i = 0; i < n; i++)
        if (absolu(v[i] - milieu) <= ACCORD)
        {
            somme += v[i];
            accord++;
        }
    if (accord >= 3)
    {
        note_poser(e, (somme + accord / 2) / accord);
        e->sans_note = 0;
    }
    else if (++e->sans_note >= SANS_NOTE_MAX)
    {
        e->note = PRISE_SANS_NOTE;
        e->centiemes = 0;
    }
}

// ---------------------------------------------------------------------------
// Les coups
//
// Le niveau des 12 pas qui viennent contre celui des 24 qui précèdent ; là où il
// monte le plus à 20 pas à la ronde, et d'au moins la moitié, un coup.

#define APRES 12
#define AVANT 24
#define ECART 20
#define FAIBLE 40                   // un coup : au moins un quarantième du plus fort
#define FAIBLE_VOIX 12              // une syllabe : un douzième
#define MUET   64                   // en dessous, le dernier bit d'un convertisseur

static inline uint32_t *niveau(ecoute_t *e, uint32_t k) { return &e->niveau[k % ECOUTE_ANNEAU]; }
static inline uint32_t *montee(ecoute_t *e, uint32_t k) { return &e->montee[k % ECOUTE_MONTEES]; }

static uint32_t moyenne(ecoute_t *e, uint32_t de, uint32_t a)
{
    uint32_t s = 0;
    for (uint32_t k = de; k != a; k++)
        s += *niveau(e, k);
    return s / (a - de);
}

static uint32_t trame_du_pas(const ecoute_t *e, uint32_t k)
{
    return e->origine + (k > e->premier ? k - e->premier : 0) * PAS * fois();
}

// Les plus faibles s'en vont quand un plus fort arrive.
static int elaguer(ecoute_attaque_t *t, int nb, uint32_t seuil)
{
    int n = 0;
    for (int i = 0; i < nb; i++)
        if (t[i].force >= seuil)
            t[n++] = t[i];
    return n;
}

// Le dernier coup est-il retombé ? Ce qu'il en reste, des pas de à a, contre ce
// qu'il était.
static void juger(ecoute_t *e, uint32_t de, uint32_t a)
{
    e->juger = false;
    if (!e->nb_coups || e->coups[e->nb_coups - 1].ou != trame_du_pas(e, e->a_juger))
        return;                     // élagué
    e->coups[e->nb_coups - 1].sec = a == de || 100 * (moyenne(e, de, a) >> 4) < 62 * (e->juge_haut >> 4);
}

static void un_coup(ecoute_t *e, uint32_t p)
{
    // Le pas où il commence : le premier à prendre le huitième de la montée.
    uint32_t avant = 0, haut = 0, ici = p;
    for (uint32_t k = p - 16; k != p - 6; k++)
        avant = umax(avant, *niveau(e, k));
    for (uint32_t k = p - 3; k != p + 14; k++)
        haut = umax(haut, *niveau(e, k));
    if (haut > avant)
        for (ici = p - 6; ici != p + 14 && *niveau(e, ici) < avant + (haut - avant) / 8; ici++)
            ;
    if (e->juger)
        juger(e, ici - 16, ici - e->a_juger >= 40 ? ici - 4 : ici - 16);    // trop serrés pour le dire : des coups
    if (e->nb_coups == ECOUTE_ATTAQUES_MAX)
        return;
    e->coups[e->nb_coups++] = (ecoute_attaque_t){ .ou = trame_du_pas(e, ici), .force = *montee(e, p) };
    e->juger = true;
    e->a_juger = ici;
    e->juge_haut = moyenne(e, ici, ici + APRES);
}

static void chercher_coup(ecoute_t *e, uint32_t k)
{
    const uint32_t apres = e->s_apres / APRES, avant = e->s_avant / AVANT, c = k - (APRES - 1), p = c - ECART;
    if (apres > e->haut)
    {
        e->haut = apres;
        e->nb_coups = elaguer(e->coups, e->nb_coups, e->haut / FAIBLE);
    }
    const bool monte = 5 * apres >= 8 * avant && apres > MUET && (!e->vive || apres > 4 * e->fond);
    *montee(e, c) = monte && apres > avant ? apres - avant : 0;

    const uint32_t m = *montee(e, p);
    if ((int32_t)(p - e->premier) >= 0 && m > e->haut / FAIBLE)
    {
        bool sommet = true;
        for (int j = 1; j <= ECART && sommet; j++)
            sommet = *montee(e, p - (uint32_t)j) < m && *montee(e, p + (uint32_t)j) <= m;
        if (sommet)
            un_coup(e, p);
    }
    if (e->juger && k - e->a_juger >= 96)
        juger(e, e->a_juger + 72, e->a_juger + 96);
}

// ---------------------------------------------------------------------------
// Les syllabes : le niveau de la voix sur 32 pas monte de 4 dB depuis son creux,
// puis en redescend d'autant.

#define LARGE 32

// Où commence la syllabe dont la voyelle monte, au pas k : au plus calme depuis
// le sommet de la précédente, puis dès que le son revient. Sa consonne en est.
static uint32_t debut_de_syllabe(ecoute_t *e, uint32_t k)
{
    uint32_t de = k - (ECOUTE_ANNEAU - 16), bas = UINT32_MAX, haut = 0, ici;
    if ((int32_t)(e->premier - de) > 0)
        de = e->premier;
    if ((int32_t)(e->veille - de) > 0)
        de = e->veille;
    if ((int32_t)(k - 5 - de) <= 0)
        return de;
    // Le niveau autour du pas j, sur huit : une somme qui glisse.
    ici = de;
    uint32_t n = 0, la;
    for (uint32_t j = de - 3; j != de + 5; j++)
        n += *niveau(e, j);
    la = n;
    for (uint32_t j = de; j != k - 4; j++)
    {
        if (j != de)
            n += *niveau(e, j + 4) - *niveau(e, j - 4);
        if (n < bas)
        {
            bas = n;
            ici = j;
            la = n;
            haut = 0;
        }
        haut = umax(haut, n);
    }
    for (; ici != k - 5 && la <= bas + (haut - bas) / 10; ici++)
        la += *niveau(e, ici + 5) - *niveau(e, ici - 3);
    return ici;
}

static void chercher_syllabe(ecoute_t *e, uint32_t k)
{
    const uint32_t m = e->s_voix / LARGE;
    if (!e->en_haut)
    {
        if (m < e->creux)
            e->creux = m;
        if (5 * m <= 8 * e->creux || m <= e->haut_voix / FAIBLE_VOIX || (e->vive && m <= 3 * e->fond_voix))
            return;
        if (e->nb_syllabes < ECOUTE_ATTAQUES_MAX)
            e->syllabes[e->nb_syllabes++] = (ecoute_attaque_t){ 0 };
        e->en_haut = true;
        e->veille = e->sommet_pas;
        e->sommet = e->placee = 0;
    }
    ecoute_attaque_t *la = &e->syllabes[e->nb_syllabes - 1];
    if (m > e->sommet)
    {
        e->sommet = la->force = m;
        e->sommet_pas = k;
        // Elle monte encore : sa place se revoit à chaque doublement. Un frémissement
        // d'avant n'en est pas le début.
        if (m >= 2 * e->placee)
        {
            e->placee = m;
            la->ou = trame_du_pas(e, debut_de_syllabe(e, k));
        }
    }
    else if (5 * m < 3 * e->sommet)
    {
        e->en_haut = false;
        e->creux = m;
    }
    if (m > e->haut_voix)
    {
        e->haut_voix = m;
        e->nb_syllabes = elaguer(e->syllabes, e->nb_syllabes, m / FAIBLE_VOIX);
    }
}

// ---------------------------------------------------------------------------
// L'oreille

// Le souffle : les creux du niveau. Il descend vite et remonte lentement (du
// quart par seconde) : une voix qui dure ne le fait pas monter trop.
static uint32_t suivre_fond(uint32_t fond, uint32_t m, uint32_t k)
{
    if (!fond)
        return m + 1;
    return m < fond ? fond - (fond - m + 3) / 4 : fond + (fond >> 10) + (k % 64 == 0);
}

static void pas_fini(ecoute_t *e)
{
    const uint32_t k = e->pas++, n = e->somme / PAS, v = e->somme_grave / PAS;
    e->somme = e->somme_grave = 0;
    e->dans_pas = 0;
    const uint32_t passe = *niveau(e, k - APRES);
    e->s_avant += passe - *niveau(e, k - APRES - AVANT);
    e->s_apres += n - passe;
    e->s_voix += v - e->voix[(k - LARGE) % ECOUTE_ANNEAU];
    *niveau(e, k) = n;
    e->voix[k % ECOUTE_ANNEAU] = v;

    if (e->vive && k >= APRES + AVANT && k % 4 == 0)
    {
        e->fond = suivre_fond(e->fond, e->s_avant / AVANT, k);
        e->fond_voix = suivre_fond(e->fond_voix, e->s_voix / LARGE, k);
    }
    if (e->vive && k < APRES + AVANT)
        return;                         // rien ne se sait encore du souffle
    chercher_coup(e, k);
    chercher_syllabe(e, k);

    // La hauteur : 66 ms de son, puis un morceau de calcul tous les dix pas.
    if (!e->vive)
        return;
    if (e->rempli == ECOUTE_SON)
    {
        e->rempli = -1;
        e->h.etape = 0;
        if (e->s_avant / AVANT < 3 * e->fond && e->s_voix / LARGE < 3 * e->fond_voix)
        {
            e->rempli = 0;
            note_en_direct(e, -1);
        }
    }
    else if (e->rempli < 0 && k % 10 == 0 && !hauteur_avancer(&e->h))
    {
        e->rempli = 0;
        note_en_direct(e, e->h.cents);
    }
}

// n trames d'un même pas.
EN_ARM static void lire_trames(ecoute_t *e, const int16_t *x, int n)
{
    int32_t continu = e->continu, avant = e->avant, grave = e->grave;
    uint32_t s = 0, g = 0;
    int16_t *garde = e->vive && e->rempli >= 0 ? e->h.son + e->rempli : NULL;
    for (int i = 0; i < n; i++)
    {
        const int32_t y = x[i] - (continu >> 14);
        continu += y * 16;                      // il suit en 62 ms
        s += (uint32_t)(absolu(y) + 4 * absolu(y - avant));
        avant = y;
        grave += (y * 16 - grave) >> 2;         // Q4
        g += (uint32_t)absolu(grave) >> 4;
        if (garde)
            garde[i] = (int16_t)(y < -32768 ? -32768 : y > 32767 ? 32767 : y);
    }
    e->continu = continu;
    e->avant = avant;
    e->grave = grave;
    e->somme += s;
    e->somme_grave += g;
    e->dans_pas += n;
    if (garde)
        e->rempli += n;
}

static void entendre(ecoute_t *e, const int16_t *x, uint32_t nb)
{
    while (nb)
    {
        const uint32_t n = umin(nb, (uint32_t)(PAS - e->dans_pas));
        lire_trames(e, x, (int)n);
        x += n;
        nb -= n;
        if (e->dans_pas == PAS)
            pas_fini(e);
    }
}

// À la fréquence de la prise : à 32 kHz, deux trames en font une.
static void entendre_prise(ecoute_t *e, const int16_t *x, uint32_t nb)
{
    if (fois() == 1)
    {
        entendre(e, x, nb);
        return;
    }
    if (e->boiteuse && nb)
    {
        const int16_t y = (int16_t)((e->impaire + x[0]) >> 1);
        e->boiteuse = false;
        entendre(e, &y, 1);
        x++;
        nb--;
    }
    int16_t demi[64];
    while (nb >= 2)
    {
        const uint32_t n = umin(nb / 2, 64);
        for (uint32_t i = 0; i < n; i++)
            demi[i] = (int16_t)((x[2 * i] + x[2 * i + 1]) >> 1);
        entendre(e, demi, n);
        x += 2 * n;
        nb -= 2 * n;
    }
    if (nb)
    {
        e->impaire = x[0];
        e->boiteuse = true;
    }
}

static void sans_tempo(ecoute_t *e)
{
    e->milli_bpm = 0;
    e->temps = 0;
    e->debut = e->fin = 0;
}

// Les comptes repartent ; ce que l'oreille sait du son qui passe (le souffle, le
// continu, le dernier quart de seconde) reste.
static void recompter(ecoute_t *e)
{
    e->nb_coups = e->nb_syllabes = 0;
    sans_tempo(e);
    e->haut = e->haut_voix = 0;
    e->juger = e->en_haut = e->boiteuse = false;
    e->creux = UINT32_MAX;
    e->somme = e->somme_grave = 0;
    e->dans_pas = 0;
    e->premier = e->pas;
    e->sommet_pas = e->veille = e->pas;
    if (e->rempli > 0)
        e->rempli = 0;
}

void ecoute_ouvrir(ecoute_t *e)
{
    memset(e, 0, sizeof(*e));
    e->vive = true;
    e->note = PRISE_SANS_NOTE;
    e->type = ECOUTE_RIEN;
    for (int i = 0; i < ECOUTE_RECENTES; i++)
        e->recentes[i] = -1;
    e->sans_note = SANS_NOTE_MAX;
    recompter(e);
}

void ecoute_bloc(ecoute_t *e, const int16_t *pcm, uint32_t nb)
{
    if (!e->ouverte && nb)
    {
        // Le zéro du convertisseur n'est pas au milieu.
        const uint32_t n = umin(nb, 256);
        int32_t somme = 0;
        for (uint32_t i = 0; i < n; i++)
            somme += pcm[i];
        e->continu = somme / (int32_t)n * 16384;
        e->ouverte = true;
    }
    entendre_prise(e, pcm, nb);
}

void ecoute_micro(ecoute_t *e)
{
    static int16_t recu[1024];          // plus d'une image, à 32 kHz
    // La capture est à micro.c, qui ne la montre que pour la lire : micro_avancer
    // lui donne les mêmes trames, mais personne d'autre ne les entend.
    capture_t *c = (capture_t *)micro_capture();
    uint32_t n;
    do
    {
        n = micro_ecouter(recu, sizeof(recu) / sizeof(recu[0]));
        capture_bloc(c, recu, n);
        if (c->etat != CAPTURE_PREND && c->etat != CAPTURE_FINIE)
        {
            if (e->suit_prise)
                recompter(e);
            e->suit_prise = false;
            ecoute_bloc(e, recu, n);
        }
    } while (n == sizeof(recu) / sizeof(recu[0]));

    if (c->etat != CAPTURE_PREND && c->etat != CAPTURE_FINIE)
        return;
    if (!e->suit_prise || c->nb < e->lues)
    {
        recompter(e);
        e->suit_prise = true;
        e->lues = 0;
    }
    ecoute_bloc(e, c->pcm + e->lues, c->nb - e->lues);
    e->lues = c->nb;
}

// ---------------------------------------------------------------------------
// Le tempo des coups
//
// Un tempo est une grille de doubles croches où tombent les coups. À chaque
// tempo de 60 à 220, les coups se rangent sur le cercle d'un temps : plus ils y
// sont ensemble (et sur celui d'une croche, d'une double croche), mieux il va ;
// entre un tempo et son double, le plus proche de 125. Puis la grille se cale sur
// eux, de proche en proche, aux moindres carrés. Des trames à 16 kHz.

#define TEMPS_LENT   16364          // un temps à 60, en trames
#define TEMPS_VITE   4463           // à 220
#define TEMPS_MILIEU 847994         // log2 de celui de 125, en Q16
#define MILLI_BPM    981855000ll    // milli_bpm = ceci / les trames d'un temps
#define COUPS_CHERCHE 64            // le tempo se cherche sur les premiers, dix secondes au plus
#define COUPS_MIN    5
#define JUSTE        12             // pour cent d'une double croche : à sa place (15 ms à 124)
#define BOUCLE_MIN   8              // coups : moins, et le hasard les range aussi bien
#define SUR          60             // la confiance d'outil_tempo qui suffit seule

// Le cosinus d'un tour en 256, en Q12, par deux paraboles.
static inline int32_t cosinus(uint32_t tour)
{
    const int32_t a = absolu((int8_t)tour);
    return a <= 64 ? 4096 - a * a : (128 - a) * (128 - a) - 4096;
}

static inline int32_t rayon(int32_t x, int32_t y)
{
    x = absolu(x);
    y = absolu(y);
    return x > y ? x + 3 * y / 8 : y + 3 * x / 8;
}

static struct
{
    int32_t t[ECOUTE_ATTAQUES_MAX];     // la place de chaque coup, depuis le premier
    int32_t p[ECOUTE_ATTAQUES_MAX];     // son poids, de 16 à 64
    int nb;
} G;

static void coups_poser(const ecoute_t *e)
{
    uint32_t fort = 1;
    G.nb = e->nb_coups;
    for (int i = 0; i < G.nb; i++)
        fort = umax(fort, e->coups[i].force);
    for (int i = 0; i < G.nb; i++)
    {
        G.t[i] = (int32_t)((e->coups[i].ou - e->coups[0].ou) / fois());
        G.p[i] = 16 + (int32_t)((uint64_t)48 * e->coups[i].force / fort);
    }
}

// Le temps qui va le mieux aux coups, en trames ; 0 : aucun.
EN_ARM static int32_t chercher_temps(void)
{
    int32_t mieux = 0, temps = 0, somme = 0;
    int n = 0;
    for (; n < G.nb && n < COUPS_CHERCHE && G.t[n] < 10 * TEMPS_LENT; n++)
        somme += G.p[n];
    for (int32_t t = TEMPS_VITE; t <= TEMPS_LENT && somme; t += t / 666)
    {
        const uint32_t inverse = UINT32_MAX / (uint32_t)t;
        int32_t c[3] = { 0 }, s[3] = { 0 };
        for (int i = 0; i < n; i++)
        {
            uint32_t tour = (uint32_t)G.t[i] * inverse;
            for (int k = 0; k < 3; k++, tour *= 2)
            {
                c[k] += G.p[i] * cosinus(tour >> 24);
                s[k] += G.p[i] * cosinus((tour >> 24) - 64);
            }
        }
        const int32_t ensemble = (6 * (rayon(c[0], s[0]) / somme) + 4 * (rayon(c[1], s[1]) / somme)
                                  + 6 * (rayon(c[2], s[2]) / somme)) / 16;
        const int32_t o = (log2_q16((uint32_t)t) - TEMPS_MILIEU) >> 8;      // l'écart à 125, en 256es d'octave
        const int32_t note = ensemble * 1024 / (1024 + o * o / 56);
        if (note > mieux)
        {
            mieux = note;
            temps = t;
        }
    }
    return temps;
}

static inline int32_t arrondi(int32_t v, int32_t q) { return v >= 0 ? (v + q / 2) / q : -((-v + q / 2) / q); }

// La grille d'un temps (en Q4), calée sur les coups : rend le temps, en Q8, et la
// place de sa première ligne en Q4. fige : le tempo est déjà juste, seule la
// place se cherche.
static int32_t caler(int32_t temps_q4, bool fige, int32_t *phase)
{
    int32_t q = temps_q4 * 4;           // une double croche, en Q8
    int32_t mieux = INT32_MAX, place = 0;
    for (int i = 0; i < G.nb && i < COUPS_CHERCHE; i++)
    {
        int32_t ecarts = 0;
        for (int j = 0; j < G.nb && j < COUPS_CHERCHE; j++)
        {
            const int32_t d = (G.t[j] - G.t[i]) * 16;
            ecarts += G.p[j] * (absolu(d - arrondi(d, q / 16) * (q / 16)) >> 4);
        }
        if (ecarts < mieux)
        {
            mieux = ecarts;
            place = G.t[i] * 16;
        }
    }
    const int32_t fin = G.t[G.nb - 1];
    for (int32_t portee = 8 * (temps_q4 / 16);; portee *= 2)
    {
        for (int tour = 0; tour < 3; tour++)
        {
            int64_t s = 0, sk = 0, skk = 0, st = 0, skt = 0;
            for (int i = 0; i < G.nb && G.t[i] <= portee; i++)
            {
                const int32_t t = G.t[i] * 16;
                const int64_t k = (((int64_t)(t - place) * 16) + (t >= place ? q / 2 : -q / 2)) / q;
                if (100 * absolu((int32_t)(t - place - k * q / 16)) > 22 * (q / 16))
                    continue;
                s += G.p[i];
                sk += G.p[i] * k;
                skk += G.p[i] * k * k;
                st += (int64_t)G.p[i] * t;
                skt += G.p[i] * k * t;
            }
            const int64_t det = s * skk - sk * sk, haut = s * skt - sk * st;
            if (!s || (!fige && det <= s * s / 16))
                break;
            if (!fige)
            {
                const int32_t neuf = (int32_t)(det > 1 << 24 ? haut / (det >> 4) : haut * 16 / det);
                if (absolu(neuf - q) > q / 25)
                    break;
                q = neuf;
            }
            place = (int32_t)((st - sk * q / 16) / s);
        }
        if (portee >= fin)
            break;
    }
    *phase = place;
    return 4 * q;
}

// Le tempo trouvé s'écrit : le premier temps, les mesures, et combien de coups n'y
// sont pas à leur place. « bout » : la fin de ce qu'on a entendu.
static void tempo_ecrire(ecoute_t *e, int32_t temps_q8, int32_t phase, uint32_t bout)
{
    const int32_t q = temps_q8 / 4;
    // Lequel des quatre rangs de la grille est le temps : celui des plus forts ; une
    // prise commence en général sur un temps, il faut plus d'un quart de mieux.
    int32_t rang[4] = { 0 };
    int premier = -1;
    e->hors = 0;
    for (int i = 0; i < G.nb; i++)
    {
        const int64_t d = ((int64_t)G.t[i] * 16 - phase) * 16;
        const int32_t k = (int32_t)((d + (d >= 0 ? q / 2 : -q / 2)) / q);
        const int32_t ecart = absolu((int32_t)(d - (int64_t)k * q));
        if (100ll * ecart > (int64_t)JUSTE * q)
        {
            e->hors++;
            continue;
        }
        rang[k & 3] += G.p[i];
        if (premier < 0)
            premier = k & 3;
    }
    if (premier >= 0)
        rang[premier] += rang[premier] / 4;
    else
        premier = 0;
    for (int r = 0; r < 4; r++)
        if (rang[r] > rang[premier])
            premier = r;

    // Le premier temps qui n'est pas avant le premier coup (à un tiers de double croche).
    int64_t debut = (int64_t)phase * 16 + (int64_t)premier * q;
    const int64_t tolere = -(int64_t)q / 3;
    while (debut - temps_q8 >= tolere)
        debut -= temps_q8;
    while (debut < tolere)
        debut += temps_q8;
    // Les mesures : jusqu'à celle du dernier coup, sauf s'il ouvre la suivante.
    const int64_t dernier = (int64_t)G.t[G.nb - 1] * 256 - debut - temps_q8 * 15ll / 100;
    const int mesures = dernier > 0 ? (int)((dernier - 1) / (4ll * temps_q8)) + 1 : 1;
    e->temps = 4 * mesures;
    e->milli_bpm = (uint32_t)((MILLI_BPM * 256 + temps_q8 / 2) / temps_q8);
    const int64_t d = (int64_t)e->coups[0].ou + debut * (int64_t)fois() / 256;
    e->debut = d > 0 ? (uint32_t)d : 0;
    e->fin = (uint32_t)umin((uint32_t)(e->debut + (int64_t)e->temps * temps_q8 * fois() / 256), bout);
}

static bool tempo_des_coups(ecoute_t *e, uint32_t bout)
{
    sans_tempo(e);
    if (e->nb_coups < COUPS_MIN)
        return false;
    coups_poser(e);
    const int32_t temps = chercher_temps();
    if (!temps)
        return false;
    int32_t phase;
    const int32_t q8 = caler(temps * 16, false, &phase);
    tempo_ecrire(e, q8, phase, bout);
    if (5 * e->hors <= e->nb_coups || 5 * e->hors <= 2 * (e->nb_coups - BOUCLE_MIN))
        return true;
    sans_tempo(e);
    return false;
}

bool ecoute_tempo(ecoute_t *e)
{
    return tempo_des_coups(e, trame_du_pas(e, e->pas));
}

// ---------------------------------------------------------------------------
// Une prise finie

// Ce qui s'entend d'avant le morceau, de quoi connaître son silence ; le coup que
// fait un son qui commence d'un bloc tombe dedans, et s'en va avec (passer_fin).
#define MARGE_PAS 48

static void passer_debut(ecoute_t *e, uint32_t de)
{
    memset(e, 0, sizeof(*e));
    e->note = PRISE_SANS_NOTE;
    e->type = ECOUTE_RIEN;
    recompter(e);
    const uint32_t marge = MARGE_PAS * PAS * fois();
    e->origine = de > marge ? de - marge : 0;
    e->ici = e->origine;
}

// Ce qui suit le bout est du silence : le dernier coup se conclut. Puis ce qui
// commençait avant « de » s'en va.
static void passer_fin(ecoute_t *e, uint32_t de)
{
    e->somme = e->somme_grave = 0;
    for (int i = 0; i < ECOUTE_ANNEAU; i++)
        pas_fini(e);
    const uint32_t pres = prise_freq() / 200;
    ecoute_attaque_t *tables[2] = { e->coups, e->syllabes };
    int *combien[2] = { &e->nb_coups, &e->nb_syllabes };
    for (int t = 0; t < 2; t++)
    {
        int n = 0;
        for (int i = 0; i < *combien[t]; i++)
        {
            ecoute_attaque_t la = tables[t][i];
            if (la.ou + pres < de)
                continue;
            la.ou = umax(la.ou, de);
            tables[t][n++] = la;
        }
        *combien[t] = n;
    }
}

void ecoute_attaques(ecoute_t *e, const int16_t *pcm, uint32_t nb, uint32_t de, uint32_t a)
{
    a = umin(a, nb);
    de = umin(de, a);
    passer_debut(e, de);
    // Un huitième de seconde à la fois (3 ms sur la DS) : le son se remplit entre deux.
    for (uint32_t la = e->ici, n; la < a; la += n)
    {
        n = umin(a - la, prise_freq() / 8);
        entendre_prise(e, pcm + la, n);
        if (synthe_attente)
            synthe_attente();
    }
    passer_fin(e, de);
}

enum
{
    ETAPE_ATTAQUES,
    ETAPE_HAUTEUR,
    ETAPE_TEMPO,
    ETAPE_OUTIL,
    ETAPE_FINIE
};

#define TRAMES_PAR_ETAPE  16384     // à prise_freq()
#define OUTIL_PAR_ETAPE   64

static outil_temps_t outil;         // le tempo, sur une machine forte

void ecoute_commencer(ecoute_t *e, const prise_t *p)
{
    outil_temps_oublier(&outil);
    passer_debut(e, p->debut);
    e->prise = p;
    e->note = p->note;
    e->centiemes = p->centiemes;
    e->etape = p->vide || p->fin < p->debut + prise_freq() / 25 ? ETAPE_FINIE : ETAPE_ATTAQUES;
    const uint32_t large = ECOUTE_SON * fois(), long_prise = p->fin - p->debut;
    e->nb_mesures = long_prise > large ? (int)umin(1 + (long_prise - large) / (large / 4), ECOUTE_MESURES) : 1;
}

// La hauteur au rang r des places étalées sur ce qu'on garde.
static void mesurer(ecoute_t *e, int r)
{
    const prise_t *p = e->prise;
    const uint32_t k = fois(), large = ECOUTE_SON * k, long_prise = p->fin - p->debut;
    const uint32_t reste = long_prise > large ? long_prise - large : 0;
    const uint32_t de = p->debut + (e->nb_mesures > 1 ? (uint32_t)((uint64_t)reste * (uint32_t)r / (uint32_t)(e->nb_mesures - 1)) : 0);
    for (uint32_t i = 0; i < ECOUTE_SON; i++)
    {
        const uint32_t ou = de + i * k;
        e->h.son[i] = ou + k > p->fin ? 0 : (int16_t)(k == 1 ? p->pcm[ou] : (p->pcm[ou] + p->pcm[ou + 1]) >> 1);
    }
    e->h.etape = 0;
    while (hauteur_avancer(&e->h))
        ;
    e->m_cents[r] = (int16_t)e->h.cents;
    e->m_clarte[r] = (int16_t)e->h.clarte;
    e->m_aigu[r] = (int16_t)umin((uint32_t)e->h.aigu, 32767);
    e->m_force[r] = e->h.force;
}

// Ce qu'outil_tempo a trouvé, contre ce que battent les coups. Il entend le grave
// à part, et ce qui revient d'une mesure à l'autre : le sien gagne quand les coups
// disent le même, son double ou sa moitié ; ou ne disent rien, s'il en est sûr (des
// coups swingués, un morceau).
static void tempo_de_l_outil(ecoute_t *e)
{
    const temps_boucle_t *b = &outil.boucle;
    if (outil.etat != TEMPS_FINI || !b->trouve || e->nb_coups < COUPS_MIN)
        return;
    const uint32_t milli = (uint32_t)(b->bpm * 1000.0f + 0.5f), ici = e->milli_bpm;
    const int hors = e->hors;
    bool meme = !ici && b->confiance >= SUR && e->nb_coups >= BOUCLE_MIN;
    for (int k = 1; k <= 4 && ici; k *= 2)
        meme |= absolu((int32_t)(2 * milli) - (int32_t)(ici * (uint32_t)k)) < (int32_t)(ici * (uint32_t)k / 33);
    if (!meme)
        return;
    int32_t phase;
    coups_poser(e);
    const int32_t temps_q8 = (int32_t)(MILLI_BPM * 256 / milli);
    caler(temps_q8 / 16, true, &phase);
    tempo_ecrire(e, temps_q8, phase, e->prise->nb);
    e->milli_bpm = milli;
    if (ici)
        e->hors = hors;
    else if (5 * e->hors > 2 * e->nb_coups)
        sans_tempo(e);              // des coups qui n'y tombent pas : une phrase, pas une boucle
    else
        e->hors = 0;
}

// ---------------------------------------------------------------------------
// Le type

static const char *const NOMBRES[] = {
    "No",    "One", "Two",    "Three",  "Four",     "Five",     "Six",     "Seven",  "Eight",
    "Nine",  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen"
};

// « Six hits », « One bar ».
static void compter(char *t, size_t place, int n, const char *quoi)
{
    if (n < (int)(sizeof(NOMBRES) / sizeof(NOMBRES[0])))
        snprintf(t, place, "%s %s%s", NOMBRES[n], quoi, n == 1 ? "" : "s");
    else
        snprintf(t, place, "%d %ss", n, quoi);
}

#define TROP_DE_COUPS 16            // un kit a seize touches (TRANCHES_MAX)
#define TROP_DE_MOTS  24            // syllabes : au-delà, un discours
#define BRUIT         1434          // 0,35 : rien ne s'y répète
#define ACCORDEE      3277          // 0,8 : une note se répète mieux que cela ; un accord, moins bien,
                                    // et à une période bien plus grave que lui

// Une boucle : assez de coups, à leur place. Huit coups au hasard y tombent tous
// une fois sur cent, huit sur dix bien plus souvent : on n'en passe qu'aux longues,
// où vingt sur vingt-cinq ne doivent plus rien au hasard.
static bool est_boucle(const ecoute_t *e)
{
    return e->milli_bpm && e->nb_coups >= BOUCLE_MIN && 5 * e->hors <= 2 * (e->nb_coups - BOUCLE_MIN);
}

static void conclure(ecoute_t *e)
{
    // Ce que chantent les mesures qui sonnent.
    int32_t fort = 0;
    int sonnent = 0, chantent = 0, tiennent = 0, secs = 0;
    int clarte = 0, chant = 0, pure = 0;        // celle de toutes, de celles qui chantent, de celles qui tiennent la note
    int16_t aigus[ECOUTE_MESURES];
    const int la = 100 * e->note + e->centiemes, mesures = e->nb_mesures;
    for (int i = 0; i < mesures; i++)
        fort = e->m_force[i] > fort ? e->m_force[i] : fort;
    for (int i = 0; i < mesures; i++)
    {
        if (8 * e->m_force[i] < fort)
            continue;
        sonnent++;
        clarte += e->m_clarte[i];
        if (e->m_cents[i] < 0)
            continue;
        chantent++;
        chant += e->m_clarte[i];
        if (e->note != PRISE_SANS_NOTE && absolu(e->m_cents[i] - la) <= ACCORD)
        {
            aigus[tiennent++] = e->m_aigu[i];
            pure += e->m_clarte[i];
        }
    }
    clarte /= sonnent ? sonnent : 1;
    for (int i = 0; i < e->nb_coups; i++)
        secs += e->coups[i].sec;
    const int coups = e->nb_coups, syllabes = e->nb_syllabes;
    const uint32_t ms = (uint32_t)((uint64_t)(e->prise->fin - e->prise->debut) * 1000 / prise_freq());
    const bool note = tiennent && 2 * tiennent >= sonnent && pure >= ACCORDEE * tiennent;
    const bool dure = 10 * sonnent >= 9 * mesures;
    // Des coups secs. Quand la prise chante (des toms, ou des mots : une consonne claque
    // aussi), presque tous, et pas plus nombreux que ce qui chante.
    const bool voix = 5 * chantent >= 3 * sonnent;
    const bool kit = secs >= 2 && coups <= TROP_DE_COUPS && 100 * secs >= (voix ? 80 : 60) * coups
        && (!voix || coups <= syllabes + 1) && 10 * chantent < 9 * mesures;
    char n[24];

    if (est_boucle(e))
    {
        e->type = ECOUTE_LOOP;
        compter(n, sizeof(n), e->temps / 4, "bar");
        snprintf(e->pourquoi, sizeof(e->pourquoi), "%s at %d BPM.", n, (int)((e->milli_bpm + 500) / 1000));
    }
    else if (kit)
    {
        e->type = ECOUTE_KIT;
        compter(n, sizeof(n), coups, "hit");
        snprintf(e->pourquoi, sizeof(e->pourquoi), note ? "%s on one note." : "%s, no steady note.", n);
    }
    else if (note && syllabes <= 2 && (ms >= 250 || !secs))
    {
        // Le timbre voyage : ses aigus changent de moitié, et pas parce qu'il s'éteint.
        milieu_de(aigus, tiennent);
        const int bas = aigus[tiennent / 10], haut = aigus[tiennent - 1 - tiennent / 10];
        const bool eteint = e->m_force[mesures * 3 / 4] * 5 < 2 * e->m_force[mesures / 4];
        const bool voyage = tiennent >= 8 && 4 * haut >= 7 * bas && !eteint;
        char nom[8];
        texte_note(e->note, nom);
        e->type = voyage ? ECOUTE_WAVE : ECOUTE_NOTE;
        snprintf(e->pourquoi, sizeof(e->pourquoi), voyage ? "One steady %s, a tone that moves." : "One steady note, %s.", nom);
    }
    else if (coups <= 1 && syllabes <= 1 && ms < 700 && (secs || 2 * chantent < sonnent))
    {
        e->type = ECOUTE_PLUCK;
        snprintf(e->pourquoi, sizeof(e->pourquoi), "One short hit.");
    }
    else if (clarte < BRUIT && 4 * chantent < sonnent)
    {
        e->type = ECOUTE_CLOUD;
        snprintf(e->pourquoi, sizeof(e->pourquoi), coups > 4 ? "Many small sounds, no steady note." : "No hits, no steady note.");
    }
    else if (dure && coups <= 4 && syllabes <= 4 && (chant < ACCORDEE * chantent || syllabes <= 2) && ms >= 700)
    {
        // Rien ne s'y arrête, et rien ne s'y répète aussi bien qu'une voix.
        e->type = ECOUTE_PAD;
        snprintf(e->pourquoi, sizeof(e->pourquoi), "A long colour, no single note.");
    }
    else if (2 * chantent >= sonnent && syllabes >= 1 && syllabes <= TROP_DE_MOTS && (syllabes > 1 || ms < 1000))
    {
        e->type = ECOUTE_TALK;
        compter(n, sizeof(n), syllabes, "syllable");
        snprintf(e->pourquoi, sizeof(e->pourquoi), note ? "%s on one note." : "%s, a moving note.", n);
    }
    else
    {
        e->type = ECOUTE_TAPE;
        snprintf(e->pourquoi, sizeof(e->pourquoi), "A bit of everything.");
    }
}

bool ecoute_avancer(ecoute_t *e)
{
    const prise_t *p = e->prise;
    switch (e->etape)
    {
        case ETAPE_ATTAQUES:
        {
            const uint32_t n = umin(p->fin - e->ici, TRAMES_PAR_ETAPE);
            entendre_prise(e, p->pcm + e->ici, n);
            e->ici += n;
            if (e->ici < p->fin)
                break;
            passer_fin(e, p->debut);
            e->etape = ETAPE_HAUTEUR;
            e->rang = 0;
            break;
        }
        case ETAPE_HAUTEUR:
            for (int k = 0; k < 2 && e->rang < e->nb_mesures; k++)
                mesurer(e, e->rang++);
            if (e->rang == e->nb_mesures)
                e->etape = ETAPE_TEMPO;
            break;
        case ETAPE_TEMPO:
            tempo_des_coups(e, p->nb);
            e->etape = ETAPE_OUTIL;
            if (!labo_est_forte() || e->nb_coups < COUPS_MIN
                || !outil_tempo(&outil, p->pcm + p->debut, p->fin - p->debut, prise_freq()))
            {
                conclure(e);
                e->etape = ETAPE_FINIE;
            }
            break;
        case ETAPE_OUTIL:
        {
            bool reste = true;
            for (int k = 0; k < OUTIL_PAR_ETAPE && reste; k++)
                reste = outil_temps_avancer(&outil);
            if (reste)
                break;
            tempo_de_l_outil(e);
            outil_temps_oublier(&outil);
            conclure(e);
            e->etape = ETAPE_FINIE;
            break;
        }
    }
    return e->etape != ETAPE_FINIE;
}

void ecoute_prise(ecoute_t *e, const prise_t *p)
{
    ecoute_commencer(e, p);
    while (ecoute_avancer(e))
        ;
}

// Ce qui va à chaque type sans qu'il faille en parler.
#define VA(t) (1u << ECOUTE_##t)
#define TOUT  ((1u << ECOUTE_NB_TYPES) - 1)
static const uint16_t CONVIENT[ECOUTE_NB_TYPES] = {
    [ECOUTE_NOTE]  = VA(NOTE) | VA(WAVE) | VA(PLUCK) | VA(PAD),     // un seul son, sur toutes les touches
    [ECOUTE_KIT]   = VA(KIT) | VA(LOOP) | VA(PLUCK),                // des coups, ou un de plus
    [ECOUTE_LOOP]  = TOUT,
    [ECOUTE_WAVE]  = VA(WAVE) | VA(NOTE),
    [ECOUTE_PLUCK] = VA(PLUCK),
    [ECOUTE_TALK]  = VA(TALK),
    [ECOUTE_CLOUD] = TOUT,
    [ECOUTE_PAD]   = VA(PAD) | VA(NOTE) | VA(WAVE) | VA(CLOUD),     // un son qui dure
    [ECOUTE_TAPE]  = TOUT,
};

ecoute_type_t ecoute_proposer(const ecoute_t *e, ecoute_type_t demande)
{
    if (e->type < 0 || e->type >= ECOUTE_NB_TYPES || demande < 0 || demande >= ECOUTE_NB_TYPES)
        return demande;
    return CONVIENT[demande] & (1u << e->type) ? demande : e->type;
}
