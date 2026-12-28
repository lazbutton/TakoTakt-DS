// TakoTakt DS : essais du moteur de grains (source/coeur/grain.h) et de ses
// entrées dans le synthé (synthe_grain…). Compilé comme l'app de l'iPhone
// (-DNB_VOIX_MAX=32 : une machine forte).
//
//   ./grain            tout ; « ./grain 20000 » : autant de graines au hasard (3 000 sinon)
//   ./grain_cout       ce que coûtent les grains sur cette machine (compilé sans
//                      les gardes, comme l'app), sans rien vérifier
//   ./grain voir       les mesures, avec leurs chiffres
//   ./grain present    l'anneau lu au présent, seul (quelques secondes)
//   ./grain echo       l'écho granulaire, seul
//
// Le son se juge au spectre ou à l'échantillon. Les échantillons sont dans des
// blocs de mémoire à leur taille exacte : AddressSanitizer arrête l'essai à la
// première lecture au-dehors.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "../source/coeur/synthe_interne.h"

static int echecs, essais;
static bool voir;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)
#define VOIR(...)                                               \
    do {                                                        \
        if (voir)                                               \
            printf(__VA_ARGS__);                                \
    } while (0)

static void titre(const char *t)
{
    printf("[essai] %s\n", t);
}

static uint32_t graine_essai = 0x6AA1;
static uint32_t au_hasard(uint32_t n)
{
    return (hasard_suivant(&graine_essai) >> 8) % n;
}

#define FREQ ((double)HORLOGE_BUS / TOPS_PAR_TRAME)
#define SECONDE 32736                   // 1 023 blocs
static float ga[SECONDE * 8], da[SECONDE * 8];
static grain_nuage_t nuage;

// Une source faite d'une onde : trames × canaux, à libérer.
typedef double (*onde_t)(double k, int canal);
static double onde_freq = 440, onde_niveau = 10000;

static double sinus(double k, int canal)
{
    (void)canal;
    return onde_niveau * sin(2 * M_PI * onde_freq * k / FREQ);
}

static double continu(double k, int canal)
{
    (void)k;
    (void)canal;
    return onde_niveau;
}

// Une phrase : trois partiels qui montent, un peu de bruit, une attaque au début.
static double phrase(double k, int canal)
{
    static uint32_t h;
    if (k == 0 && !canal)
        h = 0xB0B;
    double t = k / FREQ, s = 0;
    for (int p = 1; p <= 3; p++)
        s += sin(2 * M_PI * p * (180 * t + 30 * t * t)) / p;
    return 6000 * s + ((int)(hasard_suivant(&h) >> 20) - 2048) * 0.4;
}

static double souffle(double k, int canal)
{
    static uint32_t h;
    if (k == 0 && !canal)
        h = 0x50FF1E;
    return ((int)(hasard_suivant(&h) >> 16) - 32768) * 0.4;
}

static int16_t *faire(onde_t o, uint32_t trames, int canaux)
{
    int16_t *e = malloc((size_t)trames * (size_t)canaux * sizeof(int16_t));
    for (uint32_t i = 0; i < trames; i++)
        for (int c = 0; c < canaux; c++)
            e[i * (uint32_t)canaux + (uint32_t)c] = (int16_t)lround(o(i, c));
    return e;
}

static grain_entree_t entree_de(const int16_t *ech, uint32_t tete, uint32_t boucle, int canaux, int frequence)
{
    sample_t s;
    memset(&s, 0, sizeof(s));
    s.frequence = (uint16_t)frequence;
    s.canaux = (uint8_t)canaux;
    s.nb_zones = 1;
    s.zones[0] = (sample_zone_t){ ech, tete, boucle, 60, 0, 127 };
    grain_entree_t e;
    memset(&e, 0, sizeof(e));
    e.source[0] = grain_source_zone(&s, 0);
    e.pas[0] = e.pas[1] = e.source[0].vitesse;
    e.allure = 1;
    return e;
}

static void tirer_blocs(const uint8_t *b, const grain_entree_t *e, int blocs, float *g, float *d)
{
    for (int k = 0; k < blocs; k++)
        grain_bloc(&nuage, b, e, g + k * BLOC, d + k * BLOC);
}

static void un_nuage(uint8_t b[GRAIN_OCTETS], int taille, int densite)
{
    grain_defaut(b);
    if (taille >= 0)
        b[G_TAILLE] = (uint8_t)taille;
    if (densite >= 0)
        b[G_DENSITE] = (uint8_t)densite;
}

static double efficace(const float *x, int n)
{
    double s = 0;
    for (int i = 0; i < n; i++)
        s += (double)x[i] * x[i];
    return sqrt(s / n);
}

static double db(double a, double b)
{
    return 20 * log10((a > 1e-9 ? a : 1e-9) / (b > 1e-9 ? b : 1e-9));
}

// Un sinus de cette fréquence ajusté à n trames (moindres carrés) : son
// amplitude, et ce qui reste une fois ôté.
static double ajuster(const float *x, int n, double f, double *amplitude)
{
    double cc = 0, ss = 0, cs = 0, xc = 0, xs = 0, w = 2 * M_PI * f / FREQ;
    for (int i = 0; i < n; i++)
    {
        double c = cos(w * i), s = sin(w * i);
        cc += c * c;
        ss += s * s;
        cs += c * s;
        xc += x[i] * c;
        xs += x[i] * s;
    }
    double det = cc * ss - cs * cs, a = (xc * ss - xs * cs) / det, b = (xs * cc - xc * cs) / det, r = 0;
    for (int i = 0; i < n; i++)
    {
        double e = x[i] - a * cos(w * i) - b * sin(w * i);
        r += e * e;
    }
    *amplitude = sqrt(a * a + b * b);
    return sqrt(r / n);
}

// La puissance d'une bande, par une transformée de Fourier fenêtrée de 65 536
// trames (un demi-hertz par raie).
#define SPECTRE 65536
static double sp_re[SPECTRE], sp_im[SPECTRE];

static void fourier(double *re, double *im, int n)
{
    for (int i = 1, j = 0; i < n; i++)
    {
        int bit = n >> 1;
        for (; j & bit; bit >>= 1)
            j ^= bit;
        j ^= bit;
        if (i < j)
        {
            double t = re[i];
            re[i] = re[j];
            re[j] = t;
            t = im[i];
            im[i] = im[j];
            im[j] = t;
        }
    }
    for (int l = 2; l <= n; l <<= 1)
    {
        double a = -2 * M_PI / l, wr = cos(a), wi = sin(a);
        for (int i = 0; i < n; i += l)
        {
            double cr = 1, ci = 0;
            for (int k = 0; k < l / 2; k++)
            {
                int p = i + k, q = p + l / 2;
                double xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr;
                re[q] = re[p] - xr;
                im[q] = im[p] - xi;
                re[p] += xr;
                im[p] += xi;
                double t = cr * wr - ci * wi;
                ci = cr * wi + ci * wr;
                cr = t;
            }
        }
    }
}

static void spectre(const float *x)
{
    for (int i = 0; i < SPECTRE; i++)
    {
        double a = 2 * M_PI * i / (SPECTRE - 1);
        sp_re[i] = x[i] * (0.35875 - 0.48829 * cos(a) + 0.14128 * cos(2 * a) - 0.01168 * cos(3 * a));
        sp_im[i] = 0;
    }
    fourier(sp_re, sp_im, SPECTRE);
}

static double bande(double de, double a)
{
    double s = 0;
    for (int i = (int)(de * SPECTRE / FREQ); i <= (int)(a * SPECTRE / FREQ) && i < SPECTRE / 2; i++)
        s += sp_re[i] * sp_re[i] + sp_im[i] * sp_im[i];
    return s;
}

static double cents(double f, double c)
{
    return f * pow(2, c / 1200);
}

// Le bloc : ses bornes, ses départs, ses lois.
static void essai_bloc(void)
{
    titre("le bloc : ses bornes, le nuage de départ, les cinq tout faits, les lois");
    uint8_t b[GRAIN_OCTETS];
    memset(b, 255, sizeof(b));
    grain_borner(b);
    for (int i = 0; i < GRAIN_OCTETS; i++)
        VERIFIER(b[i] == grain_borne(i), "l'octet %d borné à %d, pas %d", i, b[i], grain_borne(i));
    VERIFIER(grain_borne(G_VITESSE) == 200 && grain_borne(G_LECTURE) == 2 && grain_borne(G_TEMPO) == 6
                 && grain_borne(G_EPAIS) == 3 && grain_borne(NB_G) == 0 && grain_borne(-1) == 0 && NB_G == 25,
             "les bornes ne sont pas celles du plan");
    // Le projet et le fichier .son bornent un bloc sans le moteur
    // (grain_octets_borner de commun.h) : aux mêmes valeurs.
    uint8_t d[GRAIN_OCTETS];
    memset(d, 255, sizeof(d));
    grain_octets_borner(d);
    VERIFIER(!memcmp(b, d, sizeof(b)), "commun.h et grain.c ne bornent pas un bloc aux mêmes valeurs");
    grain_defaut(b);
    VERIFIER(b[G_INTERVALLE] == 0 && b[G_INT_PART] == 50, "le nuage de départ : pas d'intervalle, et la moitié des grains dès qu'on en choisit un");
    uint8_t c[GRAIN_OCTETS];
    memcpy(c, b, sizeof(c));
    grain_borner(c);
    VERIFIER(!memcmp(b, c, sizeof(b)) && b[G_LECTURE] == LECTURE_GRAINS, "le nuage de départ sort de ses bornes");
    b[G_PLACE] = 77;
    b[G_FENETRE_DE] = 12;
    b[G_FENETRE_A] = 99;
    b[G_MELANGE] = 40;
    for (int n = 0; n < NB_NUAGES; n++)
    {
        VERIFIER(grain_prereglage(n, b), "pas de nuage %d", n);
        memcpy(c, b, sizeof(c));
        grain_borner(c);
        VERIFIER(!memcmp(b, c, sizeof(b)) && NOMS_NUAGES[n][0], "%s sort de ses bornes", NOMS_NUAGES[n]);
        VERIFIER(b[G_PLACE] == 77 && b[G_FENETRE_DE] == 12 && b[G_FENETRE_A] == 99 && b[G_MELANGE] == 40,
                 "%s ne garde pas la place, la fenêtre et le second son", NOMS_NUAGES[n]);
        memset(c, 0, sizeof(c));
        grain_prereglage(n, c);
        VERIFIER(c[G_LECTURE] == LECTURE_GRAINS && c[G_FENETRE_A] == 127, "%s, depuis un trait : pas de fenêtre", NOMS_NUAGES[n]);
    }
    memcpy(c, b, sizeof(c));
    VERIFIER(!grain_prereglage(NB_NUAGES, b) && !grain_prereglage(-1, b) && !memcmp(b, c, sizeof(b)),
             "un nuage inconnu change le bloc");
    VERIFIER(grain_taille_dms(0) == 50 && grain_taille_dms(127) == 5000 && grain_densite_c(0) == 100
                 && grain_densite_c(127) == 10000 && grain_hauteur_c(0) == 0 && grain_hauteur_c(1) == 3
                 && grain_hauteur_c(127) == 1200 && grain_ecart_ms(0, 2000) == 0 && grain_ecart_ms(1, 2000) == 1
                 && grain_ecart_ms(127, 2000) == 1000 && grain_a_la_fois(0) == 16 && grain_a_la_fois(3) == 200,
             "les lois ne vont pas d'un bout à l'autre");
}

// À la vitesse du son, sans hasard, à sa racine : le nuage redonne le son.
static void essai_transparent(void)
{
    titre("à la vitesse du son et sans hasard, le nuage redonne le son");
    const int blocs = 2 * SECONDE / BLOC;
    for (int cas = 0; cas < 6; cas++)
    {
        const int demi = cas & 1, canaux = 1 + (cas >> 1 & 1), n = blocs * BLOC;
        const uint32_t trames = (uint32_t)(n >> demi) + 200;
        int16_t *ech = faire(phrase, trames, canaux);
        grain_entree_t e = entree_de(ech, trames, 0, canaux, demi ? SAMPLE_FREQ_DEMI : SAMPLE_FREQ_PLEINE);
        uint8_t b[GRAIN_OCTETS];
        un_nuage(b, cas >= 4 ? 60 : -1, cas >= 4 ? 127 : -1);
        b[G_FORME] = cas >= 4 ? GRAIN_TRIANGLE : GRAIN_CLOCHE;
        grain_partir(&nuage, 1);
        tirer_blocs(b, &e, blocs, ga, da);
        // Tranche par tranche de 20 ms, dès la première : le niveau, et ce qui
        // reste une fois le son ôté (à 32 kHz, où il doit sortir trame pour trame).
        double pire = 0, reste = 0, tout = 0;
        for (int t = 0; t + 640 <= n; t += 640)
        {
            static float vrai[640];
            for (int i = 0; i < 640; i++)
                vrai[i] = ech[(uint32_t)((t + i) >> demi) * (uint32_t)canaux];
            double ecart = fabs(db(efficace(ga + t, 640), efficace(vrai, 640)));
            if (ecart > pire)
                pire = ecart;
            for (int i = 0; i < 640; i++)
            {
                double r = ga[t + i] - vrai[i];
                reste += r * r;
                tout += (double)vrai[i] * vrai[i];
            }
        }
        VOIR("  cas %d : au pire %.2f dB ; le reste à %.1f dB\n", cas, pire, 10 * log10(reste / tout));
        VERIFIER(pire < 1, "cas %d : le niveau s'écarte de %.2f dB", cas, pire);
        VERIFIER(demi || 10 * log10(reste / tout) < (cas == 4 ? -35 : -45), "cas %d : ce n'est pas le même son, reste %.1f dB", cas,
                 10 * log10(reste / tout));
        VERIFIER(canaux == 2 || !memcmp(ga, da, (size_t)n * sizeof(float)), "un son mono, sans hasard : deux côtés différents");
        free(ech);
    }

    // À rebours, tous les grains retournés : le son à l'envers, au même niveau.
    const uint32_t trames = SECONDE;
    int16_t *ech = faire(phrase, trames, 1);
    grain_entree_t e = entree_de(ech, trames, 0, 1, SAMPLE_FREQ_PLEINE);
    uint8_t b[GRAIN_OCTETS];
    grain_defaut(b);
    b[G_VITESSE] = 50;
    b[G_ENVERS] = 100;
    grain_partir(&nuage, 1);
    tirer_blocs(b, &e, 500, ga, da);
    double reste = 0, tout = 0;
    for (int i = 0; i < 500 * BLOC; i++)
    {
        double v = ech[trames - 1 - (uint32_t)i], r = ga[i] - v;
        reste += r * r;
        tout += v * v;
    }
    VOIR("  à l'envers : le reste à %.1f dB\n", 10 * log10(reste / tout));
    VERIFIER(10 * log10(reste / tout) < -45, "à −100 %%, grains retournés : le son à l'envers, reste %.1f dB",
             10 * log10(reste / tout));

    // Un son en boucle se redonne sans fin, la couture comprise.
    onde_freq = FREQ * 100 / 8192;          // cent tours par boucle
    free(ech);
    ech = faire(sinus, 1000 + 8192, 1);
    e = entree_de(ech, 1000, 8192, 1, SAMPLE_FREQ_PLEINE);
    grain_defaut(b);
    grain_partir(&nuage, 1);
    tirer_blocs(b, &e, 3 * SECONDE / BLOC, ga, da);
    double amplitude, r = ajuster(ga, 3 * SECONDE, onde_freq, &amplitude);
    VOIR("  en boucle : %.1f dB, reste %.1f dB\n", db(amplitude, onde_niveau), db(r, amplitude));
    VERIFIER(fabs(db(amplitude, onde_niveau)) < 0.1 && db(r, amplitude) < -45, "trois secondes d'une boucle : %.2f dB, reste %.1f dB",
             db(amplitude, onde_niveau), db(r, amplitude));
    free(ech);
}

// Gelé, étiré : un sinus reste ce sinus.
static void essai_gel(void)
{
    titre("gelé, ralenti ou transposé, un sinus reste un sinus, à sa fréquence");
    static const double FREQS[] = { 55, 110, 440, 997.3, 3011, 5000 };
    static const int TAILLES[][2] = { { 83, 89 }, { 102, 95 }, { 60, 118 }, { 127, 80 } };
    double pire = -200, niveau = 0;
    for (int f = 0; f < 6; f++)
        for (int t = 0; t < 4; t++)
            for (int m = 0; m < 4; m++)
            {
                onde_freq = FREQS[f];
                int16_t *ech = faire(sinus, 2 * SECONDE, 1);
                grain_entree_t e = entree_de(ech, 2 * SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
                uint8_t b[GRAIN_OCTETS];
                un_nuage(b, TAILLES[t][0], TAILLES[t][1]);
                b[G_PLACE] = 100;
                double freq = onde_freq;
                if (m == 0)
                    b[G_GEL] = 1;
                else if (m == 1)
                {
                    b[G_VITESSE] = 125;             // deux fois plus lent
                    b[G_PLACE] = 10;
                }
                else if (m == 2)
                    b[G_VITESSE] = 60;              // à rebours
                else
                {
                    b[G_GEL] = 1;                   // une quinte plus haut
                    e.pas[0] = pow(2, 7 / 12.0);
                    freq *= e.pas[0];
                }
                grain_partir(&nuage, 7);
                tirer_blocs(b, &e, SECONDE / BLOC, ga, da);
                double a, r = ajuster(ga, SECONDE, freq, &a), d = db(r, a), n = fabs(db(a, onde_niveau));
                if (d > pire)
                    pire = d;
                if (n > niveau)
                    niveau = n;
                VERIFIER(d < -30, "%.0f Hz, taille %d, cas %d : le reste n'est qu'à %.1f dB du sinus", freq, TAILLES[t][0], m, d);
                VERIFIER(n < 0.3, "%.0f Hz, taille %d, cas %d : le niveau à %.2f dB", freq, TAILLES[t][0], m, db(a, onde_niveau));
                free(ech);
            }
    printf("  96 nuages : le reste à %.1f dB au pire, le niveau à %.2f dB près\n", pire, niveau);
}

// La tête : sur une rampe, le niveau dit où elle est.
static double rampe_l;
static double rampe(double k, int canal)
{
    (void)canal;
    return 2000 + 28000 * k / rampe_l;
}

static void essai_tete(void)
{
    titre("la tête avance à sa vitesse, gèle, reprend au bout de la fenêtre");
    const uint32_t trames = 4 * SECONDE;
    rampe_l = trames;
    int16_t *ech = faire(rampe, trames, 1);
    static const struct { int vitesse, place; } CAS[] = { { 150, 0 }, { 125, 0 }, { 200, 30 }, { 100, 60 }, { 50, 90 }, { 0, 120 } };
    for (int c = 0; c < 6; c++)
    {
        grain_entree_t e = entree_de(ech, trames, 0, 1, SAMPLE_FREQ_PLEINE);
        uint8_t b[GRAIN_OCTETS];
        grain_defaut(b);
        b[G_VITESSE] = (uint8_t)CAS[c].vitesse;
        b[G_PLACE] = (uint8_t)CAS[c].place;
        grain_partir(&nuage, 3);
        tirer_blocs(b, &e, SECONDE / BLOC, ga, da);
        double pire = 0;
        for (int t = 4000; t < SECONDE - 1100; t += 1000)
        {
            double m = 0;
            for (int i = 0; i < 1024; i++)
                m += ga[t + i] / 1024;
            double la = (m - 2000) / 28000 * trames, vrai = CAS[c].place / 127.0 * trames + (CAS[c].vitesse - 100) / 50.0 * (t + 512);
            // (un grain en retard d'une crête de l'autre : 5 % de niveau, donc de place, ici)
            double ecart = fabs(la - vrai) / FREQ * 1000;
            if (ecart > pire)
                pire = ecart;
        }
        VOIR("  vitesse %d : %.0f ms au pire\n", CAS[c].vitesse, pire);
        VERIFIER(pire < 25 + 0.055 * (2000 + CAS[c].place / 127.0 * trames) / FREQ * 1000 + 40,
                 "vitesse %d : la tête à %.0f ms de sa place", CAS[c].vitesse, pire);
    }
    // Le gel, en route : elle s'arrête où elle est, et repart de là.
    grain_entree_t e = entree_de(ech, trames, 0, 1, SAMPLE_FREQ_PLEINE);
    uint8_t b[GRAIN_OCTETS];
    grain_defaut(b);
    grain_partir(&nuage, 3);
    tirer_blocs(b, &e, 500, ga, da);
    b[G_GEL] = 1;
    tirer_blocs(b, &e, 1, ga, da);
    float la = nuage.tete.vue[0];
    e.place = 0.3;                      // gelée, plus rien ne la pousse
    tirer_blocs(b, &e, 500, ga, da);
    VERIFIER(fabsf(la - 500.0f * BLOC / trames) < 1e-4f && nuage.tete.vue[0] == la, "gelée, la tête va de %f à %f", la,
             nuage.tete.vue[0]);
    e.place = 0;
    b[G_GEL] = 0;
    tirer_blocs(b, &e, 101, ga, da);
    VERIFIER(fabsf(nuage.tete.vue[0] - la - 100.0f * BLOC / trames) < 1e-4f, "dégelée, elle repart de %f à %f", la,
             nuage.tete.vue[0]);
    // La fenêtre : la tête y tourne, et n'en sort jamais.
    b[G_FENETRE_DE] = 30;
    b[G_FENETRE_A] = 40;
    for (int v = 0; v <= 200; v += 25)
    {
        b[G_VITESSE] = (uint8_t)v;
        grain_partir(&nuage, 3);
        float mini = 2, maxi = -1;
        for (int k = 0; k < 2000; k++)
        {
            tirer_blocs(b, &e, 1, ga, da);
            mini = nuage.tete.vue[0] < mini ? nuage.tete.vue[0] : mini;
            maxi = nuage.tete.vue[0] > maxi ? nuage.tete.vue[0] : maxi;
        }
        VERIFIER(mini >= 0 && maxi <= 1 && (v == 100 ? maxi == 0 : maxi - mini > 0.95f), "vitesse %d : la tête de %f à %f", v,
                 mini, maxi);
    }
    free(ech);
}

// Sur un son continu, sans recouvrement : l'enveloppe des grains à nu.
static void essai_cadence(void)
{
    titre("la densité et la taille se retrouvent dans l'enveloppe");
    int16_t *ech = faire(continu, SECONDE, 1);
    grain_entree_t e = entree_de(ech, SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    static const int CAS[][2] = { { 0, 127 }, { 0, 0 }, { 30, 64 }, { 60, 64 }, { 83, 30 }, { 40, 100 }, { 127, 0 } };
    for (int c = 0; c < 7; c++)
        for (int forme = 0; forme < NB_FORMES_GRAIN; forme++)
        {
            uint8_t b[GRAIN_OCTETS];
            un_nuage(b, CAS[c][0], CAS[c][1]);
            b[G_GEL] = 1;
            b[G_FORME] = (uint8_t)forme;
            grain_partir(&nuage, 1);
            const int n = 6 * SECONDE;
            tirer_blocs(b, &e, n / BLOC, ga, da);
            // Les grains : ce qui dépasse zéro, d'un seul tenant.
            // (le dernier est peut-être coupé : il ne compte que pour son départ)
            int nb = 0, premier = -1, dernier = 0, large = 0, complets = 0, crete_a = 0;
            float crete = 0;
            for (int i = 0; i < n; i++)
            {
                if (ga[i] > 0.01f && (i == 0 || ga[i - 1] <= 0.01f))
                {
                    if (premier < 0)
                        premier = i;
                    dernier = i;
                    nb++;
                    complets = large;
                }
                large += ga[i] > 0.01f;
                if (nb == 1 && ga[i] > crete)
                {
                    crete = ga[i];
                    crete_a = i - premier;
                }
            }
            double taille = grain_taille_dms(CAS[c][0]) / 10.0, densite = grain_densite_c(CAS[c][1]) / 100.0;
            double lue = nb > 1 ? (nb - 1) * FREQ / (dernier - premier) : 0, ms = complets / (double)(nb - 1) / FREQ * 1000;
            VERIFIER(nb > 1 && fabs(lue / densite - 1) < 0.01, "taille %d, densité %d : %.2f par seconde, pas %.2f", CAS[c][0],
                     CAS[c][1], lue, densite);
            VERIFIER(fabs(ms / taille - 1) < 0.08, "forme %d, taille %d : %.1f ms, pas %.1f", forme, CAS[c][0], ms, taille);
            double ou = crete_a / (taille * FREQ / 1000);
            VERIFIER(forme < GRAIN_PERCUSSIVE ? fabs(ou - 0.5) < 0.02 : forme == GRAIN_PERCUSSIVE ? ou < 0.22 : ou > 0.78,
                     "forme %d, taille %d : le plus fort à %.2f du grain", forme, CAS[c][0], ou);
            VERIFIER(crete > onde_niveau * 0.7 && crete < onde_niveau * 1.01, "forme %d : la crête à %.0f", forme, crete);
        }
    // Le niveau ne dépend ni de la densité ni de l'épaisseur, une fois les grains
    // recouverts ; et ceux qui sont permis à la fois ne se dépassent pas.
    for (int epais = 0; epais < 4; epais++)
        for (int densite = 95; densite <= 127; densite += 16)
        {
            uint8_t b[GRAIN_OCTETS];
            un_nuage(b, 110, densite);
            b[G_GEL] = 1;
            b[G_EPAIS] = (uint8_t)epais;
            grain_partir(&nuage, 1);
            int plus = 0;
            for (int k = 0; k < 1000; k++)
            {
                tirer_blocs(b, &e, 1, ga + k * BLOC, da + k * BLOC);
                plus = nuage.nb > plus ? nuage.nb : plus;
            }
            double attendus = grain_densite_c(densite) / 100.0 * grain_couches(epais) * grain_taille_dms(110) / 10000.0;
            if (attendus > grain_a_la_fois(epais))
                attendus = grain_a_la_fois(epais);
            VERIFIER(plus <= grain_a_la_fois(epais) + 1 && fabs(plus - attendus) <= 2, "épais %d, densité %d : %d grains, pas %.1f",
                     epais, densite, plus, attendus);
            VERIFIER(fabs(db(efficace(ga, 32000), onde_niveau)) < 0.6, "épais %d, densité %d : %.2f dB", epais, densite,
                     db(efficace(ga, 32000), onde_niveau));
        }
    free(ech);

    // Ni du son : une phrase, du bruit (des grains qui ne s'ajoutent pas en phase),
    // dès ses premières millisecondes.
    titre("le nuage garde le niveau du son, qu'il s'ajoute en phase ou non");
    for (int o = 0; o < 2; o++)
    {
        ech = faire(o ? souffle : phrase, 2 * SECONDE, 1);
        double vrai = 0;
        for (int i = 0; i < 2 * SECONDE; i++)
            vrai += (double)ech[i] * ech[i] / (2 * SECONDE);
        for (int epais = 0; epais < 4; epais++)
            for (int m = 0; m < 4; m++)
            {
                e = entree_de(ech, 2 * SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
                uint8_t b[GRAIN_OCTETS];
                un_nuage(b, 110, 105);
                b[G_EPAIS] = (uint8_t)epais;
                b[G_PLACE] = 40;
                b[G_GEL] = m < 3;
                b[G_D_PLACE] = m == 1 ? 20 : m == 2 ? 100 : 0;
                b[G_VITESSE] = 130;
                grain_partir(&nuage, 2);
                tirer_blocs(b, &e, 2 * SECONDE / BLOC, ga, da);
                double n = db(efficace(ga, 2 * SECONDE), sqrt(vrai)), debut = db(efficace(ga, 3000), sqrt(vrai));
                VOIR("  %s, épais %d, cas %d : %.1f dB (au début %.1f)\n", o ? "bruit" : "phrase", epais, m, n, debut);
                VERIFIER(fabs(n) < 2.5 && fabs(debut) < 5, "%s, épais %d, cas %d : le nuage à %.1f dB du son (au début %.1f)",
                         o ? "bruit" : "phrase", epais, m, n, debut);
            }
        free(ech);
    }
}

static void essai_hauteurs(void)
{
    titre("la dispersion de hauteur et les intervalles se lisent dans le spectre");
    onde_freq = 1000;
    int16_t *ech = faire(sinus, 2 * SECONDE, 1);
    grain_entree_t e = entree_de(ech, 2 * SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    uint8_t b[GRAIN_OCTETS];
    // De longs grains : une raie de ± 5 Hz chacun.
    for (int v = 40; v <= 127; v += 29)
    {
        un_nuage(b, 127, 100);
        b[G_GEL] = 1;
        b[G_PLACE] = 60;
        b[G_D_HAUTEUR] = (uint8_t)v;
        grain_partir(&nuage, 5);
        tirer_blocs(b, &e, 8 * SECONDE / BLOC, ga, da);
        double c = grain_hauteur_c(v), dedans = 0, haut = 0, tout = 0;
        for (int s = 0; s < 3; s++)
        {
            spectre(ga + 1000 + s * SPECTRE);
            dedans += bande(cents(1000, -c) - 8, cents(1000, c) + 8);
            haut += bande(cents(1000, c / 2), cents(1000, c) + 8);
            tout += bande(20, 16000);
        }
        VOIR("  ± %.0f centièmes : dehors %.1f dB, le quart du haut %.0f %%\n", c, 10 * log10(1 - dedans / tout), 100 * haut / tout);
        VERIFIER(1 - dedans / tout < 0.001, "± %.0f centièmes : %.2f %% au-dehors", c, 100 * (1 - dedans / tout));
        VERIFIER(haut / tout > 0.1 && haut / tout < 0.42, "± %.0f centièmes : %.0f %% dans le quart du haut", c, 100 * haut / tout);
    }
    static const double RAPPORTS[NB_INTERVALLES][2] = { { 1, 1 }, { 2, 2 }, { 0.5, 0.5 }, { 1.4983, 1.4983 }, { 1.3348, 1.3348 }, { 0.5, 2 } };
    for (int i = 1; i < NB_INTERVALLES; i++)
        for (int part = 50; part <= 100; part += 50)
        {
            un_nuage(b, 110, 110);
            b[G_GEL] = 1;
            b[G_PLACE] = 60;
            b[G_INTERVALLE] = (uint8_t)i;
            b[G_INT_PART] = (uint8_t)part;
            grain_partir(&nuage, 5);
            tirer_blocs(b, &e, 3 * SECONDE / BLOC, ga, da);
            spectre(ga);
            double tout = bande(20, 16000), base = bande(960, 1040) / tout;
            double la = bande(1000 * RAPPORTS[i][0] - 40, 1000 * RAPPORTS[i][0] + 40) / tout;
            double lb = bande(1000 * RAPPORTS[i][1] - 40, 1000 * RAPPORTS[i][1] + 40) / tout;
            VOIR("  intervalle %d, %d %% : %.2f à la note, %.2f et %.2f à l'intervalle\n", i, part, base, la, lb);
            VERIFIER(part == 100 ? base < 0.01 : base > 0.2, "intervalle %d à %d %% : %.0f %% à la note", i, part, 100 * base);
            VERIFIER(la > (i == INTERVALLE_DEUX ? 0.08 : 0.2) && lb > (i == INTERVALLE_DEUX ? 0.08 : 0.2),
                     "intervalle %d à %d %% : %.0f %% et %.0f %% à sa place", i, part, 100 * la, 100 * lb);
            VERIFIER(base + la + (i == INTERVALLE_DEUX ? lb : 0) > 0.97, "intervalle %d : le reste ailleurs", i);
        }
    free(ech);

    // Lu finement, comme lire_fin : transposé de huit demi-tons, 12 kHz ne se
    // replie pas ; un son à 16 kHz n'a pas d'image.
    onde_freq = 12000;
    ech = faire(sinus, 2 * SECONDE, 1);
    e = entree_de(ech, 2 * SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    e.pas[0] = pow(2, 8 / 12.0);
    un_nuage(b, 127, 100);
    b[G_GEL] = 1;
    grain_partir(&nuage, 1);
    tirer_blocs(b, &e, 3 * SECONDE / BLOC, ga, da);
    double repli = db(efficace(ga, 2 * SECONDE), onde_niveau / sqrt(2));
    e = entree_de(ech, 2 * SECONDE, 0, 1, SAMPLE_FREQ_DEMI);    // les mêmes trames, lues à 16 kHz : 6 kHz
    grain_partir(&nuage, 1);
    tirer_blocs(b, &e, 3 * SECONDE / BLOC, ga, da);
    spectre(ga);
    double image = 10 * log10(bande(9000, 16300) / bande(5500, 6500));
    printf("  le repliement à huit demi-tons : %.1f dB ; les images d'un son à 16 kHz : %.1f dB\n", repli, image);
    VERIFIER(repli < -60 && image < -60, "le repliement à %.1f dB, les images à %.1f dB", repli, image);
    free(ech);
}

static void essai_cotes(void)
{
    titre("le pano et le niveau au hasard, le second sample, les poussées");
    int16_t *ech = faire(continu, SECONDE, 1);
    grain_entree_t e = entree_de(ech, SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    uint8_t b[GRAIN_OCTETS];
    un_nuage(b, 40, 40);                // des grains séparés
    b[G_GEL] = 1;
    b[G_D_PAN] = 127;
    grain_partir(&nuage, 9);
    tirer_blocs(b, &e, 7 * SECONDE / BLOC, ga, da);
    double gauche = 0;
    int nb = 0, bords = 0;
    for (int i = 1; i < 7 * SECONDE - 1; i++)
    {
        double p = (double)ga[i] * ga[i] + (double)da[i] * da[i], avant = (double)ga[i - 1] * ga[i - 1] + (double)da[i - 1] * da[i - 1],
               apres = (double)ga[i + 1] * ga[i + 1] + (double)da[i + 1] * da[i + 1];
        if (p > 1e6 && p >= avant && p > apres)
        {
            nb++;
            double part = ga[i] * (double)ga[i] / p;
            gauche += part;
            bords += part < 0.1 || part > 0.9;
            VERIFIER(fabs(p / (2 * onde_niveau * onde_niveau) - 1) < 0.02, "un grain de puissance %.2f", p / (2 * onde_niveau * onde_niveau));
        }
    }
    VERIFIER(nb > 15 && fabs(gauche / nb - 0.5) < 0.2 && bords > nb / 8, "le pano : %d grains, %.2f à gauche, %d sur les bords", nb,
             gauche / nb, bords);
    b[G_D_PAN] = 0;
    b[G_D_NIVEAU] = 127;
    grain_partir(&nuage, 9);
    tirer_blocs(b, &e, 7 * SECONDE / BLOC, ga, da);
    double fort = 0, faible = 1e9;
    for (int i = 1; i < 7 * SECONDE - 1; i++)
        if (ga[i] > 1 && ga[i] >= ga[i - 1] && ga[i] > ga[i + 1])
        {
            fort = ga[i] > fort ? ga[i] : fort;
            faible = ga[i] < faible ? ga[i] : faible;
        }
    VERIFIER(fort > 0.8 * onde_niveau && fort <= onde_niveau && faible < 0.3 * onde_niveau, "le niveau : de %.0f à %.0f", faible, fort);
    free(ech);

    // Deux sons : la part de chacun au spectre.
    onde_freq = 500;
    ech = faire(sinus, SECONDE, 1);
    onde_freq = 2000;
    int16_t *autre = faire(sinus, 3000, 2);
    grain_entree_t f = entree_de(autre, 3000, 0, 2, SAMPLE_FREQ_PLEINE);
    e = entree_de(ech, SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    e.source[1] = f.source[0];
    static const int PARTS[] = { 0, 32, 64, 96, 127 };
    for (int k = 0; k < 5; k++)
    {
        un_nuage(b, 83, 110);
        b[G_MELANGE] = (uint8_t)PARTS[k];
        grain_partir(&nuage, 11);
        tirer_blocs(b, &e, 3 * SECONDE / BLOC, ga, da);
        spectre(ga);
        double p = bande(1900, 2100) / (bande(400, 600) + bande(1900, 2100)), vrai = PARTS[k] / 127.0;
        VOIR("  second son à %d : %.2f\n", PARTS[k], p);
        VERIFIER(k == 0 ? p < 1e-4 : k == 4 ? p > 0.9999 : fabs(p - vrai) < 0.25, "le second son à %d : %.2f de la puissance", PARTS[k], p);
    }
    free(ech);
    free(autre);

    // Les poussées : la place d'une demi-fenêtre, la taille de deux octaves.
    rampe_l = SECONDE;
    ech = faire(rampe, SECONDE, 1);
    e = entree_de(ech, SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    un_nuage(b, 60, 110);
    b[G_VITESSE] = 100;
    e.place = 0.5;
    e.taille = -2;
    grain_partir(&nuage, 1);
    tirer_blocs(b, &e, 100, ga, da);
    VERIFIER(fabs(nuage.tete.vue[0] - 0.5) < 1e-6, "poussée d'une demi-fenêtre, la tête est à %f", nuage.tete.vue[0]);
    VERIFIER(abs(nuage.grains[0].duree * 4 - (int)(grain_taille_dms(60) * FREQ / 10000)) < 8, "poussée de deux octaves, un grain dure %d trames",
             nuage.grains[0].duree);
    e.place_tenue = true;
    b[G_PLACE] = 127;
    tirer_blocs(b, &e, 1, ga, da);
    VERIFIER(nuage.tete.vue[0] == 1, "sous le doigt, la tête est à %f", nuage.tete.vue[0]);
    free(ech);
}

// Le tempo : les grains tombent sur les divisions, à la trame.
static void essai_tempo(void)
{
    titre("calés sur le tempo, les grains tombent sur leur division, swing compris");
    int16_t *ech = faire(continu, SECONDE, 1);
    grain_entree_t e = entree_de(ech, SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
    static const double PAS[NB_TEMPOS] = { 0, 4, 2, 4 / 3.0, 1, 2 / 3.0, 0.5 };
    for (int d = TEMPO_NOIRE; d < NB_TEMPOS; d++)
    {
        uint8_t b[GRAIN_OCTETS];
        un_nuage(b, 40, 0);
        b[G_GEL] = 1;
        b[G_TEMPO] = (uint8_t)d;
        grain_temps_t t = { 17.0, 3000 };       // un pas commence avec le nuage
        e.temps = &t;
        grain_partir(&nuage, 1);
        int nb = 0, faux = 0;
        double pire = 0;
        for (int k = 0; k < 3000; k++, t.pas += BLOC / t.trames)
        {
            grain_naissance_t nais[GRAIN_NAISSANCES];
            int n = grain_tete_bloc(&nuage.tete, b, &e, nais);
            for (int i = 0; i < n; i++)
            {
                if (nb++)
                {
                    double la = (t.pas + nais[i].trame / t.trames) / PAS[d], ecart = fabs(la - rint(la)) * PAS[d] * t.trames;
                    pire = ecart > pire ? ecart : pire;
                    faux += ecart > 1.01;
                }
                else
                {
                    faux += k || nais[i].trame;
                }
            }
        }
        double attendues = 3000 * BLOC / t.trames / PAS[d];
        VERIFIER(!faux && fabs(nb - attendues) <= 1.5, "division %d : %d grains (%.1f attendus), %d à côté, %.1f trames au pire", d, nb,
                 attendues, faux, pire);
    }
    e.temps = NULL;
    free(ech);

    // Par le synthé : un swing (un pas long, un pas court), le séquenceur dit
    // chaque pas à sa trame.
    synthe_init();
    synthe_grain_graine(1);
    double vrai = 0;
    int pires = 0;
    for (int pas = 0, trame = 0; pas < 64; pas++)
    {
        const int dure = pas & 1 ? 3000 : 5000, bloc = trame / BLOC;
        synthe_grain_tempo(dure);
        synthe_grain_pas(pas & 15, trame % BLOC);
        int16_t s[2 * BLOC];
        for (int k = bloc; k < (trame + dure) / BLOC; k++)
        {
            synthe_bloc(s);
            vrai = pas + (k * BLOC - trame) / (double)dure;
            double ecart = fabs(remainder(S.grain_temps.pas - vrai, 4)) * dure;
            pires = ecart > pires ? (int)ecart : pires;
        }
        trame += dure;
    }
    VERIFIER(pires <= 1, "sous un swing, le temps du projet s'écarte de %d trames", pires);
}

// La mémoire de ce qui passe.
static void essai_anneau(void)
{
    titre("un anneau qu'on remplit : transparent, tenu quand il gèle, jamais en avance");
    enum { ANNEAU = 24000 };
    grain_anneau_t a;
    int16_t *memoire = malloc(ANNEAU * 2 * sizeof(int16_t));
    grain_anneau_vider(&a, memoire, ANNEAU, 2);
    uint8_t b[GRAIN_OCTETS];
    grain_defaut(b);
    b[G_PLACE] = 127;
    int16_t *ech = faire(phrase, 3 * SECONDE, 2);
    grain_partir(&nuage, 1);
    for (int k = 0; k < 2 * SECONDE / BLOC; k++)
        grain_effet(&nuage, &a, b, ech + k * BLOC * 2, ga + k * BLOC, da + k * BLOC);
    // Le même son, à un retard près : celui qui laisse le moins de reste.
    double mieux = 1e30;
    int retard = 0;
    for (int r = 0; r < 200; r++)
    {
        double reste = 0;
        for (int i = SECONDE; i < SECONDE + 8000; i++)
        {
            double v = ga[i] - ech[(i - r) * 2];
            reste += v * v;
        }
        if (reste < mieux)
        {
            mieux = reste;
            retard = r;
        }
    }
    double tout = 0;
    for (int i = SECONDE; i < SECONDE + 8000; i++)
        tout += (double)ech[(i - retard) * 2] * ech[(i - retard) * 2];
    printf("  au présent : %.1f ms de retard, le reste à %.1f dB\n", retard / FREQ * 1000, 10 * log10(mieux / tout));
    VERIFIER(retard <= 64 && 10 * log10(mieux / tout) < -26, "au présent : %d trames de retard, reste %.1f dB", retard,
             10 * log10(mieux / tout));
    free(ech);

    // Gelé : ce qui sonnait tient, cinq secondes, sans que rien n'y entre plus.
    onde_freq = 330;
    ech = faire(sinus, SECONDE, 2);
    grain_anneau_vider(&a, memoire, ANNEAU, 2);
    grain_partir(&nuage, 1);
    for (int k = 0; k < SECONDE / BLOC; k++)
        grain_effet(&nuage, &a, b, ech + k * BLOC * 2, ga, da);
    b[G_GEL] = 1;
    static const int16_t rien[BLOC * 2];
    for (int k = 0; k < 5 * SECONDE / BLOC; k++)
        grain_effet(&nuage, &a, b, rien, ga + k * BLOC, da + k * BLOC);
    double amplitude, r = ajuster(ga + 4 * SECONDE, SECONDE, 330, &amplitude);
    VERIFIER(fabs(db(amplitude, onde_niveau)) < 1 && db(r, amplitude) < -25, "gelé, le son est à %.1f dB cinq secondes après, reste %.1f dB",
             db(amplitude, onde_niveau), db(r, amplitude));
    free(ech);

    // Le présent ne se dépasse pas : au-delà de ce qui est écrit, l'anneau garde
    // un tour d'avant, ici des crêtes qu'on ne doit jamais entendre.
    ech = faire(continu, 1, 1);
    for (int g = 0; g < 400; g++)
    {
        const int canaux = 1 + (int)au_hasard(2), trames = 3000 + (int)au_hasard(ANNEAU - 3000);
        grain_anneau_vider(&a, memoire, (uint32_t)trames, canaux);
        for (int i = 0; i < trames * canaux; i++)
            memoire[i] = 30000;
        grain_defaut(b);
        for (int i = G_TAILLE; i < NB_G; i++)
            if (au_hasard(2))
                b[i] = (uint8_t)au_hasard((uint32_t)grain_borne(i) + 1);
        b[G_FENETRE_DE] = 0;
        b[G_FENETRE_A] = 127;
        b[G_PLACE] = 127;
        b[G_VITESSE] = 150;
        b[G_D_PLACE] = 0;
        b[G_GEL] = 0;
        b[G_TAILLE] = (uint8_t)au_hasard(80);
        a.ecrites = trames;         // tout l'anneau est plein de crêtes ; ce qui entre maintenant est nul
        grain_partir(&nuage, (uint32_t)g);
        float pire = 0;
        for (int k = 0; k < trames / BLOC - 4; k++)
        {
            grain_effet(&nuage, &a, b, rien, ga, da);
            // Les grains nés depuis assez longtemps ne lisent plus que du silence.
            if (k * BLOC > trames * 3 / 4)
                for (int i = 0; i < BLOC; i++)
                    pire = fabsf(ga[i]) > pire ? fabsf(ga[i]) : pire;
        }
        const double t = grain_taille_dms(b[G_TAILLE]) * FREQ / 10000;
        if (5 * t < trames * 3 / 4)
            VERIFIER(pire < 1, "graine %d : %.0f au présent, taille %.0f sur %d trames", g, pire, t, trames);
    }
    free(ech);
    free(memoire);
}

// Rien ne se lit hors du sample, ni hors de la fenêtre ; rien ne s'emballe.
static void essai_bornes(int graines)
{
    titre("au hasard : rien hors du sample ni de la fenêtre, le même hasard deux fois");
    long grains = 0;
    static float g2[64 * BLOC], d2[64 * BLOC];
    for (int g = 0; g < graines; g++)
    {
        int canaux[2], frequences[2];
        uint32_t trames[2], boucles[2];
        int16_t *ech[2] = { NULL, NULL };
        grain_entree_t e, f;
        uint8_t b[GRAIN_OCTETS];
        const bool deux = au_hasard(3) == 0, poison = !deux && au_hasard(2);
        for (int s = 0; s < 1 + deux; s++)
        {
            canaux[s] = 1 + (int)au_hasard(2);
            frequences[s] = au_hasard(2) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
            static const uint32_t LONGS[] = { 1, 5, 100, 3000, 40000 };
            trames[s] = 1 + au_hasard(LONGS[au_hasard(5)]);
            boucles[s] = au_hasard(2) ? au_hasard(trames[s] + 1) : 0;
            ech[s] = malloc(trames[s] * (uint32_t)canaux[s] * sizeof(int16_t));
            for (uint32_t i = 0; i < trames[s] * (uint32_t)canaux[s]; i++)
                ech[s][i] = (int16_t)(au_hasard(20000) - 10000);
        }
        e = entree_de(ech[0], trames[0] - boucles[0], boucles[0], canaux[0], frequences[0]);
        if (deux)
        {
            f = entree_de(ech[1], trames[1] - boucles[1], boucles[1], canaux[1], frequences[1]);
            e.source[1] = f.source[0];
        }
        grain_defaut(b);
        for (int i = G_TAILLE; i < NB_G; i++)
            if (au_hasard(2))
                b[i] = (uint8_t)au_hasard((uint32_t)grain_borne(i) + 1);
        if (poison)
        {
            // Hors de la fenêtre, des crêtes ; dedans, du silence : il doit sortir.
            int de = b[G_FENETRE_DE] < b[G_FENETRE_A] ? b[G_FENETRE_DE] : b[G_FENETRE_A], a = b[G_FENETRE_DE] ^ b[G_FENETRE_A] ^ de;
            uint32_t p = (uint32_t)((uint64_t)trames[0] * (uint32_t)de / 127), q = (uint32_t)((uint64_t)trames[0] * (uint32_t)a / 127);
            if (q - p < 48)             // une fenêtre fermée s'ouvre un peu
            {
                q = p + 48 < trames[0] ? p + 48 : trames[0];
                p = q > 48 ? q - 48 : 0;
            }
            for (uint32_t i = 0; i < trames[0]; i++)
                for (int k = 0; k < canaux[0]; k++)
                    ech[0][i * (uint32_t)canaux[0] + (uint32_t)k] = i >= p && i < q ? 0 : 30000;
        }
        static const double HAUTEURS[] = { 1, 1, 1.0594631, 0.5, 2, 0.01, 7.99, 8.01, 40, 1625 };
        e.pas[0] = HAUTEURS[au_hasard(10)] * e.source[0].vitesse;
        e.pas[1] = HAUTEURS[au_hasard(10)];
        grain_temps_t temps = { au_hasard(1000) / 7.0, 1 + au_hasard(9000) };
        if (au_hasard(2))
            e.temps = &temps;
        e.max = au_hasard(3) ? 0 : 1 + (int)au_hasard(200);
        const int blocs = 24 + (int)au_hasard(40);
        const uint32_t graine = au_hasard(1u << 20), reprise = graine_essai;
        for (int fois = 0; fois < 2; fois++)
        {
            graine_essai = reprise;
            double pas = temps.pas;
            uint8_t c[GRAIN_OCTETS];
            memcpy(c, b, sizeof(c));
            grain_partir(&nuage, graine);
            for (int k = 0; k < blocs; k++)
            {
                e.place = au_hasard(4) ? 0 : au_hasard(1000) / 500.0 - 1;
                e.taille = au_hasard(4) ? 0 : au_hasard(1000) / 250.0 - 2;
                e.place_tenue = au_hasard(10) == 0;
                if (au_hasard(12) == 0 && !poison)
                {
                    int i = 1 + (int)au_hasard(NB_G - 1);
                    c[i] = (uint8_t)au_hasard((uint32_t)grain_borne(i) + 1);
                }
                grain_bloc(&nuage, c, &e, fois ? g2 + k * BLOC : ga + k * BLOC, fois ? d2 + k * BLOC : da + k * BLOC);
                temps.pas += BLOC / temps.trames;
                VERIFIER(nuage.nb <= GRAINS_MAX, "graine %d : %d grains", g, nuage.nb);
                grains += nuage.nb;
            }
            temps.pas = pas;
        }
        double fort = 0;
        for (int i = 0; i < blocs * BLOC; i++)
        {
            double a = fabs((double)ga[i]) + fabs((double)da[i]);
            fort = a > fort || a != a ? a : fort;
        }
        VERIFIER(!memcmp(ga, g2, (size_t)blocs * BLOC * sizeof(float)) && !memcmp(da, d2, (size_t)blocs * BLOC * sizeof(float)),
                 "graine %d : deux fois le même nuage, deux sons", g);
        VERIFIER(poison ? fort == 0 : fort < 400000, "graine %d : %g en sortie%s", g, fort, poison ? ", d'une fenêtre muette" : "");
        free(ech[0]);
        free(ech[1]);
    }
    printf("  %d graines, %ld grains lus\n", graines, grains);
}

// Le synthé

static patch_t patch_neutre(void)
{
    patch_t p;
    memset(&p, 0, sizeof(p));
    p.p[P_FORME1] = p.p[P_FORME2] = FORME_SINUS;
    p.p[P_DEMITONS] = 24;
    p.p[P_DESACCORD] = 50;
    p.p[P_COUPURE] = 127;
    p.p[P_ENV_FILTRE] = 64;
    p.p[P_FS] = 127;
    p.p[P_AS] = 127;
    p.p[P_VOLUME] = 100;
    p.p[P_PAN] = 64;
    p.p[P_ENV_MOD] = 64;
    p.p[P_ECART] = 40;
    p.p[P_STEREO] = 127;
    patch_depuis_v9(&p);        // les réglages d'après les 40 premiers : neutres
    return p;
}

static sample_t zone_unique(const int16_t *ech, uint32_t tete, uint32_t boucle, int canaux)
{
    sample_t s;
    memset(&s, 0, sizeof(s));
    s.frequence = SAMPLE_FREQ_PLEINE;
    s.canaux = (uint8_t)canaux;
    s.nb_zones = 1;
    s.zones[0] = (sample_zone_t){ ech, tete, boucle, 60, 0, 127 };
    return s;
}

static void preparer(const patch_t *p)
{
    synthe_init();
    synthe_processeur(PROC_MAX);
    synthe_echo(FREQ_ECH / 4, 0, 0);
    synthe_volume(127);
    for (int t = 0; t < NB_PISTES; t++)
        synthe_patch(t, p);
}

static void jouer(int blocs, float *g, float *d)
{
    int16_t s[2 * BLOC];
    for (int b = 0; b < blocs; b++)
    {
        synthe_bloc(s);
        for (int i = 0; i < BLOC; i++)
        {
            if (g)
                *g++ = s[2 * i];
            if (d)
                *d++ = s[2 * i + 1];
        }
    }
}

static double saut_max(const float *x, int n)
{
    double pire = 0;
    for (int i = 1; i < n; i++)
        pire = fabs((double)x[i] - x[i - 1]) > pire ? fabs((double)x[i] - x[i - 1]) : pire;
    return pire;
}

static void essai_synthe(void)
{
    titre("dans le synthé : une piste par grains contre la même d'un trait");
    int16_t *ech = faire(phrase, 2 * SECONDE, 1);
    sample_t s = zone_unique(ech, 2 * SECONDE, 0, 1);
    uint8_t b[GRAIN_OCTETS];
    grain_defaut(b);
    // Avec tout ce qui suit la source : le même son, à moins de 1 dB.
    for (int cas = 0; cas < 3; cas++)
    {
        patch_t p = patch_neutre();
        if (cas == 1)
        {
            p.p[P_COUPURE] = 70;
            p.p[P_RESO] = 60;
            p.p[P_LFO_FILTRE] = 40;
            p.p[P_LFO_VITESSE] = 80;
            p.p[P_AD] = 90;
            p.p[P_AS] = 60;
            p.p[P_SUB] = 30;
        }
        if (cas == 2)
        {
            p.p[P_ECHO] = 80;
            p.p[P_TREMOLO] = 50;
            p.p[P_SATURATION] = 30;
            p.p[P_PAN] = 40;
        }
        static float g1[SECONDE], d1[SECONDE];
        for (int m = 0; m < 2; m++)
        {
            preparer(&p);
            if (cas == 2)
                synthe_echo(FREQ_ECH / 4, 60, 80);
            synthe_sample(0, &s);
            if (m)
                synthe_grain(0, b);
            synthe_note_on(0, 60, 110);
            jouer(SECONDE / BLOC, m ? ga : g1, m ? da : d1);
        }
        double pire = 0;
        for (int t = 0; t + 640 <= SECONDE; t += 640)
        {
            double e = fabs(db(efficace(ga + t, 640), efficace(g1 + t, 640))), f = fabs(db(efficace(da + t, 640), efficace(d1 + t, 640)));
            pire = e > pire ? e : pire;
            pire = f > pire ? f : pire;
        }
        VOIR("  cas %d : %.2f dB au pire\n", cas, pire);
        VERIFIER(pire < 1, "cas %d : par grains, %.2f dB d'écart avec le trait", cas, pire);
    }

    titre("dans le synthé : un nuage par note, ou un seul ; leur fin ; le garde-fou des grains");
    patch_t p = patch_neutre();
    int grains;
    preparer(&p);
    synthe_sample(0, &s);
    synthe_grain(0, b);
    synthe_note_on(0, 60, 100);
    jouer(200, NULL, NULL);
    synthe_grain_tete(0, &grains);
    int un = grains;
    synthe_note_on(0, 64, 100);
    synthe_note_on(0, 67, 100);
    jouer(200, NULL, NULL);
    synthe_grain_tete(0, &grains);
    VERIFIER(un >= 2 && un <= 3 && grains >= 3 * un - 2 && grains <= 3 * un + 3, "un nuage par note : %d grains, puis %d à trois notes", un, grains);
    b[G_NUAGE] = 1;
    synthe_grain(0, b);
    jouer(200, ga, NULL);
    synthe_grain_tete(0, &grains);
    VERIFIER(grains >= un - 1 && grains <= un + 1, "un seul nuage pour trois notes : %d grains", grains);
    int seules = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        seules += S.voix[i].etat != VOIX_LIBRE;
    VERIFIER(seules == 3, "un seul nuage : %d voix pour trois notes", seules);
    {
        // Trois notes d'un même nuage : pas plus faibles qu'une seule.
        double niveaux[2];
        onde_freq = 440;
        int16_t *tenu = faire(sinus, SECONDE, 1);
        sample_t u = zone_unique(tenu, SECONDE, 0, 1);
        uint8_t c[GRAIN_OCTETS];
        grain_defaut(c);
        c[G_NUAGE] = c[G_GEL] = c[G_EPAIS] = 1;
        c[G_PLACE] = 40;
        for (int m = 0; m < 2; m++)
        {
            synthe_silence();
            synthe_sample(0, &u);
            synthe_grain(0, c);
            synthe_note_on(0, 60, 100);
            if (m)
            {
                synthe_note_on(0, 64, 100);
                synthe_note_on(0, 67, 100);
            }
            jouer(SECONDE / BLOC, ga, NULL);
            niveaux[m] = efficace(ga + 3000, SECONDE - 6000);
        }
        double plus = db(niveaux[1], niveaux[0]);
        VOIR("  un accord de trois notes dans un nuage : %+.1f dB contre une seule\n", plus);
        VERIFIER(plus > 2 && plus < 7, "un accord dans un seul nuage : %+.1f dB contre une note", plus);
        synthe_silence();
        synthe_sample(0, &s);
        synthe_grain(0, b);
        synthe_sample(0, &s);
        for (int n = 60; n < 68; n += 3 + (n > 60))
            synthe_note_on(0, n, 100);
        jouer(100, NULL, NULL);
        free(tenu);
    }
    // Une note de plus s'entend tout de suite, au milieu du nuage des autres.
    synthe_note_on(0, 84, 100);
    jouer(3, NULL, NULL);
    bool entre = false;
    for (int i = 0; i < VOIX_MAX; i++)
        entre |= S.voix[i].etat != VOIX_LIBRE && S.voix[i].note == 84 && S.nuages[i].nb > 0;
    VERIFIER(entre, "une note qui rejoint le nuage attend son tour");
    synthe_relacher_tout();
    jouer(300, NULL, NULL);
    VERIFIER(synthe_voix_actives() == 0 && synthe_grain_tete(0, &grains) == -1 && grains == 0, "relâchées, il reste %d voix et %d grains",
             synthe_voix_actives(), grains);
    // Seize notes de deux cents grains : le plafond, et pas de trou pour autant.
    b[G_NUAGE] = 0;
    b[G_EPAIS] = 3;
    b[G_TAILLE] = 127;
    b[G_DENSITE] = 127;
    synthe_grain(0, b);
    for (int n = 40; n < 56; n++)
        synthe_note_on(0, n, 100);
    jouer(40, NULL, NULL);
    synthe_grain_tete(0, &grains);
    VERIFIER(grains > GRAINS_SYNTHE - 32 && grains <= GRAINS_SYNTHE + 32, "seize nuages épais : %d grains, pas %d", grains, GRAINS_SYNTHE);
    synthe_silence();

    titre("dans le synthé : la hauteur, le vibrato et la glisse mènent les grains");
    onde_freq = 440;
    int16_t *la = faire(sinus, 2 * SECONDE, 1);
    sample_t t = zone_unique(la, 2 * SECONDE, 0, 1);
    static const int NOTES[] = { 48, 55, 60, 67, 72, 84 };
    grain_defaut(b);
    b[G_GEL] = 1;
    b[G_PLACE] = 40;
    for (int k = 0; k < 6; k++)
    {
        preparer(&p);
        synthe_sample(0, &t);
        synthe_grain(0, b);
        synthe_note_on(0, NOTES[k], 127);
        jouer(SECONDE / BLOC, ga, NULL);
        double a, f = 440 * pow(2, (NOTES[k] - 60) / 12.0), r = ajuster(ga + 2000, SECONDE / 2, f, &a);
        VERIFIER(db(r, a) < -25, "la note %d gelée : le reste à %.1f dB d'un sinus à %.0f Hz", NOTES[k], db(r, a), f);
    }

    titre("dans le synthé : le LFO, l'enveloppe et la vélocité poussent la place");
    rampe_l = 2 * SECONDE;
    for (int cas = 0; cas < 4; cas++)
    {
        patch_t q = patch_neutre();
        q.p[P_LFO_FORME] = LFO_CARRE;
        q.p[P_LFO_VITESSE] = 60;
        q.p[P_FA] = 90;
        preparer(&q);
        synthe_sample(0, &t);
        grain_defaut(b);
        b[G_VITESSE] = 100;
        b[G_PLACE] = 64;
        if (cas < 2)
            b[G_LFO_PLACE] = cas ? 127 : 96;
        else
            b[cas == 2 ? G_ENV_PLACE : G_VEL_PLACE] = cas == 2 ? 96 : 127;
        synthe_grain(0, b);
        synthe_note_on(0, 60, cas == 3 ? 127 : 64);
        int mini = 65535, maxi = 0, premiere = 0;
        for (int k = 0; k < 3000; k++)
        {
            jouer(1, NULL, NULL);
            int h = synthe_grain_tete(0, NULL);
            premiere = k ? premiere : h;
            mini = h < mini ? h : mini;
            maxi = h > maxi ? h : maxi;
        }
        const double c = 64 / 127.0 * 65535, demi = 65535 / 2.0;
        bool bon = cas == 0   ? fabs(maxi - c - demi * 32 / 63) < 200 && fabs(c - mini - demi * 32 / 63) < 200
                   : cas == 1 ? maxi >= 65500 && mini < 300
                   : cas == 2 ? fabs(premiere - c) < 700 && maxi >= 65500
                              : mini >= 65500;
        VERIFIER(bon, "poussée %d : la tête de %d à %d (d'abord %d)", cas, mini, maxi, premiere);
    }

    titre("dans le synthé : le doigt, la place d'une note, le tempo d'une boucle");
    preparer(&p);
    synthe_sample(0, &t);
    grain_defaut(b);
    synthe_grain(0, b);
    synthe_note_on(0, 60, 100);
    jouer(500, NULL, NULL);
    int avant = synthe_grain_tete(0, NULL);
    synthe_grain_geste(0, 100, 20, 1);
    jouer(300, NULL, NULL);
    int doigt = synthe_grain_tete(0, NULL);
    VERIFIER(abs(doigt - 100 * 65535 / 127) < 20 && nuage_de(&S.voix[0])->grains[0].duree < 700, "sous le doigt : la tête à %d", doigt);
    VERIFIER(!memcmp(S.pistes[0].grain, b, sizeof(b)), "le geste touche au bloc");
    synthe_grain_geste(0, -1, -1, -1);
    jouer(1, NULL, NULL);
    VERIFIER(abs(synthe_grain_tete(0, NULL) - avant) < 100, "le doigt levé, la tête à %d au lieu de %d", synthe_grain_tete(0, NULL), avant);
    b[G_VITESSE] = 100;
    b[G_PLACE] = 10;
    synthe_grain(0, b);
    for (int k = 0; k < 4; k++)
    {
        static const int PLACES[] = { 90, -1, 0, 127 };
        synthe_silence();
        synthe_grain_place(0, PLACES[k]);
        synthe_note_on(0, 60, 100);
        synthe_grain_place(0, 55);          // la suivante : pas celle-ci
        jouer(20, NULL, NULL);
        int h = synthe_grain_tete(0, NULL), attendu = (PLACES[k] < 0 ? 10 : PLACES[k]) * 65535 / 127;
        VERIFIER(abs(h - attendu) < 20, "la place %d d'une note : la tête à %d, pas %d", PLACES[k], h, attendu);
    }
    synthe_grain_place(0, -1);
    synthe_silence();
    // Une boucle de seize pas à 120, jouée à 90 : trois quarts de sa vitesse.
    const int pas_120 = (int)(FREQ / 8 + 0.5), pas_90 = (int)(FREQ / 6 + 0.5);
    b[G_VITESSE] = 150;
    b[G_PLACE] = 0;
    b[G_SUIVRE] = 1;
    synthe_grain(0, b);
    synthe_grain_tempo(pas_90);
    synthe_note_on(0, 60, 100);
    jouer(1000, NULL, NULL);
    int libre = synthe_grain_tete(0, NULL);
    synthe_silence();
    synthe_grain_boucle(0, (uint32_t)pas_120 * 16, 16);
    synthe_note_on(0, 60, 100);
    jouer(1000, NULL, NULL);
    int suivi = synthe_grain_tete(0, NULL);
    VERIFIER(fabs(suivi / (double)libre - 0.75) < 0.001, "la boucle suit le tempo : %d contre %d", suivi, libre);

    titre("dans le synthé : changer de lecture, de nuage ou de sample sans clic, l'ancien libéré");
    double sans = 0, avec = 0;
    onde_freq = FREQ * 213 / (SECONDE - 1000);      // un nombre entier de tours dans la boucle
    for (int m = 0; m < 2; m++)
    {
        int16_t *un_sample = faire(sinus, SECONDE, 1), *second = faire(sinus, 5000, 2);
        s = zone_unique(un_sample, 1000, SECONDE - 1000, 1);
        sample_t s2 = zone_unique(second, 5000, 0, 2);
        preparer(&p);
        synthe_sample(0, &s);
        grain_defaut(b);
        b[G_MELANGE] = 64;
        synthe_grain(0, b);
        VERIFIER(synthe_sample2(0, &s2), "le second sample est refusé");
        synthe_note_on(0, 60, 100);
        jouer(100, ga, da);
        for (int k = 0; k < 24; k++)
        {
            if (m)
                switch (k % 6)
                {
                    case 0:
                        synthe_grain(0, NULL);
                        break;
                    case 1:
                        synthe_grain(0, b);
                        break;
                    case 2:
                        b[G_NUAGE] ^= 1;
                        synthe_grain(0, b);
                        break;
                    case 3:
                    {
                        int16_t *neuf = faire(sinus, 7000, 1);
                        s = zone_unique(neuf, 7000, 0, 1);
                        synthe_sample(0, &s);
                        free(un_sample);
                        un_sample = neuf;
                        break;
                    }
                    case 4:
                        synthe_sample2(0, NULL);
                        free(second);
                        second = NULL;
                        break;
                    default:
                        second = faire(sinus, 5000, 2);
                        s2 = zone_unique(second, 5000, 0, 2);
                        synthe_sample2(0, &s2);
                        break;
                }
            jouer(60, ga + (100 + 60 * k) * BLOC, da + (100 + 60 * k) * BLOC);
        }
        *(m ? &avec : &sans) = saut_max(ga, (100 + 60 * 24) * BLOC);
        synthe_silence();
        synthe_sample(0, NULL);
        synthe_sample2(0, NULL);
        free(un_sample);
        free(second);
    }
    VOIR("  le plus grand pas : %.0f sans rien changer, %.0f en changeant\n", sans, avec);
    VERIFIER(avec < 2.2 * sans, "changer sous une note claque : un pas de %.0f, %.0f sans", avec, sans);

    // Un sample récrit au même endroit, plus court : plus rien de l'ancien ne se
    // lit, ni son bout (des crêtes, ici) ni ses grains en route.
    for (int q = 0; q < 2; q++)
    {
        int16_t *place = faire(sinus, 20000, 1);
        s = zone_unique(place, 20000, 0, 1);
        preparer(&p);
        synthe_sample(0, &s);
        synthe_sample2(0, &s);
        grain_defaut(b);
        b[G_GEL] = 1;
        b[G_PLACE] = 100;
        b[G_MELANGE] = q ? 127 : 0;
        synthe_grain(0, b);
        synthe_note_on(0, 60, 127);
        jouer(50, NULL, NULL);
        for (int i = 0; i < 20000; i++)
            place[i] = i < 200 ? 0 : 30000;
        s.zones[0].tete = 200;
        if (q)
            synthe_sample2(0, &s);
        else
            synthe_sample(0, &s);
        jouer(400, ga, da);
        // (après le raccord, il n'en reste que la traîne du passe-haut de sortie)
        double crete = 0;
        for (int i = 20 * BLOC; i < 400 * BLOC; i++)
            crete = fabsf(ga[i]) > crete ? fabsf(ga[i]) : crete;
        VERIFIER(crete < 400 && saut_max(ga, 400 * BLOC) < 2000, "le sample %d récrit : une crête à %.0f, un pas de %.0f", q + 1, crete,
                 saut_max(ga, 400 * BLOC));
        synthe_silence();
        synthe_sample(0, NULL);
        synthe_sample2(0, NULL);
        free(place);
    }

    titre("dans le synthé : muet, la tête avance ; des zéros, le son d'avant à l'échantillon");
    s = zone_unique(ech, 2 * SECONDE, 0, 1);
    preparer(&p);
    synthe_sample(0, &s);
    grain_defaut(b);
    synthe_grain(0, b);
    synthe_note_on(0, 60, 100);
    jouer(100, NULL, NULL);
    synthe_muet(true);
    jouer(400, NULL, NULL);
    synthe_muet(false);
    jouer(1, NULL, NULL);
    VERIFIER(abs(synthe_grain_tete(0, NULL) - (int)(500.0 * BLOC / (2 * SECONDE) * 65535)) < 3 && synthe_grain_tete(0, &grains) >= 0 && grains >= 2,
             "après 400 blocs muets, la tête à %d, %d grains", synthe_grain_tete(0, NULL), grains);
    static float g1[SECONDE], d1[SECONDE];
    static const uint8_t ZEROS[GRAIN_OCTETS];
    for (int m = 0; m < 2; m++)
    {
        preparer(&p);
        synthe_sample(0, &s);
        if (m)
        {
            synthe_grain(0, ZEROS);
            synthe_grain_geste(0, 50, 50, 1);
            synthe_grain_place(0, 30);
            synthe_grain_tempo(3000);
            synthe_grain_pas(3, 7);
        }
        synthe_note_on(0, 67, 100);
        jouer(SECONDE / BLOC, m ? ga : g1, m ? da : d1);
    }
    VERIFIER(!memcmp(ga, g1, sizeof(g1)) && !memcmp(da, d1, sizeof(d1)), "des zéros changent le son d'un sample lu d'un trait");

    // Le hasard reposé : les mêmes notes, les mêmes échantillons ; une autre graine, un autre son.
    grain_prereglage(NUAGE_ESSAIM, b);
    synthe_grain(0, b);
    for (int m = 0; m < 3; m++)
    {
        synthe_silence();
        for (int i = 0; i < VOIX_MAX; i++)
            S.voix[i].bruit = 1;
        synthe_grain_graine(m == 2 ? 8 : 7);
        synthe_note_on(0, 60, 100);
        jouer(SECONDE / BLOC, m == 1 ? g1 : ga, m == 1 ? d1 : da);
        if (m)
            VERIFIER(!memcmp(ga, g1, sizeof(g1)) == (m == 1), m == 1 ? "la même graine, un autre son" : "une autre graine, le même son");
    }
    // Sous des notes qui sonnent aussi, dans un nuage par note ou un seul.
    for (int m = 0; m < 2; m++)
    {
        uint32_t vu[2];
        b[G_NUAGE] = (uint8_t)m;
        synthe_grain(0, b);
        for (int k = 0; k < 2; k++)
        {
            jouer(10 + k, NULL, NULL);
            synthe_grain_graine(3);
            vu[k] = m ? S.pistes[0].tete.hasard : nuage_de(&S.voix[0])->tete.hasard;
        }
        VERIFIER(S.voix[0].etat != VOIX_LIBRE && vu[0] == vu[1], "la graine reposée sous une note, nuage %d : un autre hasard", m);
    }
    free(ech);
    free(la);
}

// Tout le synthé au hasard, sous les gardes.
// La table d'ondes au processeur maximum : ce que la DS en joue, et ses places, sont
// dans sample.c ; ici, la lecture fine et le passage d'une lecture à l'autre.
static void essai_table(void)
{
    titre("dans le synthé : une table d'ondes, lue finement, ne se replie pas");
    // Quatre cycles d'une scie, de plus en plus d'harmoniques (31 à 127).
    enum { CYCLE = 256, NB = 4 };
    int16_t *ech = malloc(CYCLE * NB * sizeof(int16_t));
    for (int k = 0; k < NB; k++)
        for (int i = 0; i < CYCLE; i++)
        {
            double x = 0;
            for (int h = 1; h < 32 * (k + 1); h++)
                x += sin(2 * M_PI * h * i / CYCLE) / h;
            ech[k * CYCLE + i] = (int16_t)lround(9000 * x);
        }
    sample_t s = zone_unique(ech, CYCLE * NB, 0, 1);
    s.cycle = CYCLE;
    s.nb_cycles = NB;
    patch_t p = patch_neutre();
    p.p[P_VOLUME] = 60;
    uint8_t b[GRAIN_OCTETS];
    grain_defaut(b);
    b[G_LECTURE] = LECTURE_TABLE;
    b[G_PLACE] = 127;
    double replis[2];
    for (int fin = 0; fin < 2; fin++)
    {
        preparer(&p);
        synthe_processeur(fin ? PROC_MAX : PROC_NORMAL);
        synthe_sample(0, &s);
        synthe_grain(0, b);
        synthe_note_on(0, 60 + 31, 100);        // presque six trames par trame
        jouer(200, NULL, NULL);
        jouer(SPECTRE / BLOC, ga, da);
        const double f = S.voix[0].pas / 65536.0 * FREQ / CYCLE;
        spectre(ga);
        double justes = 0, tout = bande(20, 16300);
        for (int h = 1; h * f < 16300; h++)
            justes += bande(h * f - 4, h * f + 4);
        replis[fin] = 10 * log10((tout - justes) / tout);
        double un = bande(f - 4, f + 4), trois = bande(3 * f - 4, 3 * f + 4);
        VERIFIER(fabs(10 * log10(trois / un) + 20 * log10(3)) < 0.7, "le troisième harmonique à %.1f dB", 10 * log10(trois / un));
    }
    printf("  le repliement à 31 demi-tons : %.1f dB, contre %.1f par la droite de la DS\n", replis[1], replis[0]);
    VERIFIER(replis[1] < -55 && replis[0] > replis[1] + 20, "le repliement à %.1f dB (%.1f sur la DS)", replis[1], replis[0]);

    titre("dans le synthé : d'un trait, par grains, en table, dans tous les ordres, sans clic");
    onde_freq = FREQ / CYCLE;
    int16_t *doux = faire(sinus, CYCLE * 200, 1);
    s = zone_unique(doux, CYCLE * 100, CYCLE * 100, 1);
    s.cycle = CYCLE;
    s.nb_cycles = 64;
    double pas[2];
    p = patch_neutre();
    for (int m = 0; m < 2; m++)
    {
        static const uint8_t ORDRE[] = { 2, 1, 0, 2, 0, 1, 2, 2 };
        preparer(&p);
        synthe_sample(0, &s);
        synthe_note_on(0, 72, 100);
        jouer(100, NULL, NULL);
        int faux = 0;
        for (int k = 0; k < 24; k++)
        {
            b[G_LECTURE] = m ? ORDRE[k % 8] : LECTURE_TRAIT;
            b[G_PLACE] = (uint8_t)au_hasard(128);
            synthe_grain(0, b);
            jouer(30, ga + k * 30 * BLOC, da + k * 30 * BLOC);
            const voix_t *v = &S.voix[0];
            int grains, tete = synthe_grain_tete(0, &grains);
            faux += en_nuage(v) != (b[G_LECTURE] == LECTURE_GRAINS) || (grains > 0) != en_nuage(v)
                    || (tete >= 0) != (b[G_LECTURE] != LECTURE_TRAIT)
                    || (!en_nuage(v) && (v->sens == SENS_TABLE) != (b[G_LECTURE] == LECTURE_TABLE));
        }
        VERIFIER(!faux, "%d fois une autre lecture que celle du bloc", faux);
        pas[m] = saut_max(ga, 24 * 30 * BLOC);
    }
    VOIR("  le plus grand pas : %.0f d'un trait, %.0f en changeant\n", pas[0], pas[1]);
    VERIFIER(pas[1] < 2.2 * pas[0], "changer de lecture claque : un pas de %.0f, %.0f sans", pas[1], pas[0]);
    // Un nuage ne connaît pas l'envers de la piste : c'est G_ENVERS qui le dit.
    static float g1[SECONDE];
    grain_defaut(b);
    for (int m = 0; m < 2; m++)
    {
        preparer(&p);
        synthe_sample(0, &s);
        synthe_grain(0, b);
        synthe_envers(0, m);
        synthe_note_on(0, 64, 100);
        jouer(200, m ? ga : g1, NULL);
    }
    VERIFIER(!memcmp(ga, g1, 200 * BLOC * sizeof(float)), "l'envers d'une piste change son nuage");
    synthe_silence();
    synthe_sample(0, NULL);
    free(ech);
    free(doux);
}

static void essai_synthe_hasard(int graines)
{
    titre("dans le synthé, au hasard : notes, gestes, samples libérés, nuages changés");
    long grains = 0;
    for (int g = 0; g < graines; g++)
    {
        patch_t p = patch_neutre();
        for (int i = 0; i < 12; i++)
        {
            int id = (int)au_hasard(NB_PARAMS);
            p.p[id] = (uint8_t)au_hasard(PARAMS[id].max + 1u);
        }
        preparer(&p);
        synthe_solo(au_hasard(4) == 0);
        synthe_processeur(1 + (int)au_hasard(3));
        int16_t *ech[NB_PISTES][2] = { { NULL } };
        for (int k = 0; k < 60; k++)
        {
            const int t = (int)au_hasard(NB_PISTES);
            switch (au_hasard(12))
            {
                case 0:
                case 1:
                {
                    int q = (int)au_hasard(2), canaux = 1 + (int)au_hasard(2);
                    uint32_t n = 1 + au_hasard(6000), boucle = au_hasard(n + 1);
                    int16_t *e = faire(phrase, n, canaux);
                    sample_t s = zone_unique(e, n - boucle, boucle, canaux);
                    s.zones[0].racine = (uint8_t)au_hasard(128);
                    if (n >= SAMPLE_CYCLE_MIN && au_hasard(2))
                    {
                        s.cycle = (uint16_t)(SAMPLE_CYCLE_MIN + au_hasard((n < SAMPLE_CYCLE_MAX ? n : SAMPLE_CYCLE_MAX) - SAMPLE_CYCLE_MIN + 1));
                        s.nb_cycles = (uint16_t)(n / s.cycle < SAMPLE_CYCLES_MAX ? n / s.cycle : SAMPLE_CYCLES_MAX);
                    }
                    if (au_hasard(5) == 0)
                    {
                        free(e);
                        e = NULL;
                    }
                    if (q)
                        synthe_sample2(t, e ? &s : NULL);
                    else
                        synthe_sample(t, e ? &s : NULL);
                    free(ech[t][q]);
                    ech[t][q] = e;
                    break;
                }
                case 2:
                case 3:
                {
                    uint8_t b[GRAIN_OCTETS];
                    grain_prereglage((int)au_hasard(NB_NUAGES), memset(b, 0, sizeof(b)));
                    for (int i = 0; i < 8; i++)
                        b[au_hasard(GRAIN_OCTETS)] = (uint8_t)au_hasard(256);
                    if (!au_hasard(3))
                        b[G_LECTURE] = LECTURE_TABLE;
                    synthe_grain(t, au_hasard(8) ? b : NULL);
                    synthe_envers(t, (int)au_hasard(3));
                    break;
                }
                case 4:
                    synthe_grain_geste(t, (int)au_hasard(130) - 1, (int)au_hasard(130) - 1, (int)au_hasard(3) - 1);
                    break;
                case 5:
                    synthe_grain_place(t, (int)au_hasard(129) - 1);
                    synthe_grain_tempo((int)au_hasard(8000));
                    synthe_grain_pas((int)au_hasard(16), (int)au_hasard(32));
                    synthe_grain_boucle(t, au_hasard(100000), (int)au_hasard(33));
                    break;
                case 6:
                    synthe_param(t, (int)au_hasard(NB_PARAMS), (int)au_hasard(128));
                    break;
                case 7:
                    if (au_hasard(3))
                        synthe_note_off(t, 36 + (int)au_hasard(48));
                    else if (au_hasard(2))
                        synthe_relacher_tout();
                    else
                        synthe_solo(au_hasard(2));
                    break;
                case 8:
                    synthe_muet(au_hasard(3) == 0);
                    synthe_limiter_voix(1 + (int)au_hasard(32));
                    break;
                default:
                    synthe_note_on(t, 36 + (int)au_hasard(48), 1 + (int)au_hasard(127));
                    break;
            }
            jouer(1 + (int)au_hasard(4), ga, da);
            for (int q = 0; q < NB_PISTES; q++)
            {
                int n;
                synthe_grain_tete(q, &n);
                grains += n;
            }
        }
        for (int t = 0; t < NB_PISTES; t++)
        {
            synthe_sample(t, NULL);
            synthe_sample2(t, NULL);
            free(ech[t][0]);
            free(ech[t][1]);
        }
        jouer(4, ga, da);
        essais++;
    }
    printf("  %d graines, %ld grains\n", graines, grains);
}

// Ce que coûtent les grains : les nanosecondes d'un grain par trame, et la part
// du temps réel. À lire sur un programme sans les gardes (grain_cout).
static double secondes(void)
{
    struct timespec t;
    clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t);
    return (double)t.tv_sec + t.tv_nsec * 1e-9;
}

static void mesurer_cout(void)
{
    int16_t *ech = faire(phrase, 4 * SECONDE, 2);
    static const struct { const char *nom; int canaux; double pas; int hasard; } CAS[] = {
        { "mono, à la racine", 1, 1, 0 },
        { "mono, dispersés", 1, 1, 60 },
        { "mono, une quinte plus haut", 1, 1.4983, 60 },
        { "mono, deux octaves plus haut", 1, 4, 60 },
        { "stéréo, dispersés", 2, 1, 60 },
    };
    printf("Ce que coûtent les grains (un nuage, en %% d'un cœur de cette machine) :\n");
    printf("  %-32s %8s %8s %8s %8s   ns par grain et par trame\n", "", "16", "48", "100", "200");
    for (int c = 0; c < 5; c++)
    {
        printf("  %-32s", CAS[c].nom);
        double ns = 0;
        for (int epais = 0; epais < 4; epais++)
        {
            grain_entree_t e = entree_de(ech, 4 * SECONDE, 0, CAS[c].canaux, SAMPLE_FREQ_PLEINE);
            e.pas[0] = CAS[c].pas;
            uint8_t b[GRAIN_OCTETS];
            un_nuage(b, 127, 127);
            b[G_VITESSE] = 110;
            b[G_EPAIS] = (uint8_t)epais;
            b[G_D_PLACE] = b[G_D_HAUTEUR] = b[G_D_PAN] = (uint8_t)CAS[c].hasard;
            double mieux = 1e9;
            for (int f = 0; f < 3; f++)
            {
                grain_partir(&nuage, 1);
                tirer_blocs(b, &e, 10, ga, da);
                double t = secondes();
                tirer_blocs(b, &e, SECONDE / BLOC, ga, da);
                t = secondes() - t;
                mieux = t < mieux ? t : mieux;
            }
            printf(" %7.2f%%", mieux * 100);
            ns = mieux * 1e9 / SECONDE / grain_a_la_fois(epais);
        }
        printf("   %.1f\n", ns);
    }
    // Les plus courts, les plus serrés : ce sont les naissances qui comptent.
    for (int hasard = 0; hasard <= 60; hasard += 60)
    {
        grain_entree_t e = entree_de(ech, 4 * SECONDE, 0, 1, SAMPLE_FREQ_PLEINE);
        uint8_t b[GRAIN_OCTETS];
        un_nuage(b, 0, 127);
        b[G_EPAIS] = 3;
        b[G_VITESSE] = 110;
        b[G_D_PLACE] = (uint8_t)hasard;
        grain_partir(&nuage, 1);
        double t = secondes();
        tirer_blocs(b, &e, SECONDE / BLOC, ga, da);
        printf("  1 200 naissances de 5 ms par seconde, %s : %.2f %%\n", hasard ? "dispersées" : "calées l'une sur l'autre",
               (secondes() - t) * 100);
    }
    // Le synthé entier.
    sample_t s = zone_unique(ech, 2 * SECONDE, 0, 1);
    patch_t p = patch_neutre();
    s.cycle = 256;
    s.nb_cycles = 64;
    for (int m = 0; m < 5; m++)
    {
        static const char *const NOMS[] = { "huit notes d'un trait", "huit notes, le nuage de départ", "huit notes, Nappe",
                                            "huit notes épaisses, au plafond des grains",
                                            "huit notes en table d'ondes" };
        preparer(&p);
        synthe_sample(0, &s);
        uint8_t b[GRAIN_OCTETS] = { 0 };
        if (m == 2)
            grain_prereglage(NUAGE_NAPPE, b);
        else if (m)
            grain_defaut(b);
        if (m == 3)
        {
            b[G_EPAIS] = 3;
            b[G_TAILLE] = b[G_DENSITE] = 127;
            b[G_D_PLACE] = b[G_D_HAUTEUR] = 60;
        }
        if (m == 4)
            b[G_LECTURE] = LECTURE_TABLE;
        synthe_grain(0, b);
        for (int n = 0; n < 8; n++)
            synthe_note_on(0, 50 + 3 * n, 100);
        jouer(100, NULL, NULL);
        double t = secondes();
        jouer(SECONDE / BLOC, NULL, NULL);
        printf("  %-42s %.2f %%\n", NOMS[m], (secondes() - t) * 100);
    }
    // L'écho seul, tel quel puis en nuage : une frappe toutes les secondes, qui y tourne.
    sample_t coup = zone_unique(ech, 8000, 0, 1);
    for (int m = 0; m < 4; m++)
    {
        static const uint8_t REGLAGES[4][4] = { { 0 }, { INTERVALLE_AIGU, 64, 83, 0 }, { INTERVALLE_DEUX, 100, 0, 0 }, { 0, 0, 5, 1 } };
        static const char *const NOMS[] = { "l'écho d'avant", "l'écho en grains de 100 ms", "les deux octaves", "gelé, grains de 6 ms" };
        preparer(&p);
        synthe_echo(FREQ_ECH / 2, 100, 100);
        synthe_fut_sample(0, &coup);
        synthe_batterie(0, 0, (const uint8_t[NB_SONS_FUT]){ 60, 40, 60, 100 });
        synthe_batterie_echo(0, 127);
        synthe_echo_grain(REGLAGES[m]);
        double t = 0;
        for (int k = 0; k < 4; k++)
        {
            synthe_frappe(0, 100, 0);
            double t0 = secondes();
            jouer(SECONDE / BLOC, NULL, NULL);
            t += secondes() - t0;
        }
        printf("  %-42s %.2f %%\n", NOMS[m], t * 25);
    }
    // Une note qui commence : tout son nuage d'un coup.
    preparer(&p);
    synthe_sample(0, &s);
    uint8_t b[GRAIN_OCTETS];
    grain_defaut(b);
    b[G_EPAIS] = 3;
    b[G_TAILLE] = b[G_DENSITE] = 127;
    b[G_VITESSE] = 110;
    synthe_grain(0, b);
    synthe_note_on(0, 60, 100);
    double t = secondes();
    jouer(1, NULL, NULL);
    printf("  le premier bloc d'un nuage de 200 grains calés : %.2f ms (un bloc dure 0,98 ms)\n", (secondes() - t) * 1000);
    free(ech);
}

// Lire un anneau au présent. Un grain qui dépasse la dernière trame écrite lit un
// miroir ; si ce miroir suit le présent, il saute à chaque bloc. Le plus grand pas
// d'un sinus le dit : le sien, quand rien ne claque.
static double pas_du_sinus(double f)
{
    return onde_niveau * 2 * M_PI * f / FREQ;
}

static void essai_present(void)
{
    titre("un anneau lu au ras du présent, ou dégelé : aucune marche d'un bloc à l'autre");
    // Une seconde, plus de deux fois le plus long des grains ; un multiple de 127 :
    // chaque place est à un nombre entier de trames du présent.
    enum { ANNEAU = 127 * 260, BLOCS = SECONDE / BLOC };
    int16_t *memoire = malloc(ANNEAU * 2 * sizeof(int16_t));
    grain_anneau_t a;
    uint8_t b[GRAIN_OCTETS];
    onde_niveau = 8000;
    onde_freq = 200;
    int16_t *ech = faire(sinus, 2 * SECONDE, 2);
    double pire = 0;
    // Tels quels, une octave plus haut (ils rattrapent le présent), à rebours ;
    // séparés ou serrés.
    for (int taille = 20; taille <= 127; taille += 9)
        for (int m = 0; m < 6; m++)
        {
            un_nuage(b, taille, m < 3 ? 93 : 127);
            b[G_PLACE] = 127;
            if (m % 3 == 1)
            {
                b[G_INTERVALLE] = INTERVALLE_AIGU;
                b[G_INT_PART] = 100;
            }
            if (m % 3 == 2)
                b[G_ENVERS] = 100;
            grain_anneau_vider(&a, memoire, ANNEAU, 2);
            grain_partir(&nuage, 1);
            for (int k = 0; k < 2 * BLOCS; k++)
                grain_effet(&nuage, &a, b, ech + k * BLOC * 2, ga + k * BLOC, da + k * BLOC);
            double p = saut_max(ga + SECONDE, SECONDE) / pas_du_sinus(onde_freq * (m % 3 == 1 ? 2 : 1));
            pire = p > pire ? p : pire;
            VERIFIER(p < 1.5, "au présent, taille %d, cas %d : un pas de %.1f fois celui du sinus", taille, m, p);
        }
    // Un tour en cinq blocs : geler cinq blocs, dix, vingt… ne coupe pas le son en deux.
    free(ech);
    onde_freq = FREQ / (5 * BLOC);
    ech = faire(sinus, 2 * SECONDE, 2);
    double pire_gel = 0;
    for (int taille = 40; taille <= 124; taille += 14)
        for (int gel = 5; gel <= 320; gel *= 2)
        {
            un_nuage(b, taille, 110);
            b[G_PLACE] = 127;
            grain_anneau_vider(&a, memoire, ANNEAU, 2);
            grain_partir(&nuage, 1);
            for (int k = 0; k < 2 * BLOCS; k++)
            {
                b[G_GEL] = k >= 1100 && k < 1100 + gel;
                grain_effet(&nuage, &a, b, ech + k * BLOC * 2, ga + k * BLOC, da + k * BLOC);
            }
            double p = saut_max(ga + 1090 * BLOC, (2 * BLOCS - 1090) * BLOC) / pas_du_sinus(onde_freq);
            pire_gel = p > pire_gel ? p : pire_gel;
            VERIFIER(p < 1.5, "gelé %d blocs puis dégelé, taille %d : un pas de %.1f fois celui du sinus", gel, taille, p);
        }
    free(ech);

    // Le retard est le même pour tous les grains, à la trame : le son ressort tel
    // quel, au présent comme plus loin dans le passé.
    ech = faire(phrase, 2 * SECONDE, 2);
    double reste_pire = -200;
    for (int place = 127; place >= 99; place -= 7)
    {
        grain_defaut(b);
        b[G_PLACE] = (uint8_t)place;
        grain_anneau_vider(&a, memoire, ANNEAU, 2);
        grain_partir(&nuage, 1);
        for (int k = 0; k < 2 * BLOCS; k++)
            grain_effet(&nuage, &a, b, ech + k * BLOC * 2, ga + k * BLOC, da + k * BLOC);
        const int vers = ANNEAU * (127 - place) / 127;
        double mieux = 1e30, tout = 0;
        int retard = 0;
        for (int r = vers > 60 ? vers - 60 : 0; r < vers + 60; r++)
        {
            double reste = 0;
            for (int i = SECONDE + 16000; i < SECONDE + 24000; i++)
                reste += (ga[i] - ech[(i - r) * 2]) * (double)(ga[i] - ech[(i - r) * 2]);
            if (reste < mieux)
            {
                mieux = reste;
                retard = r;
            }
        }
        for (int i = SECONDE + 16000; i < SECONDE + 24000; i++)
            tout += (double)ech[(i - retard) * 2] * ech[(i - retard) * 2];
        const double r = 10 * log10(mieux / tout);
        reste_pire = r > reste_pire ? r : reste_pire;
        VOIR("  à la place %d : %d trames de retard, le reste à %.1f dB\n", place, retard, r);
        VERIFIER(r < -45, "à la place %d, le son n'est pas rendu tel quel : %d trames de retard, reste %.1f dB", place, retard, r);
    }
    printf("  le plus grand pas : %.2f fois celui du sinus au présent, %.2f dégelé ; tel quel, le reste à %.1f dB\n", pire, pire_gel,
           reste_pire);
    onde_niveau = 10000;
    free(ech);
    free(memoire);
}

// L'écho granulaire (synthe_echo_grain) : une note brève, envoyée à l'écho par un
// fût (une cloche de 200 ms à cette fréquence), et ce que rend la première
// répétition, à l'autre bout d'un écho d'une demi-seconde.
#define ECHO_ICI 16000
#define COUP_ICI 6400

static int16_t *echo_coup(double f, uint32_t trames)
{
    int16_t *e = malloc(trames * sizeof(int16_t));
    for (uint32_t i = 0; i < trames; i++)
        e[i] = (int16_t)lround(12000 * sin(2 * M_PI * f * i / FREQ) * 0.5 * (1 - cos(2 * M_PI * i / trames)));
    return e;
}

static void echo_preparer(const sample_t *s, int retour)
{
    patch_t p = patch_neutre();
    preparer(&p);
    synthe_echo(ECHO_ICI, retour, 127);
    synthe_fut_sample(0, s);
    synthe_batterie(0, 0, (const uint8_t[NB_SONS_FUT]){ 60, 40, 60, 100 });
    synthe_batterie_echo(0, 127);
    jouer(4, NULL, NULL);           // le volume et l'écho, qui glissaient
}

static void essai_echo(void)
{
    titre("l'écho granulaire : des zéros, une octave, le retour, le gel");
    int16_t *ech = echo_coup(440, COUP_ICI);
    sample_t s = zone_unique(ech, COUP_ICI, 0, 1);
    static float g2[SECONDE * 8], d2[SECONDE * 8];
    const int blocs = 4 * SECONDE / BLOC;

    // Rien de demandé : l'écho d'avant, à l'échantillon.
    static const uint8_t RIENS[3][4] = { { 0, 0, 0, 0 }, { 0, 127, 0, 0 }, { 0, 40, 0, 0 } };
    echo_preparer(&s, 90);
    synthe_frappe(0, 110, 0);
    jouer(blocs, g2, d2);
    for (int c = 0; c < 4; c++)
    {
        echo_preparer(&s, 90);
        synthe_echo_grain(c < 3 ? RIENS[c] : NULL);
        synthe_frappe(0, 110, 0);
        jouer(blocs, ga, da);
        VERIFIER(!memcmp(ga, g2, (size_t)blocs * BLOC * sizeof(float)) && !memcmp(da, d2, (size_t)blocs * BLOC * sizeof(float)),
                 "des zéros (%d) : ce n'est plus l'écho d'avant", c);
    }
    // Allumé puis éteint : une fois l'écho au silence, le même encore.
    {
        static const uint8_t OCTAVE[4] = { INTERVALLE_AIGU, 127, 0, 0 };
        echo_preparer(&s, 20);
        synthe_frappe(0, 110, 0);
        jouer(3 * SECONDE / BLOC, g2, d2);
        echo_preparer(&s, 20);
        synthe_echo_grain(OCTAVE);
        synthe_frappe(0, 110, 0);
        jouer(SECONDE / BLOC, NULL, NULL);
        synthe_echo_grain(NULL);
        for (int k = 0; k < 20000 && !synthe_au_repos(); k++)
            jouer(1, NULL, NULL);
        VERIFIER(synthe_au_repos() && !S.eg.mele, "éteint, l'écho ne finit pas");
        jouer(4, NULL, NULL);
        synthe_frappe(0, 110, 0);
        jouer(3 * SECONDE / BLOC, ga, da);
        // (Le tampon garde ce qui passe pour du silence, ±2 sur 32 768 : l'écho d'avant aussi.)
        double pire = 0;
        for (int i = 0; i < 3 * SECONDE; i++)
            pire = fabs(ga[i] - g2[i]) > pire ? fabs(ga[i] - g2[i]) : pire;
        VOIR("  éteint : %.1f au plus d'écart avec l'écho d'avant\n", pire);
        VERIFIER(pire <= 6, "éteint, l'écho garde quelque chose du nuage : %.1f", pire);
    }

    // La première répétition, à gauche : sa hauteur, sa place, son niveau.
    static const struct { uint8_t r[4]; double f; } CAS[] = {
        { { INTERVALLE_AUCUN, 0, 83, 0 }, 440 },   { { INTERVALLE_AIGU, 127, 0, 0 }, 880 },
        { { INTERVALLE_GRAVE, 127, 70, 0 }, 220 }, { { INTERVALLE_QUINTE, 127, 90, 0 }, 659.26 },
        { { INTERVALLE_QUARTE, 127, 60, 0 }, 587.33 },
    };
    echo_preparer(&s, 0);
    synthe_frappe(0, 110, 0);
    jouer(blocs, g2, d2);
    const double sec = efficace(g2 + ECHO_ICI - 2000, COUP_ICI + 4000);
    for (int c = 0; c < 5; c++)
    {
        echo_preparer(&s, 0);
        synthe_echo_grain(CAS[c].r);
        synthe_frappe(0, 110, 0);
        jouer(blocs, ga, da);
        memset(ga, 0, COUP_ICI * sizeof(float));        // le coup lui-même
        spectre(ga);
        // Des grains brefs, à des places tirées au hasard : la raie s'élargit de ce que dure
        // un grain (une cloche de T secondes : ±2 / T).
        const double large = fmax(0.03 * CAS[c].f, 20000.0 / grain_taille_dms(CAS[c].r[2] ? CAS[c].r[2] : 83));
        double la = bande(CAS[c].f - large, CAS[c].f + large), tout = bande(60, 8000), origine = bande(440 * 0.97, 440 * 1.03);
        double niveau = efficace(ga + ECHO_ICI - 2000, COUP_ICI + 4000);
        VOIR("  intervalle %d : %.1f %% à %.0f Hz, %.2f %% à 440 ; %+.1f dB contre l'écho d'avant\n", CAS[c].r[0],
             100 * la / tout, CAS[c].f, 100 * origine / tout, db(niveau, sec));
        VERIFIER(la > 0.9 * tout, "intervalle %d : %.1f %% seulement à %.0f Hz", CAS[c].r[0], 100 * la / tout, CAS[c].f);
        VERIFIER(!c || origine < 0.01 * tout, "intervalle %d : il en reste %.1f %% à 440 Hz", CAS[c].r[0], 100 * origine / tout);
        VERIFIER(fabs(db(niveau, sec)) < 4, "intervalle %d : %+.1f dB contre l'écho d'avant", CAS[c].r[0], db(niveau, sec));
        // Sa place : le milieu de son énergie, à un demi-grain près.
        double e = 0, m = 0;
        for (int i = COUP_ICI; i < blocs * BLOC; i++)
        {
            e += (double)ga[i] * ga[i];
            m += (double)ga[i] * ga[i] * i;
        }
        m /= e;
        VOIR("    le milieu à %.0f trames, attendu %d\n", m, ECHO_ICI + COUP_ICI / 2);
        VERIFIER(fabs(m - (ECHO_ICI + COUP_ICI / 2)) < 1200, "intervalle %d : la répétition est à %.0f trames", CAS[c].r[0], m);
    }
    // La moitié des grains : les deux hauteurs. Et une répétition de plus, une octave de plus.
    {
        static const uint8_t MOITIE[4] = { INTERVALLE_AIGU, 64, 83, 0 }, TOUT[4] = { INTERVALLE_AIGU, 127, 83, 0 };
        echo_preparer(&s, 0);
        synthe_echo_grain(MOITIE);
        synthe_frappe(0, 110, 0);
        jouer(blocs, ga, da);
        memset(ga, 0, COUP_ICI * sizeof(float));
        spectre(ga);
        double bas = bande(420, 460), haut = bande(850, 910);
        VERIFIER(bas > 0.15 * (bas + haut) && haut > 0.15 * (bas + haut), "une part de la moitié : %.0f %% à l'octave",
                 100 * haut / (bas + haut));
        echo_preparer(&s, 127);
        synthe_echo_grain(TOUT);
        synthe_frappe(0, 110, 0);
        jouer(blocs, ga, da);
        memset(da, 0, (2 * ECHO_ICI - 4000) * sizeof(float));
        memset(da + 3 * ECHO_ICI - 4000, 0, SECONDE * sizeof(float));
        spectre(da);
        VERIFIER(bande(1700, 1820) > 0.85 * bande(60, 8000), "la deuxième répétition n'est pas à deux octaves : %.0f %%",
                 100 * bande(1700, 1820) / bande(60, 8000));
    }

    // Le retour au plus fort : il s'éteint, à tout réglage.
    for (int c = 0; c < 18; c++)
    {
        const uint8_t r[4] = { (uint8_t)(c % 6), 64, (uint8_t)(20 + 50 * (c / 6)), 0 };
        echo_preparer(&s, 127);
        synthe_echo_grain(r);
        for (int k = 0; k < 8; k++)
        {
            synthe_frappe(0, 127, 0);
            jouer(4000 / BLOC, NULL, NULL);
        }
        jouer(2 * SECONDE / BLOC, ga, da);
        double avant = efficace(ga, 2 * SECONDE) + efficace(da, 2 * SECONDE);
        jouer(4 * SECONDE / BLOC, NULL, NULL);
        jouer(2 * SECONDE / BLOC, ga, da);
        double apres = efficace(ga, 2 * SECONDE) + efficace(da, 2 * SECONDE);
        VOIR("  retour à 127, intervalle %d, taille %d : %.0f, puis %+.1f dB six secondes après\n", r[0], r[2], avant, db(apres, avant));
        VERIFIER(db(apres, avant) < -1.5, "le retour ne s'éteint pas : intervalle %d, taille %d, %+.1f dB", r[0], r[2], db(apres, avant));
    }

    // Le gel : il attend qu'il y ait de quoi tenir, tient, n'écoute plus les
    // envois, et se relâche sans claquer.
    {
        static const uint8_t GEL[4] = { 0, 0, 83, 1 }, SANS[4] = { 0, 0, 83, 0 };
        int16_t *long_ = echo_coup(440, SECONDE);
        sample_t sl = zone_unique(long_, SECONDE, 0, 1);
        echo_preparer(&sl, 60);
        synthe_echo_grain(GEL);
        jouer(100, NULL, NULL);
        VERIFIER(!S.eg.gele, "le gel tient du silence");
        synthe_frappe(0, 110, 0);
        jouer(2 * SECONDE / BLOC, NULL, NULL);
        VERIFIER(S.eg.gele, "le gel ne prend pas");
        jouer(SECONDE / BLOC, ga, da);
        double un = efficace(ga, SECONDE);
        for (int k = 0; k < 6; k++)
            jouer(SECONDE / BLOC, ga, da);
        double sept = efficace(ga, SECONDE), saut = saut_max(ga, SECONDE);
        VOIR("  gelé : %.0f, puis %+.1f dB six secondes après ; le plus grand pas %.0f\n", un, db(sept, un), saut);
        VERIFIER(un > 100 && fabs(db(sept, un)) < 3, "gelé, l'écho ne tient pas : %.0f puis %.0f", un, sept);
        VERIFIER(!synthe_au_repos(), "gelé, le synthé se dit au repos");
        const int pos = S.echo_pos;
        synthe_frappe(0, 127, 0);
        jouer(SECONDE / BLOC, NULL, NULL);
        VERIFIER(S.echo_pos == pos, "gelé, l'écho s'écrit encore");
        jouer(SECONDE / BLOC, ga, da);
        double dernier = saut_max(ga, SECONDE);
        synthe_echo_grain(SANS);
        jouer(3 * SECONDE / BLOC, ga, da);
        VOIR("  relâché : le plus grand pas %.0f, contre %.0f gelé\n", saut_max(ga, 3 * SECONDE), dernier);
        // (Relâché, l'écho reprend la suite du coup, bien plus forte que son début gelé : ce qui
        // dirait un clic, c'est une cassure trop raide pour un son de 440 Hz de cette force.)
        double cassure = 0;
        for (int i = 2; i < 3 * SECONDE; i++)
            cassure = fmax(cassure, fabs(ga[i] - 2 * ga[i - 1] + ga[i - 2]));
        const double raide = cassure / saut_max(ga, 3 * SECONDE) / (2 * M_PI * 440 / FREQ);
        VOIR("  relâché : la cassure, %.2f fois celle d'un son de 440 Hz\n", raide);
        VERIFIER(!S.eg.gele && raide < 1.6, "relâché, l'écho claque : %.2f fois la cassure d'un son de 440 Hz", raide);
        jouer(4 * SECONDE / BLOC, NULL, NULL);
        jouer(SECONDE / BLOC, ga, da);
        VERIFIER(efficace(ga, SECONDE) < un / 3, "relâché, l'écho ne s'éteint pas");
        // Le silence demandé pendant un gel : rien ne reste.
        synthe_echo_grain(GEL);
        synthe_frappe(0, 110, 0);
        jouer(2 * SECONDE / BLOC, NULL, NULL);
        synthe_silence();
        jouer(1, ga, da);
        VERIFIER(synthe_au_repos() && ga[BLOC - 1] == 0, "synthe_silence laisse le gel");
        free(long_);
    }

    // Allumé et éteint sous un sinus tenu : pas de marche.
    {
        int16_t *tenu = faire(sinus, 4 * SECONDE, 1);
        sample_t st = zone_unique(tenu, 4 * SECONDE, 0, 1);
        static const uint8_t R[4] = { 0, 0, 83, 0 };
        echo_preparer(&st, 40);
        synthe_frappe(0, 80, 0);
        jouer(SECONDE / BLOC, NULL, NULL);
        jouer(SECONDE / BLOC, ga, da);
        double calme = saut_max(ga, SECONDE);
        synthe_echo_grain(R);
        jouer(SECONDE / 2 / BLOC, ga, da);
        synthe_echo_grain(NULL);
        jouer(SECONDE / 2 / BLOC, ga + SECONDE / 2 / BLOC * BLOC, da);
        VOIR("  allumé puis éteint : le plus grand pas %.0f, contre %.0f\n", saut_max(ga, SECONDE - 2 * BLOC), calme);
        VERIFIER(saut_max(ga, SECONDE - 2 * BLOC) < 1.6 * calme + 20, "allumé ou éteint, l'écho claque : %.0f contre %.0f",
                 saut_max(ga, SECONDE - 2 * BLOC), calme);
        free(tenu);
    }

    // Au hasard, sous les gardes : les réglages, le temps, la sortie séparée, le
    // son ailleurs, le silence ; et deux fois le même départ, le même son.
    static float g3[2][SECONDE];
    for (int tour = 0; tour < 2; tour++)
    {
        uint32_t h = 0xE21;
        echo_preparer(&s, 127);
        for (int k = 0; k < 6000; k++)
        {
            const uint32_t q = hasard_suivant(&h) >> 8;
            if (q % 23 == 0)
            {
                const uint8_t r[4] = { (uint8_t)(q / 23 % 6), (uint8_t)(q / 200 % 128), (uint8_t)(q / 3000 % 128), (uint8_t)(q / 9 % 3 == 0) };
                synthe_echo_grain(q / 7 % 5 ? r : NULL);
            }
            if (q % 61 == 0)
                synthe_echo(1 + (int)(q / 61 % (ECHO_MAX - 1)), (int)(q / 5 % 128), 127);
            if (q % 97 == 0)
                synthe_frappe(0, 127, (int)(q / 97 % BLOC));
            if (q % 401 == 0)
                synthe_casque(q / 401 % 2 ? CASQUE_SEPARE : CASQUE_STEREO);
            if (q % 1009 == 0)
                synthe_silence();
            if (q % 1511 == 0)
                synthe_muet(true);
            else if (q % 13 == 0)
                synthe_muet(false);
            jouer(1, g3[tour] + k * BLOC % (SECONDE - BLOC), NULL);
        }
    }
    VERIFIER(!memcmp(g3[0], g3[1], sizeof(g3[0])), "le même départ ne rend pas le même écho");
    free(ech);
}

int main(int argc, char **argv)
{
    int graines = 3000;
    if (!MACHINE_FORTE)
    {
        printf("l'essai n'est pas compilé comme l'app (MACHINE_FORTE)\n");
        return 1;
    }
    synthe_init();
    if (argc > 1 && !strcmp(argv[1], "cout"))
    {
        mesurer_cout();
        return 0;
    }
    if (argc > 1 && !strcmp(argv[1], "present"))
    {
        voir = true;
        essai_present();
        printf("%d vérifications, %d échecs\n", essais, echecs);
        return echecs ? 1 : 0;
    }
    if (argc > 1 && !strcmp(argv[1], "echo"))
    {
        voir = true;
        essai_echo();
        printf("%d vérifications, %d échecs\n", essais, echecs);
        return echecs ? 1 : 0;
    }
    if (argc > 1 && !strcmp(argv[1], "voir"))
        voir = true;
    else if (argc > 1)
        graines = atoi(argv[1]);
    essai_bloc();
    essai_transparent();
    essai_gel();
    essai_tete();
    essai_cadence();
    essai_hauteurs();
    essai_cotes();
    essai_tempo();
    essai_anneau();
    essai_bornes(graines);
    essai_synthe();
    essai_table();
    essai_synthe_hasard(graines / 10);
    essai_present();
    essai_echo();
    printf("%d vérifications, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
