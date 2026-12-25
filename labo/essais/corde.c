// TakoTakt Lab, essais : la corde de PLUCK (../source/moteur/corde.c, fiche T02).
//
//   make corde && ./corde            (./corde mesures feed : ces parties-là ; ./corde hasard 5000 : autant de graines ;
//                                    ./corde temps : ce que dure une cuisson ; ./corde voir : la mesure de chaque zone)
//
// Rien n'est comparé à un modèle : les zones se mesurent, comme on mesurerait une corde.
// La hauteur est le sommet du spectre autour de la note ; la durée, la pente du niveau de
// ce partiel-là. Les places données à la corde sont à leur taille exacte :
// AddressSanitizer arrête l'essai à la première trame au-dehors.

#include <math.h>
#include <stdlib.h>
#include <time.h>

#include "banc.h"
#include "moteur/corde.h"

static uint32_t graine = 0xC04DE;
static double alea(void) { return (int32_t)hasard_suivant(&graine) / 2147483648.0; }
static int entre(int a, int b) { return a + (int)((hasard_suivant(&graine) >> 8) % (uint32_t)(b - a + 1)); }

// ---------------------------------------------------------------------------
// Les prises

enum { CLAQUEMENT, CUILLERE, TOC, SOUFFLE, NB_PRISES };
static const char *const NOMS[NB_PRISES] = { "claquement", "cuillère", "toc", "souffle" };

// Trois millisecondes d'un petit bruit, comme en laisse la coupe du silence, puis le coup.
static uint32_t autre;            // une autre prise du même genre
static int16_t *prise_de_synthese(int quoi, uint32_t nb, uint32_t freq)
{
    int16_t *p = malloc(nb * sizeof(int16_t));
    double *x = calloc(nb, sizeof(double)), crete = 0, a = 0, b = 0;
    const uint32_t avant = 3 * freq / 1000;
    graine = 0xC04DE + (uint32_t)quoi + 1000 * autre;
    for (uint32_t i = avant; i < nb; i++)
    {
        const double t = (double)(i - avant) / freq, bruit = alea();
        switch (quoi)
        {
            case CLAQUEMENT:            // une bosse vers 2 kHz, en 15 ms
            {
                const double w = 2 * M_PI * 2100 / freq, r = exp(-M_PI * 700 / freq), y = bruit * exp(-t / 0.004) + 2 * r * cos(w) * a - r * r * b;
                b = a, a = y, x[i] = y;
                break;
            }
            case CUILLERE:              // des partiels sans rapport entre eux
                x[i] = sin(2 * M_PI * 1130 * t) * exp(-t / 0.2) + 0.7 * sin(2 * M_PI * 2890 * t) * exp(-t / 0.12)
                       + 0.5 * sin(2 * M_PI * 5210 * t) * exp(-t / 0.06) + bruit * exp(-t / 0.002);
                break;
            case TOC:                   // un doigt sur une table
                x[i] = sin(2 * M_PI * 180 * t) * exp(-t / 0.02) + 0.4 * bruit * exp(-t / 0.003);
                break;
            case SOUFFLE:
                a += (bruit - a) * 0.5;
                x[i] = a * (1 - exp(-t / 0.1)) * (0.8 + 0.2 * sin(2 * M_PI * 1.3 * t));
                break;
        }
        crete = fabs(x[i]) > crete ? fabs(x[i]) : crete;
    }
    for (uint32_t i = 0; i < nb; i++)
        p[i] = (int16_t)lround(32440 * x[i] / crete + 20 * alea());
    free(x);
    return p;
}

// Ce que montre la planche Pluck-Page.
static corde_reglages_t planche(void)
{
    return (corde_reglages_t){ .hit_ms = 40, .decay_ms = 2400, .damp = 35, .pick = 25, .stiff = 0, .body = CORDE_BOIS };
}

static corde_t C;
static int16_t *cuire(const int16_t *prise, uint32_t nb, uint32_t freq, const corde_reglages_t *r)
{
    const uint32_t octets = corde_octets(r, nb, freq);
    int16_t *place = malloc(octets);
    const bool part = corde_commencer(&C, prise, nb, freq, r, place, octets);
    VERIFIER(part, "la cuisson ne part pas (%u octets)", octets);
    corde_finir(&C);
    return place;
}

// ---------------------------------------------------------------------------
// Les mesures

// Une part du sample, sous une fenêtre de Hann.
#define FENETRE_MAX 100000
static double fenetre[FENETRE_MAX];
static uint32_t fenetre_nb;
static double fenetre_poids;
static void fenetrer(const int16_t *x, uint32_t n)
{
    fenetre_nb = n < FENETRE_MAX ? n : FENETRE_MAX;
    fenetre_poids = fenetre_nb / 2.0;
    // cos(2π(i + ½) / n), par rotation : bien plus vite qu'un cosinus par trame.
    const double pas = 2 * M_PI / fenetre_nb, k = 2 * cos(pas);
    double c0 = cos(-pas / 2), c1 = cos(pas / 2);
    for (uint32_t i = 0; i < fenetre_nb; i++)
    {
        fenetre[i] = x[i] * (0.5 - 0.5 * c1);
        const double c2 = k * c1 - c0;
        c0 = c1, c1 = c2;
    }
}
// La part de cette fréquence dans la fenêtre (Goertzel).
static double part(double freq, double f)
{
    const double w = 2 * M_PI * f / freq, k = 2 * cos(w);
    double a = 0, b = 0;
    for (uint32_t i = 0; i < fenetre_nb; i++)
    {
        const double y = fenetre[i] + k * a - b;
        b = a, a = y;
    }
    return 2 * sqrt(fmax(a * a + b * b - k * a * b, 0)) / fenetre_poids;
}
static double niveau(const int16_t *x, uint32_t n, double freq, double f)
{
    fenetrer(x, n);
    return part(freq, f);
}

static double hz(double note) { return 440 * pow(2, (note - 69) / 12); }

// Le sommet du spectre autour de f, à « large » centièmes près ; en centièmes de f. Un seul
// sommet dans la fenêtre : la section dorée y mène après un premier tour d'horizon.
static double ecart(const int16_t *x, uint32_t n, double freq, double f, double large)
{
    fenetrer(x, n);
    double mieux = 0, v = -1;
    for (int k = -8; k <= 8; k++)
    {
        const double ici = part(freq, f * pow(2, large * k / 8 / 1200));
        if (ici > v)
            v = ici, mieux = large * k / 8;
    }
    double a = mieux - large / 8, b = mieux + large / 8;
    const double or = 0.6180339887;
    double c = b - or * (b - a), d = a + or * (b - a);
    double fc = part(freq, f * pow(2, c / 1200)), fd = part(freq, f * pow(2, d / 1200));
    while (b - a > 0.02)
        if (fc > fd)
        {
            b = d, d = c, fd = fc, c = b - or * (b - a);
            fc = part(freq, f * pow(2, c / 1200));
        }
        else
        {
            a = c, c = d, fc = fd, d = a + or * (b - a);
            fd = part(freq, f * pow(2, d / 1200));
        }
    return (a + b) / 2;
}

// Le temps que met ce partiel à perdre 60 dB, d'après son niveau à deux moments.
static double duree(const int16_t *x, uint32_t nb, double freq, double f, uint32_t depart, double attendue)
{
    const uint32_t fenetre = (uint32_t)(freq * fmax(8 / f, attendue * 0.08)), loin = (uint32_t)(attendue * 0.5 * freq);
    if (depart + loin + fenetre > nb)
        return 0;
    const double a = niveau(x + depart, fenetre, freq, f), b = niveau(x + depart + loin, fenetre, freq, f);
    return 3 * (loin / freq) / log10(a / b);
}

static void voir(void)
{
    static const corde_reglages_t R[] =
    {
        { 40, 2400, 35, 25, 0, CORDE_BOIS, false }, { 40, 2400, 35, 25, 0, CORDE_NUE, false }, { 40, 2400, 0, 25, 0, CORDE_NUE, false },
        { 40, 2400, 100, 25, 0, CORDE_NUE, false }, { 40, 2400, 35, 25, 100, CORDE_NUE, false }, { 40, 2400, 35, 100, 0, CORDE_TUBE, false },
        { 40, 20000, 35, 25, 0, CORDE_BOITE, false }, { 40, 300, 35, 25, 0, CORDE_NUE, false }, { 0, 2400, 35, 25, 0, CORDE_NUE, true },
    };
    for (uint32_t freq = SAMPLE_FREQ_DEMI; freq <= SAMPLE_FREQ_PLEINE; freq *= 2)
        for (int quoi = 0; quoi < NB_PRISES; quoi++)
        {
            const uint32_t nb = freq * (quoi == SOUFFLE ? 3 : 1);
            int16_t *p = prise_de_synthese(quoi, nb, freq);
            for (unsigned i = 0; i < sizeof(R) / sizeof(R[0]); i++)
            {
                if ((quoi == SOUFFLE) != R[i].feed)
                    continue;
                int16_t *place = cuire(p, nb, freq, &R[i]);
                const sample_t *s = corde_sample(&C);
                printf("%u %s hit %d decay %d damp %d pick %d stiff %d body %d feed %d : %u octets\n", freq, NOMS[quoi], R[i].hit_ms,
                       R[i].decay_ms, R[i].damp, R[i].pick, R[i].stiff, R[i].body, R[i].feed, sample_octets(s));
                for (int z = 0; z < CORDE_ZONES; z++)
                {
                    const sample_zone_t *o = &s->zones[z];
                    const uint32_t total = o->tete + o->boucle, depart = R[i].feed ? o->tete : freq / 8;
                    const double f = hz(o->racine), att = R[i].feed ? 2 : corde_duree_ms(R[i].decay_ms, o->racine) / 1000.0;
                    const uint32_t fen = R[i].feed ? o->boucle : (uint32_t)(freq * fmin(1, att / 2));
                    int crete = 0;
                    double carre = 0;
                    for (uint32_t k = 0; k < total; k++)
                        crete = abs(o->ech[k]) > crete ? abs(o->ech[k]) : crete;
                    for (uint32_t k = 0; k < freq / 8; k++)
                        carre += (double)o->ech[k] * o->ech[k];
                    printf("   %d : %6u+%6u  %+6.2f cts  %5.2f s (%.2f)  crete %5d eff %5.0f  long %d", o->racine, o->tete, o->boucle,
                           ecart(o->ech + depart, fen, freq, f, 30), R[i].feed ? 0 : duree(o->ech, total, freq, f, depart, att), att, crete,
                           sqrt(carre / (freq / 8)), C.f.longueur);
                    const double un = niveau(o->ech + freq / 50, freq / 8, freq, f);
                    printf("  dB");
                    for (int k = 2; k <= 10 && k * f < freq * 0.45; k++)
                        printf(" %4.0f", 20 * log10(niveau(o->ech + freq / 50, freq / 8, freq, k * f) / un));
                    printf("\n");
                }
                free(place);
            }
            free(p);
        }
}


// ---------------------------------------------------------------------------
// Les essais

static const char *contexte(const char *quoi, uint32_t freq, const corde_reglages_t *r, int zone)
{
    static char t[160];
    snprintf(t, sizeof t, "%s, %u Hz, hit %d decay %d damp %d pick %d stiff %d body %d, zone %d", quoi, freq, r->hit_ms, r->decay_ms,
             r->damp, r->pick, r->stiff, r->body, zone);
    return t;
}

// Chaque zone à trois centièmes de sa note, et qui dure ce qu'on lui demande à 10 % près,
// quels que soient les autres réglages.
static void essai_mesures(void)
{
    banc_titre("la hauteur au spectre, la durée");
    static const corde_reglages_t R[] =
    {
        { 40, 2400, 35, 25, 0, CORDE_BOIS, false },     // la planche
        { 2, 2400, 0, 0, 0, CORDE_NUE, false },
        { 40, 2400, 100, 25, 0, CORDE_NUE, false },
        { 40, 2400, 35, 100, 0, CORDE_TUBE, false },
        { 40, 2400, 35, 25, 40, CORDE_BOITE, false },
        { 40, 2400, 0, 60, 100, CORDE_NUE, false },
        { 40, 2400, 100, 25, 100, CORDE_BOIS, false },
        { 0, 5000, 50, 25, 20, CORDE_BOITE, false },
        { 40, 600, 35, 25, 0, CORDE_NUE, false },
        { 10, 600, 80, 50, 70, CORDE_NUE, false },
        { 40, 20000, 35, 25, 0, CORDE_NUE, false },
    };
    double pire = 0, pire_duree = 0;
    for (uint32_t freq = SAMPLE_FREQ_DEMI; freq <= SAMPLE_FREQ_PLEINE; freq *= 2)
        for (int quoi = CLAQUEMENT; quoi <= TOC; quoi++)
        {
            const uint32_t nb = freq * 2 / 5;
            int16_t *p = prise_de_synthese(quoi, nb, freq);
            for (unsigned i = 0; i < sizeof(R) / sizeof(R[0]); i++)
            {
                // Les plus longues, une fois.
                if (R[i].decay_ms > 4000 && (freq == SAMPLE_FREQ_PLEINE || quoi != CLAQUEMENT))
                    continue;
                int16_t *place = cuire(p, nb, freq, &R[i]);
                const sample_t *s = corde_sample(&C);
                for (int z = 0; z < CORDE_ZONES; z++)
                {
                    const sample_zone_t *o = &s->zones[z];
                    const double f = hz(o->racine + o->centiemes / 100.0), voulue = corde_duree_ms(R[i].decay_ms, o->racine) / 1000.0;
                    // Une fois le coup parti : ce qui sonne alors est la corde.
                    const uint32_t depart = C.coup + freq / (R[i].body ? 8 : 50);
                    const double e = ecart(o->ech + depart, (uint32_t)(freq * fmin(0.7, voulue * 0.6)), freq, f, 40);
                    const double d = duree(o->ech, o->tete, freq, f, depart, voulue);
                    VERIFIER(fabs(e) <= 3, "%s : %+.2f centièmes", contexte(NOMS[quoi], freq, &R[i], z), e);
                    VERIFIER(fabs(d / voulue - 1) <= 0.1, "%s : dure %.2f s au lieu de %.2f", contexte(NOMS[quoi], freq, &R[i], z), d, voulue);
                    pire = fmax(pire, fabs(e));
                    pire_duree = fmax(pire_duree, fabs(d / voulue - 1));
                }
                free(place);
            }
            free(p);
        }
    printf("   au pire %.2f centième, et %.1f %% de la durée\n", pire, 100 * pire_duree);

    // Ce que dit corde_duree_ms : DECAY à 220 Hz, de moins en moins longtemps vers l'aigu.
    VERIFIER(abs(corde_duree_ms(2400, 57) - 2400) <= 12, "le La à 220 Hz dure %d ms au lieu de 2400", corde_duree_ms(2400, 57));
    for (int z = 1; z < CORDE_ZONES; z++)
        VERIFIER(corde_duree_ms(2400, corde_note_zone(z)) < corde_duree_ms(2400, corde_note_zone(z - 1)), "la zone %d dure plus que celle d'avant", z);
}

// Le niveau du partiel k d'une zone juste après le coup, sous celui de la note, en dB.
static double partiel(const sample_zone_t *o, uint32_t freq, uint32_t depart, double k)
{
    const double f = hz(o->racine);
    const uint32_t n = (uint32_t)(freq * fmax(0.08, 12 / f));
    return 20 * log10((niveau(o->ech + depart, n, freq, k * f) + 1e-3) / niveau(o->ech + depart, n, freq, f));
}

static void essai_reglages(void)
{
    banc_titre("DAMP, PICK, STIFF, BODY, HIT font ce qu'ils disent");
    const uint32_t freq = SAMPLE_FREQ_DEMI, nb = freq / 2;
    int16_t *p = prise_de_synthese(CLAQUEMENT, nb, freq);
    corde_reglages_t r = planche();
    r.body = CORDE_NUE;

    // DAMP : le sixième harmonique du G2 une demi-seconde après, de moins en moins.
    double avant = 1000;
    for (int damp = 0; damp <= 100; damp += 25)
    {
        r.damp = damp;
        int16_t *place = cuire(p, nb, freq, &r);
        const double ici = partiel(&corde_sample(&C)->zones[1], freq, freq / 2, 6);
        VERIFIER(ici < avant - 1.5, "DAMP %d : le sixième harmonique à %.1f dB, %.1f au cran d'avant", damp, ici, avant);
        avant = ici;
        free(place);
    }

    // PICK : au milieu, il n'y a plus d'harmoniques pairs ; au quart de la course, si.
    r = planche();
    r.body = CORDE_NUE;
    for (int pick = 25; pick <= 100; pick += 75)
    {
        r.pick = pick;
        int16_t *place = cuire(p, nb, freq, &r);
        for (int z = 0; z < 2; z++)
        {
            const double pair = partiel(&corde_sample(&C)->zones[z], freq, freq / 8, 2);
            VERIFIER(pick == 100 ? pair < -20 : pair > -15, "PICK %d, zone %d : le second harmonique à %.1f dB", pick, z, pair);
        }
        free(place);
    }

    // STIFF : le second partiel monte, jusqu'à 2,76 fois la note (une lame), dans chaque zone.
    r = planche();
    r.body = CORDE_NUE;
    r.damp = 0;
    for (int stiff = 0; stiff <= 100; stiff += 25)
    {
        r.stiff = stiff;
        int16_t *place = cuire(p, nb, freq, &r);
        const double voulu = 2 + 0.76 * stiff * stiff / 10000;
        for (int z = 0; z < CORDE_ZONES; z++)
        {
            const sample_zone_t *o = &corde_sample(&C)->zones[z];
            const double e = ecart(o->ech + freq / 8, freq / 2, freq, hz(o->racine) * voulu, 60);
            VERIFIER(fabs(e) < 20, "STIFF %d, zone %d : le second partiel à %.0f centièmes de %.2f", stiff, z, e, voulu);
        }
        free(place);
    }

    // BODY : chacun change la couleur du G1, et le tube porte ses impairs (510 Hz) contre ses pairs (340).
    r = planche();
    double niveaux[NB_CORDE_CORPS][9];
    for (int b = 0; b < NB_CORDE_CORPS; b++)
    {
        r.body = b;
        int16_t *place = cuire(p, nb, freq, &r);
        for (int k = 2; k <= 10; k++)
            niveaux[b][k - 2] = partiel(&corde_sample(&C)->zones[0], freq, freq / 8, k);
        free(place);
        for (int a = 0; a < b; a++)
        {
            double loin = 0;
            for (int k = 0; k < 9; k++)
                loin = fmax(loin, fabs(niveaux[a][k] - niveaux[b][k]));
            VERIFIER(loin > 6, "les corps %d et %d se ressemblent : %.1f dB au plus", a, b, loin);
        }
    }
    const double impair = niveaux[CORDE_TUBE][3] - niveaux[CORDE_NUE][3];
    const double pair = fmax(niveaux[CORDE_TUBE][1] - niveaux[CORDE_NUE][1], niveaux[CORDE_TUBE][2] - niveaux[CORDE_NUE][2]);
    VERIFIER(impair > pair + 5, "le tube : 490 Hz à %+.1f dB, ses voisins d'en dessous à %+.1f", impair, pair);

    // HIT : plus de coup, plus de temps à frapper.
    r = planche();
    uint32_t longue = 0;
    for (int hit = 2; hit <= 200; hit = hit == 2 ? 40 : hit + 80)
    {
        r.hit_ms = hit;
        int16_t *place = cuire(p, nb, freq, &r);
        VERIFIER(C.coup > longue && fabs(1000.0 * C.coup / freq - hit) < 0.1, "HIT %d ms prend %u trames", hit, C.coup);
        longue = C.coup;
        free(place);
    }
    // L'attaque : le coup de synthèse part au bout de 3 ms.
    const uint32_t attaque = corde_attaque(p, nb, freq);
    VERIFIER(attaque >= 2 * freq / 1000 && attaque <= 4 * freq / 1000, "l'attaque trouvée à la trame %u", attaque);
    free(p);
}

static uint32_t empreinte(const int16_t *x, uint32_t nb)
{
    uint32_t h = 2166136261u;
    for (uint32_t i = 0; i < nb; i++)
    {
        h = (h ^ ((uint16_t)x[i] & 0xFF)) * 16777619u;
        h = (h ^ ((uint16_t)x[i] >> 8)) * 16777619u;
    }
    return h;
}

// Les mêmes entrées, les mêmes échantillons : quel que soit le pas, ce que la mémoire avait
// avant, et la machine (l'empreinte d'une prise sans flottants est écrite ici).
static void essai_octet(void)
{
    banc_titre("deux cuissons, à l'octet");
    const uint32_t nb = 6000;
    int16_t *p = malloc(nb * sizeof(int16_t));
    uint32_t g = 0x9E3779B9u;
    for (uint32_t i = 0; i < nb; i++)
        p[i] = (int16_t)((int32_t)(hasard_suivant(&g) % 40001 - 20000) * (int32_t)(nb - i) / (int32_t)nb);
    static const struct { corde_reglages_t r; uint32_t empreinte; } R[] =
    {
        { { 40, 2400, 35, 25, 0, CORDE_BOIS, false }, 0x13D5E129 },
        { { 100, 800, 60, 70, 80, CORDE_TUBE, false }, 0x6D476345 },
        { { 0, 2400, 35, 25, 30, CORDE_BOITE, true }, 0xA0772F9A },
    };
    for (unsigned i = 0; i < sizeof(R) / sizeof(R[0]); i++)
    {
        memset(&C, 0, sizeof C);
        int16_t *un = cuire(p, nb, SAMPLE_FREQ_DEMI, &R[i].r);
        const uint32_t octets = sample_octets(corde_sample(&C)), h = empreinte(un, octets / 2);
        VERIFIER(octets == corde_octets(&R[i].r, nb, SAMPLE_FREQ_DEMI), "%u octets, annoncés %u", octets, corde_octets(&R[i].r, nb, SAMPLE_FREQ_DEMI));
        VERIFIER(h == R[i].empreinte, "la cuisson %u a changé : 0x%08X", i, h);
        for (int tour = 0; tour < 3; tour++)
        {
            int16_t *deux = malloc(octets);
            memset(&C, 0xA5, sizeof C);
            memset(deux, 0x5A, octets);
            VERIFIER(corde_commencer(&C, p, nb, SAMPLE_FREQ_DEMI, &R[i].r, deux, octets), "elle ne repart pas");
            int avance = 0, pas = 0;
            while (corde_avancer(&C, tour == 0 ? CORDE_PAS : tour == 1 ? 1 : (uint32_t)entre(1, 9000)))
            {
                VERIFIER(!corde_sample(&C), "un sample avant la fin");
                VERIFIER(corde_avance(&C) >= avance && corde_avance(&C) < 100, "l'avance va de %d à %d", avance, corde_avance(&C));
                avance = corde_avance(&C);
                pas++;
            }
            VERIFIER(corde_avance(&C) == 100 && (tour == 2 || avance >= 95), "l'avance finit à %d, puis %d", avance, corde_avance(&C));
            VERIFIER(tour || pas <= (int)(corde_travail(&C) / CORDE_PAS) + 8, "%d pas pour %u trames", pas, corde_travail(&C));
            VERIFIER(!memcmp(un, deux, octets), "la cuisson %u n'est pas la même au tour %d", i, tour);
            free(deux);
        }
        free(un);
    }
    free(p);
}

// Les niveaux : la plus forte au plein, les autres aussi fortes à l'oreille ou presque.
static void essai_niveaux(void)
{
    banc_titre("le niveau des zones");
    for (int quoi = CLAQUEMENT; quoi <= TOC; quoi++)
        for (int stiff = 0; stiff <= 100; stiff += 50)
        {
            const uint32_t freq = SAMPLE_FREQ_DEMI, nb = freq / 2;
            int16_t *p = prise_de_synthese(quoi, nb, freq);
            corde_reglages_t r = planche();
            r.stiff = stiff;
            int16_t *place = cuire(p, nb, freq, &r);
            int haute = 0;
            for (int z = 0; z < CORDE_ZONES; z++)
            {
                const sample_zone_t *o = &corde_sample(&C)->zones[z];
                int crete = 0;
                for (uint32_t i = 0; i < o->tete; i++)
                    crete = abs(o->ech[i]) > crete ? abs(o->ech[i]) : crete;
                haute = crete > haute ? crete : haute;
                VERIFIER(crete > 11000 && crete <= 32440, "%s, stiff %d, zone %d : la crête à %d", NOMS[quoi], stiff, z, crete);
                VERIFIER(abs(o->ech[o->tete - 1]) < 60, "zone %d : elle finit à %d", z, o->ech[o->tete - 1]);
            }
            VERIFIER(haute > 32300, "%s, stiff %d : la plus haute crête à %d", NOMS[quoi], stiff, haute);
            free(place);
            free(p);
        }
}

// Le centre des raies d'une boucle à moins de 80 centièmes de f, en centièmes : elle tourne,
// ses raies sont celles de son tour, exactement.
static double centre(const int16_t *b, uint32_t n, double freq, double f)
{
    double energie = 0, moment = 0;
    fenetre_nb = n < FENETRE_MAX ? n : FENETRE_MAX;
    fenetre_poids = fenetre_nb;
    for (uint32_t i = 0; i < fenetre_nb; i++)
        fenetre[i] = b[i];
    const double tour = f * n / freq;
    for (int k = (int)(tour * pow(2, -80 / 1200.0)) + 1; k < tour * pow(2, 80 / 1200.0); k++)
    {
        const double v = part(freq, k * freq / n);
        energie += v * v;
        moment += v * v * 1200 * log2(k / tour);
    }
    return moment / energie;
}

static int courbe(int a, int b, int c) { return abs(c - 2 * b + a); }
static void essai_feed(void)
{
    banc_titre("FEED : la prise frotte la corde");
    double pire = 0, pire_souffle = 0, somme = 0;
    int souffles = 0;
    for (uint32_t freq = SAMPLE_FREQ_DEMI; freq <= SAMPLE_FREQ_PLEINE; freq *= 2)
        for (int genre = 0; genre < NB_PRISES + 3; genre++)
        {
            // Un souffle est un bruit : quatre, pour ne pas en juger sur un.
            const int quoi = genre < SOUFFLE ? genre : SOUFFLE;
            autre = genre > SOUFFLE ? (uint32_t)(genre - SOUFFLE) : 0;
            const uint32_t nb = quoi == SOUFFLE ? freq * 3 : freq / 2;
            int16_t *p = prise_de_synthese(quoi, nb, freq);
            corde_reglages_t r = planche();
            r.feed = true;
            int16_t *place = cuire(p, nb, freq, &r);
            const uint32_t octets = sample_octets(corde_sample(&C));
            for (int z = 0; z < CORDE_ZONES; z++)
            {
                const sample_zone_t *o = &corde_sample(&C)->zones[z];
                VERIFIER(o->boucle >= freq / 5 && o->tete == freq, "zone %d : une tête de %u, une boucle de %u", z, o->tete, o->boucle);
                // Les coutures, de la tête à la boucle et d'un tour à l'autre : rien n'y saute plus
                // qu'ailleurs dans la boucle.
                const int16_t *b = o->ech + o->tete;
                const uint32_t n = o->boucle;
                int plus = 0, saut = 0;
                for (uint32_t i = 2; i < n; i++)
                    plus = courbe(b[i - 2], b[i - 1], b[i]) > plus ? courbe(b[i - 2], b[i - 1], b[i]) : plus;
                const int ici[4] = { courbe(b[-2], b[-1], b[0]), courbe(b[-1], b[0], b[1]), courbe(b[n - 2], b[n - 1], b[0]), courbe(b[n - 1], b[0], b[1]) };
                for (int i = 0; i < 4; i++)
                    saut = ici[i] > saut ? ici[i] : saut;
                VERIFIER(saut <= plus, "%s, %u Hz, zone %d : une couture saute de %d, %d ailleurs", NOMS[quoi], freq, z, saut, plus);
                // Elle ne s'éteint pas : la boucle porte autant à sa fin qu'à son début (deux quarts).
                double debut = 0, fin = 0;
                for (uint32_t i = 0; i < n / 4; i++)
                    debut += (double)b[i] * b[i], fin += (double)b[n - 1 - i] * b[n - 1 - i];
                VERIFIER(quoi != SOUFFLE || fabs(10 * log10(fin / debut)) < 6, "zone %d : %.1f dB d'un bout à l'autre", z, 10 * log10(fin / debut));
                // Sa note, telle qu'on l'entend tourner. Un coup : le sommet du spectre. Un souffle
                // a des raies tout autour : leur moyenne, chacune pour son énergie.
                const double e = quoi == SOUFFLE ? centre(b, n, freq, hz(o->racine)) : ecart(b, n, freq, hz(o->racine), 40);
                VERIFIER(fabs(e) <= 3, "%s, %u Hz, zone %d : %+.2f centièmes", NOMS[quoi], freq, z, e);
                if (quoi != SOUFFLE)
                    pire = fmax(pire, fabs(e));
                else
                    pire_souffle = fmax(pire_souffle, fabs(e)), somme += fabs(e), souffles++;
            }
            // HIT et DECAY n'y font rien.
            corde_reglages_t autre = r;
            autre.hit_ms = 120;
            autre.decay_ms = 300;
            int16_t *place2 = cuire(p, nb, freq, &autre);
            VERIFIER(octets == sample_octets(corde_sample(&C)) && !memcmp(place, place2, octets), "HIT ou DECAY change une corde nourrie");
            free(place2);
            free(place);
            free(p);
        }
    autre = 0;

    // Nourrie d'un bourdon égal, elle est posée quand sa boucle commence : aussi forte d'un bout à l'autre.
    const uint32_t freq = SAMPLE_FREQ_DEMI, nb = freq * 3 / 2;
    int16_t *p = malloc(nb * sizeof(int16_t));
    for (uint32_t i = 0; i < nb; i++)
    {
        double v = 0;
        for (int z = 0; z < CORDE_ZONES; z++)
            v += sin(2 * M_PI * hz(corde_note_zone(z)) * i / freq);
        p[i] = (int16_t)(7000 * v);
    }
    corde_reglages_t r = planche();
    r.feed = true;
    int16_t *place = cuire(p, nb, freq, &r);
    for (int z = 0; z < CORDE_ZONES; z++)
    {
        const sample_zone_t *o = &corde_sample(&C)->zones[z];
        const int16_t *b = o->ech + o->tete;
        const double a = niveau(b, o->boucle / 4, freq, hz(o->racine)), c = niveau(b + o->boucle * 3 / 4, o->boucle / 4, freq, hz(o->racine));
        VERIFIER(fabs(20 * log10(c / a)) < 0.8, "un bourdon, zone %d : %+.2f dB d'un bout à l'autre", z, 20 * log10(c / a));
    }
    free(place);
    free(p);
    printf("   au pire %.2f centième nourrie d'un coup, %.2f d'un souffle (%.2f en moyenne)\n", pire, pire_souffle, somme / souffles);
}

static void essai_place(void)
{
    banc_titre("la place qui manque, les refus");
    const uint32_t freq = SAMPLE_FREQ_DEMI, nb = 3 * freq;
    int16_t *p = prise_de_synthese(SOUFFLE, nb, freq);
    corde_reglages_t r = planche();
    static const uint32_t PLACES[] = { CORDE_OCTETS_MIN, 100000, 163641, 200001, 250000, 400000 };
    for (unsigned i = 0; i < sizeof(PLACES) / sizeof(PLACES[0]); i++)
        for (int feed = 0; feed < 2; feed++)
        {
            r.feed = feed;
            const uint32_t voulu = corde_octets(&r, nb, freq);
            int16_t *place = malloc(PLACES[i]);
            const bool part = corde_commencer(&C, p, nb, freq, &r, place, PLACES[i]);
            VERIFIER(part == (!feed || PLACES[i] >= 163640), "%u octets, feed %d : %s", PLACES[i], feed, part ? "elle part" : "elle refuse");
            if (part)
            {
                corde_finir(&C);
                const sample_t *s = corde_sample(&C);
                const uint32_t pese = sample_octets(s);
                VERIFIER(sample_valide(s) && pese <= PLACES[i] && pese <= voulu, "%u octets dans %u", pese, PLACES[i]);
                VERIFIER(pese + (feed ? 8 * 170 : 16) >= (PLACES[i] < voulu ? PLACES[i] : voulu), "%u octets seulement, sur %u", pese, PLACES[i]);
                for (int z = 0; z < CORDE_ZONES && !feed; z++)
                    VERIFIER(abs(s->zones[z].ech[s->zones[z].tete - 1]) < 60, "coupée, la zone %d finit à %d", z, s->zones[z].ech[s->zones[z].tete - 1]);
            }
            else
                VERIFIER(!corde_sample(&C) && !corde_avancer(&C, 100) && !corde_avance(&C), "un refus qui avance");
            free(place);
        }
    int16_t ici[4];
    r = planche();
    VERIFIER(!corde_commencer(&C, NULL, nb, freq, &r, ici, 1000000), "sans prise");
    VERIFIER(!corde_commencer(&C, p, 0, freq, &r, ici, 1000000), "une prise vide");
    VERIFIER(!corde_commencer(&C, p, nb, 44100, &r, ici, 1000000), "à 44 100 Hz");
    VERIFIER(!corde_commencer(&C, p, nb, freq, &r, NULL, 1000000), "sans place");
    VERIFIER(!corde_commencer(&C, p, nb, freq, &r, ici, CORDE_OCTETS_MIN - 1), "trop peu de place");
    VERIFIER(!corde_octets(&r, 0, freq) && !corde_octets(&r, nb, 44100), "un poids impossible");
    free(p);
}

// N'importe quelle prise, n'importe quels réglages : un sample qui se lit, sous le plein.
static void essai_hasard(int tours)
{
    banc_titre("au hasard");
    for (int t = 0; t < tours; t++)
    {
        graine = 0x51ED27u * (uint32_t)(t + 1);
        snprintf(banc_contexte, sizeof banc_contexte, "au hasard, graine %d", t);
        const uint32_t freq = entre(0, 3) ? SAMPLE_FREQ_DEMI : SAMPLE_FREQ_PLEINE;
        const uint32_t nb = (uint32_t)(entre(0, 3) ? entre(400, 9000) : entre(1, 40));
        const int genre = entre(0, 5), haut = entre(0, 2) ? 32767 : entre(1, 200);
        int16_t *p = malloc(nb * sizeof(int16_t));
        const double f = hz(entre(43, 100));
        for (uint32_t i = 0; i < nb; i++)
            switch (genre)
            {
                case 0: p[i] = 0; break;
                case 1: p[i] = (int16_t)haut; break;                                    // du continu
                case 2: p[i] = (int16_t)(i % 40 < 20 ? haut : -haut - 1); break;        // un carré au plein
                case 3: p[i] = (int16_t)(haut * sin(2 * M_PI * f * i / freq)); break;   // une note, celle de la corde peut-être
                default: p[i] = (int16_t)(haut * alea()); break;
            }
        const corde_reglages_t r =
        {
            .hit_ms = entre(0, 4) ? entre(1, 250) : 0, .decay_ms = entre(0, 5) ? entre(100, 3000) : entre(-5, 30000), .damp = entre(-1, 101),
            .pick = entre(-1, 101), .stiff = entre(0, 2) ? entre(0, 100) : 0, .body = entre(-1, NB_CORDE_CORPS), .feed = !entre(0, 2),
        };
        uint32_t octets = corde_octets(&r, nb, freq);
        if (octets > 500000)
            octets = 500000;
        int16_t *place = malloc(octets);
        if (corde_commencer(&C, p, nb, freq, &r, place, octets))
        {
            corde_finir(&C);
            const sample_t *s = corde_sample(&C);
            VERIFIER(s && sample_valide(s) && sample_octets(s) <= octets, "un sample illisible");
            int crete = 0;
            for (uint32_t i = 0; i < sample_octets(s) / 2; i++)
                crete = abs(place[i]) > crete ? abs(place[i]) : crete;
            VERIFIER(crete <= 32440 && (genre != 0 || !crete), "la crête à %d", crete);
            VERIFIER(genre < 3 || nb < 400 || haut < 10 || crete > 20000, "presque rien : %d (une prise de %u trames)", crete, nb);
        }
        else
            VERIFIER(octets < CORDE_OCTETS_MIN, "elle refuse %u octets", octets);
        free(place);
        free(p);
    }
}

static double secondes(void)
{
    struct timespec t;
    clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &t);
    return (double)t.tv_sec + t.tv_nsec / 1e9;
}

static void temps(void)
{
    printf("ce que dure une cuisson ici (par le Makefile, l'essai a ses garde-fous : il est plus lent que l'app)\n");
    static const corde_reglages_t R[] =
    {
        { 40, 2400, 35, 25, 0, CORDE_NUE, false }, { 40, 2400, 35, 25, 0, CORDE_BOIS, false }, { 40, 2400, 35, 25, 50, CORDE_BOIS, false },
        { 40, 2400, 35, 25, 50, CORDE_BOIS, true },
    };
    for (uint32_t freq = SAMPLE_FREQ_DEMI; freq <= SAMPLE_FREQ_PLEINE; freq *= 2)
    {
        int16_t *p = prise_de_synthese(CLAQUEMENT, 2 * freq, freq);
        for (unsigned i = 0; i < sizeof(R) / sizeof(R[0]); i++)
        {
            double mieux = 1e9;
            for (int k = 0; k < 5; k++)
            {
                const double t = secondes();
                free(cuire(p, 2 * freq, freq, &R[i]));
                mieux = fmin(mieux, secondes() - t);
            }
            printf("  %5u Hz  stiff %3d  body %d  feed %d : %6.2f ms, %u trames calculées pour %u gardées, %.1f ns la trame\n", freq, R[i].stiff,
                   R[i].body, R[i].feed, 1000 * mieux, corde_travail(&C), sample_octets(corde_sample(&C)) / 2, 1e9 * mieux / corde_travail(&C));
        }
        free(p);
    }
}

static int graines = 300;
static void au_hasard(void) { essai_hasard(graines); }
static const struct { const char *nom; void (*faire)(void); } PARTIES[] =
{
    { "mesures", essai_mesures }, { "reglages", essai_reglages }, { "octet", essai_octet }, { "niveaux", essai_niveaux },
    { "feed", essai_feed }, { "place", essai_place }, { "hasard", au_hasard },
};

int main(int argc, char **argv)
{
    if (argc > 1 && !strcmp(argv[1], "voir"))
        return voir(), 0;
    if (argc > 1 && !strcmp(argv[1], "temps"))
        return temps(), 0;
    for (unsigned i = 0; i < sizeof(PARTIES) / sizeof(PARTIES[0]); i++)
    {
        bool dite = argc < 2;
        for (int a = 1; a < argc; a++)
        {
            dite = dite || !strcmp(argv[a], PARTIES[i].nom);
            graines = atoi(argv[a]) ? atoi(argv[a]) : graines;
        }
        if (dite)
            PARTIES[i].faire();
    }
    return banc_bilan("corde");
}
