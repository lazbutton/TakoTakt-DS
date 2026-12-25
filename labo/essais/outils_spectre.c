// TakoTakt Lab, essais : les outils du spectre (modele/outils_spectre.h).
//
//   make outils_spectre && ./outils_spectre      les vérifications
//   ./outils_spectre voir                        et les chiffres
//   ./outils_spectre 500                         autant de graines au hasard (30 sinon)
//   ./outils_spectre voir cycles                 une seule partie (nettoyer, silence, attaque, grave,
//                                                sans, etaler, soeurs, cycles, glisse, octave, creux, bruit,
//                                                refus, hasard, cout)
//
// Tout se juge à l'échantillon ou au spectre, sur des sons dont on sait tout :
// le son et son bruit sont fabriqués à part, on sait donc ce qui devait rester.

#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "banc.h"
#include "coeur/sample.h"
#include "modele/outils_spectre.h"

static bool voir;
static int graines = 30;
static uint32_t graine = 1;
static outil_spectre_t o;

#define DIRE(...)                \
    do                           \
    {                            \
        if (voir)                \
            printf(__VA_ARGS__); \
    } while (0)

static double hasard(void)
{
    graine = graine * 1664525u + 1013904223u;
    return (graine >> 8) / 16777216.0;
}

// Un bruit blanc, de Gauss, d'écart 1.
static double gauss(void) { return sqrt(-2.0 * log(hasard() + 1e-9)) * cos(2.0 * M_PI * hasard()); }

static int imax(int a, int b) { return a > b ? a : b; }
static double db(double x) { return 20.0 * log10(x + 1e-12); }

static const double FREQS[2] = { 16364.0, 32728.0 };

static int16_t en_16(double v)
{
    v *= 32767.0;
    return (int16_t)lrint(v < -32767.0 ? -32767.0 : (v > 32767.0 ? 32767.0 : v));
}

// Une copie à sa taille exacte (AddressSanitizer voit ce qui en sort), que
// l'outil recopie : elle est rendue avant qu'il travaille.
static int16_t *seize(const double *x, uint32_t nb)
{
    int16_t *s = malloc(nb * sizeof *s);
    for (uint32_t i = 0; i < nb; i++)
        s[i] = en_16(x[i]);
    return s;
}

static int16_t *finir(bool parti, int16_t *donne, uint32_t voulues)
{
    free(donne);
    VERIFIER(parti, "l'outil ne part pas : %d", o.etat);
    int avant = 0;
    bool recule = false;
    while (outil_spectre_avancer(&o))
    {
        recule |= o.avance < avant || o.avance > 99;
        avant = o.avance;
    }
    VERIFIER(o.etat == SPECTRE_FINI && o.avance == 100 && !recule, "l'outil ne finit pas bien : état %d", o.etat);
    uint32_t nb = 0;
    int16_t *s = outil_spectre_prendre(&o, &nb);
    VERIFIER(s && nb == voulues, "%u trames, pas %u", nb, voulues);
    VERIFIER(!outil_spectre_prendre(&o, NULL), "le résultat se prend deux fois");
    if (!s || nb != voulues)
    {
        free(s);
        s = calloc(voulues, sizeof *s);
    }
    return s;
}

// La force d'une fréquence dans [de, de + nb[, sous une fenêtre de Hann, et sa phase.
static double raie(const int16_t *s, uint32_t de, uint32_t nb, double freq, double f, double *phase)
{
    double r = 0.0, m = 0.0, w = 2.0 * M_PI * f / freq;
    for (uint32_t i = 0; i < nb; i++)
    {
        double h = 0.5 - 0.5 * cos(2.0 * M_PI * (i + 0.5) / nb), v = s[de + i] / 32767.0 * h;
        r += v * cos(w * (de + i));
        m -= v * sin(w * (de + i));
    }
    if (phase)
        *phase = atan2(m, r);
    return 4.0 * sqrt(r * r + m * m) / nb;
}

static double efficace(const int16_t *s, uint32_t de, uint32_t a)
{
    double e = 0.0;
    for (uint32_t i = de; i < a; i++)
        e += s[i] / 32767.0 * (s[i] / 32767.0);
    return a > de ? sqrt(e / (a - de)) : 0.0;
}

// Ce qui reste, en valeur efficace, une fois la fréquence f ôtée, par tranches de 100 ms.
static double reste(const int16_t *s, uint32_t de, uint32_t a, double freq, double f)
{
    uint32_t n = (uint32_t)(freq / 10), nb = 0;
    double total = 0.0;
    for (uint32_t t = de; t + n <= a; t += n, nb++)
    {
        double phase, force = raie(s, t, n, freq, f, &phase);
        for (uint32_t i = 0; i < n; i++)
        {
            double v = s[t + i] / 32767.0 - force * cos(2.0 * M_PI * f * (t + i) / freq + phase);
            total += v * v / n;
        }
    }
    return sqrt(total / nb);
}

// ---------------------------------------------------------------------------
// Nettoyer

static void essai_nettoyer(void)
{
    banc_titre("nettoyer : un sinus dans du bruit garde son niveau à 1 dB, 12 dB de bruit en moins");
    static const double notes[] = { 82.4, 220.0, 440.0, 1318.5, 5000.0 };
    static const double bruits[] = { -30.0, -40.0, -55.0 };
    double pire_n = 0.0, pire_sous[2] = { 99.0, 99.0 }, pire_seul = 99.0;
    for (int f = 0; f < 2; f++)
        for (int n = 0; n < 5; n++)
            for (int b = 0; b < 3; b++)
            {
                double freq = FREQS[f], fort = pow(10.0, bruits[b] / 20.0);
                uint32_t nb = (uint32_t)(2.5 * freq) + 13, d = (uint32_t)(0.3 * freq), fin = (uint32_t)(2.0 * freq);
                double *x = calloc(nb, sizeof *x), bas = 0.0;
                bool colore = n % 2;    // un souffle plus sourd, et le secteur qui ronfle avec
                for (uint32_t i = 0; i < nb; i++)
                {
                    bas += 0.2 * (gauss() - bas);
                    x[i] = fort * (colore ? 2.5 * bas + 0.7 * sin(2.0 * M_PI * 100.0 * i / freq) : gauss());
                    x[i] += (i >= d && i < fin ? 0.5 * sin(2.0 * M_PI * notes[n] * (i - d) / freq) : 0.0);
                }
                int16_t *s = seize(x, nb), *avant = seize(x, nb);
                free(x);
                int16_t *r = finir(outil_nettoyer(&o, s, nb, freq, 50), s, nb);
                uint32_t a = d + (uint32_t)(0.1 * freq), z = fin - (uint32_t)(0.1 * freq);
                double niveau = db(raie(r, a, z - a, freq, notes[n], NULL)) - db(raie(avant, a, z - a, freq, notes[n], NULL));
                double sous = db(reste(avant, a, z, freq, notes[n])) - db(reste(r, a, z, freq, notes[n]));
                double seul = db(efficace(avant, fin + d / 2, nb)) - db(efficace(r, fin + d / 2, nb));
                // Le souffle se mesure une fois le grave coupé : sans le secteur, il est plus bas.
                VERIFIER(o.appris && o.souffle < bruits[b] + 1.5 && o.souffle > bruits[b] - (colore ? 5.0 : 1.5), "le souffle à %.0f dB est lu à %.1f", bruits[b], o.souffle);
                VERIFIER(o.silence_de == 0 && o.silence_a <= d && o.silence_a > d / 2, "le silence : %u à %u, le son à %u", o.silence_de, o.silence_a, d);
                VERIFIER(fabs(niveau) < 1.0, "%.0f Hz, bruit à %.0f : le sinus a bougé de %.2f dB", notes[n], bruits[b], niveau);
                // Un souffle sourd se tasse autour de la note : à moins de cinq raies
                // d'elle (80 Hz), elle le cache, à l'outil comme à l'oreille.
                VERIFIER(sous > (colore ? 8.0 : 12.0), "%.0f Hz, bruit à %.0f : %.1f dB de moins sous le sinus", notes[n], bruits[b], sous);
                VERIFIER(seul > 12.0, "%.0f Hz, bruit à %.0f : %.1f dB de moins seul", notes[n], bruits[b], seul);
                pire_n = fmax(pire_n, fabs(niveau));
                pire_sous[colore] = fmin(pire_sous[colore], sous);
                pire_seul = fmin(pire_seul, seul);
                free(avant);
                free(r);
            }
    DIRE("  au pire : le sinus à %.2f dB près, le bruit baissé de %.1f dB sous lui (%.1f, coloré), de %.1f dB seul\n", pire_n, pire_sous[0], pire_sous[1], pire_seul);
}

static void essai_silence(void)
{
    banc_titre("nettoyer : le silence est baissé tout droit, sans rien qui scintille ; la force fait ce qu'elle dit");
    double freq = FREQS[0];
    uint32_t nb = (uint32_t)(3.0 * freq), d = (uint32_t)(1.0 * freq), fin = (uint32_t)(1.5 * freq);
    double *x = calloc(nb, sizeof *x);
    for (uint32_t i = 0; i < nb; i++)
        x[i] = 0.01 * gauss() + (i >= d && i < fin ? 0.4 * sin(2.0 * M_PI * 330.0 * i / freq) : 0.0);
    for (int force = 0; force <= 100; force += 25)
    {
        int16_t *s = seize(x, nb), *avant = seize(x, nb);
        int16_t *r = finir(outil_nettoyer(&o, s, nb, freq, force), s, nb);
        if (!force)
            VERIFIER(!memcmp(r, avant, nb * sizeof *r), "force 0 : la prise a changé");
        // Loin du son, la sortie est l'entrée, baissée ; l'écart à cela est ce qui scintille.
        double plancher = pow(10.0, -0.36 * force / 20.0), ecart = 0.0, somme = 0.0;
        for (uint32_t i = fin + (uint32_t)(0.2 * freq); i < nb - 1024; i++)
        {
            double v = r[i] - plancher * avant[i];
            ecart += v * v;
            somme += plancher * plancher * avant[i] * avant[i];
        }
        ecart = 10.0 * log10(ecart / somme + 1e-9);
        DIRE("  force %d : ce qui scintille, %.1f dB contre le souffle baissé\n", force, ecart);
        // À 100, le souffle n'est plus que quelques trames de 16 bits.
        VERIFIER(ecart < (force > 75 ? 0.0 : -6.0), "force %d : %.1f dB de scintillement", force, ecart);
        free(avant);
        free(r);
    }
    free(x);
}

static void essai_attaque(void)
{
    banc_titre("nettoyer : une attaque reste à sa place et garde sa force, une fin s'éteint sans être coupée");
    double pire = 0.0, pire_fin = 0.0;
    for (int f = 0; f < 2; f++)
        for (int k = 0; k < 3; k++)
        {
            static const double forces[] = { 0.8, 0.3, 0.1 };
            double freq = FREQS[f];
            uint32_t nb = (uint32_t)(2.0 * freq), d = (uint32_t)(0.4 * freq);
            double *x = calloc(nb, sizeof *x), *y = calloc(nb, sizeof *y);
            for (uint32_t i = d; i < nb; i++)
            {
                double t = (i - d) / freq;
                y[i] = forces[k] * (exp(-t * 5.0) * sin(2.0 * M_PI * 180.0 * t) + 0.5 * exp(-t * 60.0) * gauss()) / 1.5;
            }
            for (uint32_t i = 0; i < nb; i++)
                x[i] = y[i] + (k ? 0.003 : 0.02) * gauss();
            int16_t *s = seize(x, nb), *pur = seize(y, nb);
            int16_t *r = finir(outil_nettoyer(&o, s, nb, freq, 50), s, nb);
            // Les dix premières millisecondes contre le son sans bruit.
            uint32_t dix = (uint32_t)(freq / 100);
            double e = db(efficace(r, d, d + dix)) - db(efficace(pur, d, d + dix));
            VERIFIER(fabs(e) < 0.7, "force %.1f : l'attaque a bougé de %.2f dB", forces[k], e);
            pire = fmax(pire, fabs(e));
            uint32_t q = d + (uint32_t)(0.5 * freq), n = (uint32_t)(0.1 * freq);
            e = db(raie(r, q, n, freq, 180.0, NULL)) - db(raie(pur, q, n, freq, 180.0, NULL));
            VERIFIER(fabs(e) < 1.5, "force %.1f : la fin a bougé de %.2f dB", forces[k], e);
            pire_fin = fmax(pire_fin, fabs(e));
            free(x);
            free(y);
            free(pur);
            free(r);
        }
    DIRE("  l'attaque à %.2f dB près, la fin (une demi-seconde après) à %.2f\n", pire, pire_fin);
}

static void essai_grave(void)
{
    banc_titre("nettoyer : ce qui ronfle sous la voix s'en va, une basse reste");
    for (int f = 0; f < 2; f++)
        for (int k = 0; k < 2; k++)
        {
            double freq = FREQS[f], note = k ? 41.2 : 196.0, ronfle = k ? 0.0 : 0.1;
            uint32_t nb = (uint32_t)(2.5 * freq), d = (uint32_t)(0.4 * freq);
            double *x = calloc(nb, sizeof *x);
            for (uint32_t i = 0; i < nb; i++)
            {
                x[i] = 0.002 * gauss() + ronfle * sin(2.0 * M_PI * 30.0 * i / freq) + 0.05;
                for (int h = 1; h <= 6 && i >= d; h++)
                    x[i] += 0.3 / h * sin(2.0 * M_PI * note * h * (i - d) / freq);
            }
            int16_t *s = seize(x, nb), *avant = seize(x, nb);
            free(x);
            int16_t *r = finir(outil_nettoyer(&o, s, nb, freq, 60), s, nb);
            uint32_t a = d + (uint32_t)(0.2 * freq), n = nb - a;
            double e = db(raie(r, a, n, freq, note, NULL)) - db(raie(avant, a, n, freq, note, NULL));
            DIRE("  note à %.0f Hz : coupé à %.0f Hz, la note à %.2f dB", note, o.coupe_bas, e);
            VERIFIER(fabs(e) < 1.0, "la note à %.0f Hz a bougé de %.2f dB (coupe à %.0f Hz)", note, e, o.coupe_bas);
            VERIFIER(k ? o.coupe_bas < 30.0f : o.coupe_bas > 80.0f, "la note à %.0f Hz : coupé à %.0f Hz", note, o.coupe_bas);
            if (!k)
            {
                e = db(raie(avant, a, n, freq, 30.0, NULL)) - db(raie(r, a, n, freq, 30.0, NULL));
                DIRE(", le ronflement baissé de %.1f dB", e);
                VERIFIER(e > 18.0, "le ronflement n'a baissé que de %.1f dB (coupe à %.0f Hz)", e, o.coupe_bas);
            }
            DIRE("\n");
            free(avant);
            free(r);
        }
}

static void essai_sans(void)
{
    banc_titre("nettoyer : sans silence, rien n'est pris pour du souffle ; un creux plus loin sert");
    double freq = FREQS[0];
    uint32_t nb = (uint32_t)(2.0 * freq);
    double *x = calloc(nb, sizeof *x);
    // Un accord tenu d'un bout à l'autre, puis le même qui baisse d'un coup de 30 dB sans se taire.
    for (int k = 0; k < 2; k++)
    {
        for (uint32_t i = 0; i < nb; i++)
        {
            double t = i / freq, v = 0.2 * (sin(2 * M_PI * 220 * t) + sin(2 * M_PI * 277.2 * t) + sin(2 * M_PI * 659.3 * t));
            x[i] = k && i > nb / 2 ? v * 0.03 : v;
        }
        int16_t *s = seize(x, nb), *avant = seize(x, nb);
        int16_t *r = finir(outil_nettoyer(&o, s, nb, freq, 100), s, nb);
        double e = 0.0, tout = 0.0;
        for (uint32_t i = nb / 2 + 500; i < nb - 500; i++)
        {
            e += pow(r[i] - avant[i], 2);
            tout += pow(avant[i], 2);
        }
        VERIFIER(!o.appris && o.silence_a == 0, "cas %d : un accord pris pour du souffle, de %u à %u", k, o.silence_de, o.silence_a);
        VERIFIER(e < tout * 1e-3, "cas %d : l'accord a changé (%.1f dB)", k, 10 * log10(e / tout));
        free(avant);
        free(r);
    }
    // Le son d'abord, son souffle seul après.
    for (uint32_t i = 0; i < nb; i++)
        x[i] = 0.004 * gauss() + (i < nb / 2 ? 0.4 * sin(2 * M_PI * 220 * i / freq) : 0.0);
    int16_t *s = seize(x, nb);
    int16_t *r = finir(outil_nettoyer(&o, s, nb, freq, 50), s, nb);
    VERIFIER(o.appris && o.silence_de >= nb / 2, "le creux n'a pas servi : %u à %u", o.silence_de, o.silence_a);
    double e = db(0.004) - db(efficace(r, nb * 3 / 4, nb));
    VERIFIER(e > 12.0, "le souffle n'a baissé que de %.1f dB", e);
    free(r);
    // Un fichier qui commence par de vrais zéros.
    for (uint32_t i = 0; i < nb; i++)
        x[i] = i < nb / 8 ? 0.0 : 0.004 * gauss() + (i > nb / 2 ? 0.4 * sin(2 * M_PI * 220 * i / freq) : 0.0);
    s = seize(x, nb);
    r = finir(outil_nettoyer(&o, s, nb, freq, 50), s, nb);
    VERIFIER(o.appris && o.silence_de >= nb / 8 - 200 && o.silence_a <= nb / 2 && o.silence_a > nb * 7 / 16, "les zéros ont servi : %u à %u", o.silence_de, o.silence_a);
    free(r);
    free(x);
}

// ---------------------------------------------------------------------------
// Étaler

#define BANDES 24
// L'énergie moyenne par tiers d'octave depuis 60 Hz, en décibels, sous des fenêtres de 4 096.
static void bandes(const int16_t *s, uint32_t nb, double freq, double *b)
{
    enum { N = 4096 };
    static double r[N], m[N];
    double e[BANDES] = { 0 };
    int fenetres = 0;
    for (uint32_t de = 0; de + N <= nb; de += imax(N / 2, (int)(nb / 60)), fenetres++)
    {
        for (int i = 0, j = 0; i < N; i++)
        {
            r[j] = s[de + (uint32_t)i] / 32767.0 * (0.5 - 0.5 * cos(2.0 * M_PI * i / N));
            m[j] = 0.0;
            int k = N >> 1;
            for (; j & k; k >>= 1)
                j ^= k;
            j |= k;
        }
        for (int h = 1; h < N; h *= 2)
            for (int k = 0; k < h; k++)
            {
                double c = cos(M_PI * k / h), d = -sin(M_PI * k / h);
                for (int i = k; i < N; i += 2 * h)
                {
                    double x = r[i + h] * c - m[i + h] * d, y = r[i + h] * d + m[i + h] * c;
                    r[i + h] = r[i] - x;
                    m[i + h] = m[i] - y;
                    r[i] += x;
                    m[i] += y;
                }
            }
        for (int k = 1; k < N / 2; k++)
        {
            int q = (int)floor(3.0 * log2(k * freq / N / 60.0));
            if (q >= 0 && q < BANDES)
                e[q] += r[k] * r[k] + m[k] * m[k];
        }
    }
    for (int q = 0; q < BANDES; q++)
        b[q] = 10.0 * log10(e[q] / fenetres + 1e-9);
}

// Une phrase : trois notes riches, un souffle coloré.
static int16_t *phrase(uint32_t nb, double freq)
{
    int16_t *s = malloc(nb * sizeof *s);
    double bas = 0.0;
    for (uint32_t i = 0; i < nb; i++)
    {
        static const double notes[] = { 146.8, 220.0, 174.6 };
        double t = i / freq, v = 0.0, f = notes[(uint64_t)i * 3 / nb];
        for (int h = 1; h * f < 0.45 * freq && h < 30; h++)
            v += sin(2.0 * M_PI * h * f * t) / h;
        bas += 0.2 * (gauss() - bas);
        s[i] = en_16(0.12 * v + 0.03 * bas);
    }
    return s;
}

static void essai_etaler(void)
{
    banc_titre("étaler : la nappe garde le spectre moyen, le niveau, et ne bouge plus");
    static const float fois[] = { 10.0f, 35.0f, 100.0f };
    for (int f = 0; f < 2; f++)
        for (int k = 0; k < 3; k++)
        {
            double freq = FREQS[f], b0[BANDES], b1[BANDES], pire = 0.0;
            uint32_t nb = (uint32_t)(1.8 * freq) + 5;
            int16_t *s = phrase(nb, freq), *avant = malloc(nb * sizeof *avant);
            memcpy(avant, s, nb * sizeof *s);
            uint32_t nb2 = (uint32_t)floor(nb * (double)fois[k] + 0.5);
            int16_t *r = finir(outil_etaler(&o, s, nb, freq, fois[k], 0, 1), s, nb2);
            bandes(avant, nb, freq, b0);
            bandes(r, nb2, freq, b1);
            double haut = -99.0;
            for (int q = 0; q < BANDES; q++)
                haut = fmax(haut, b0[q]);
            for (int q = 0; q < BANDES; q++)
                if (b0[q] > haut - 45.0)
                {
                    double e = b1[q] - db(o.gain) - b0[q];
                    VERIFIER(fabs(e) < 3.0, "× %.0f : la bande %d a bougé de %.1f dB", fois[k], q, e);
                    pire = fmax(pire, fabs(e));
                }
            double niveau = db(efficace(r, 0, nb2) / o.gain) - db(efficace(avant, 0, nb));
            VERIFIER(fabs(niveau) < 1.0, "× %.0f : le niveau a bougé de %.2f dB", fois[k], niveau);
            // Immobile : par demi-secondes, le niveau ne s'éloigne pas de sa moyenne ; les bords sont pleins.
            uint32_t n = (uint32_t)(freq / 2);
            double creux = 0.0;
            for (uint32_t t = 0; t + n <= nb2; t += n)
                creux = fmax(creux, fabs(db(efficace(r, t, t + n)) - db(efficace(r, 0, nb2))));
            VERIFIER(creux < 5.0, "× %.0f : le niveau s'écarte de %.1f dB", fois[k], creux);
            DIRE("  × %.0f : les bandes à %.1f dB près, le niveau à %.2f, par demi-secondes à %.1f ; gain %.2f\n",
                 fois[k], pire, niveau, creux, o.gain);
            free(avant);
            free(r);
        }
    // Un sinus au plein : ses phases tirées au sort dépassent, la nappe est baissée tout entière.
    uint32_t nb = 20000, au_bord = 0;
    int16_t *s = malloc(nb * sizeof *s);
    for (uint32_t i = 0; i < nb; i++)
        s[i] = en_16(sin(2.0 * M_PI * 300.0 * i / FREQS[0]));
    int16_t *r = finir(outil_etaler(&o, s, nb, FREQS[0], 20.0f, 0, 1), s, nb * 20);
    for (uint32_t i = 0; i < nb * 20; i++)
        au_bord += abs(r[i]) >= 32766;
    VERIFIER(o.gain < 0.9f && au_bord >= 1 && au_bord < 10, "gain %.2f, %u trames au bord", o.gain, au_bord);
    free(r);
}

static void essai_soeurs(void)
{
    banc_titre("étaler : même graine, mêmes octets ; deux graines, rien de commun ; le début seul est le début du tout");
    double freq = FREQS[1];
    uint32_t nb = (uint32_t)(0.9 * freq), nb2 = nb * 12;
    int16_t *r[3];
    for (int i = 0; i < 3; i++)
    {
        graine = 77;
        int16_t *s = phrase(nb, freq);
        for (uint32_t j = 0; j < nb; j++)
            s[j] /= 4;      // pas de crête : le gain reste à 1
        r[i] = finir(outil_etaler(&o, s, nb, freq, 12.0f, 0, i == 2 ? 6 : 5), s, nb2);
        VERIFIER(o.gain == 1.0f, "le gain : %.3f", o.gain);
    }
    VERIFIER(!memcmp(r[0], r[1], nb2 * sizeof **r), "la même graine rend deux nappes");
    double ab = 0.0, aa = 0.0, bb = 0.0;
    for (uint32_t i = 0; i < nb2; i++)
    {
        ab += (double)r[0][i] * r[2][i];
        aa += (double)r[0][i] * r[0][i];
        bb += (double)r[2][i] * r[2][i];
    }
    VERIFIER(fabs(ab / sqrt(aa * bb)) < 0.1, "deux graines se ressemblent : %.3f", ab / sqrt(aa * bb));
    DIRE("  deux graines : une ressemblance de %.3f\n", ab / sqrt(aa * bb));
    graine = 77;
    int16_t *s = phrase(nb, freq);
    for (uint32_t j = 0; j < nb; j++)
        s[j] /= 4;
    int16_t *d = finir(outil_etaler(&o, s, nb, freq, 12.0f, 50001, 5), s, 50001);
    VERIFIER(!memcmp(d, r[0], 50001 * sizeof *d), "le début seul n'est pas le début du tout");
    free(d);
    for (int i = 0; i < 3; i++)
        free(r[i]);
}

// ---------------------------------------------------------------------------
// La table d'ondes

// Les harmoniques d'un cycle.
static void harmoniques(const int16_t *c, double *force, double *phase)
{
    for (int h = 0; h <= SPECTRE_CYCLE / 2; h++)
    {
        double r = 0.0, m = 0.0;
        for (int i = 0; i < SPECTRE_CYCLE; i++)
        {
            r += c[i] * cos(2.0 * M_PI * h * i / SPECTRE_CYCLE);
            m -= c[i] * sin(2.0 * M_PI * h * i / SPECTRE_CYCLE);
        }
        force[h] = 2.0 * hypot(r, m) / SPECTRE_CYCLE;
        if (phase)
            phase[h] = atan2(m, r);
    }
}

// Ce qui vaut pour toute table : elle se lit, chaque cycle se referme, deux
// cycles mêlés ne se creusent pas. Rend le plus grand saut d'un cycle au suivant.
static double table_juste(const int16_t *t, int cycles)
{
    sample_t sample = { .frequence = SAMPLE_FREQ_PLEINE,
                        .canaux = 1,
                        .nb_zones = 1,
                        .zones = { { .ech = t, .tete = (uint32_t)(cycles * SPECTRE_CYCLE), .racine = SPECTRE_CYCLE_RACINE,
                                     .centiemes = SPECTRE_CYCLE_CENTIEMES, .derniere = 127 } },
                        .cycle = SPECTRE_CYCLE,
                        .nb_cycles = (uint16_t)cycles };
    VERIFIER(sample_valide(&sample) && o.nb_cycles == cycles, "le lecteur n'en veut pas (%d cycles)", o.nb_cycles);
    int crete = 0;
    double saut = 0.0, e0 = 0.0;
    for (int c = 0; c < cycles; c++)
    {
        const int16_t *x = t + c * SPECTRE_CYCLE;
        // Le cycle revient à son point de départ : le pas de sa dernière trame à
        // sa première n'est pas plus grand que ceux du dedans, et ne casse pas la pente.
        int dedans = 0, pli = 0;
        double e = 0.0, mele = 0.0, moyenne = 0.0, ecart = 0.0;
        for (int i = 0; i < SPECTRE_CYCLE; i++)
        {
            crete = imax(crete, abs(x[i]));
            e += (double)x[i] * x[i];
            moyenne += x[i];
            if (i)
                dedans = imax(dedans, abs(x[i] - x[i - 1]));
            if (i > 1)
                pli = imax(pli, abs(x[i] - 2 * x[i - 1] + x[i - 2]));
            if (c)
            {
                double v = 0.5 * (x[i] + x[i - SPECTRE_CYCLE]);
                mele += v * v;
                ecart += pow(x[i] - x[i - SPECTRE_CYCLE], 2);
            }
        }
        int bord = abs(x[0] - x[SPECTRE_CYCLE - 1]);
        int pli_bord = imax(abs(x[1] - 2 * x[0] + x[SPECTRE_CYCLE - 1]), abs(x[0] - 2 * x[SPECTRE_CYCLE - 1] + x[SPECTRE_CYCLE - 2]));
        // Au double près : la plus raide des pentes peut être juste au bord.
        VERIFIER(bord <= 2 * dedans + 4 && pli_bord <= 2 * pli + 8, "cycle %d : il se ferme avec un pas de %d (dedans : %d), un pli de %d (%d)",
                 c, bord, dedans, pli_bord, pli);
        VERIFIER(fabs(moyenne / SPECTRE_CYCLE) < 2.0, "cycle %d : pas centré (%.1f)", c, moyenne / SPECTRE_CYCLE);
        if (c)
        {
            VERIFIER(fabs(10.0 * log10(e / e0)) < 0.1, "cycle %d : le niveau change de %.2f dB", c, 10.0 * log10(e / e0));
            VERIFIER(10.0 * log10(mele / e) > -3.2, "cycles %d et %d : mêlés, un creux de %.1f dB", c - 1, c, 10.0 * log10(mele / e));
            saut = fmax(saut, sqrt(ecart / e));
        }
        e0 = e;
    }
    VERIFIER(crete > 29000 && crete < 29300, "la crête de la table : %d", crete);
    return saut;
}

static void essai_cycles(void)
{
    banc_titre("la table : une onde qui s'assombrit, cycle par cycle, harmonique par harmonique");
    static const double notes[] = { 55.0, 130.8, 261.6, 698.5 };
    for (int f = 0; f < 2; f++)
        for (int n = 0; n < 4; n++)
        {
            double freq = FREQS[f], note = notes[n], pire = 0.0;
            uint32_t nb = (uint32_t)(2.0 * freq);
            double *x = calloc(nb, sizeof *x);
            for (uint32_t i = 0; i < nb; i++)
                for (int h = 1; h * note < 0.46 * freq && h <= 60; h++)
                    x[i] += 0.3 / h * exp(-(double)i / nb * h * 0.2) * sin(2.0 * M_PI * note * h * i / freq);
            int16_t *s = seize(x, nb);
            free(x);
            int16_t *t = finir(outil_cycles(&o, s, nb, freq, 64), s, 64 * SPECTRE_CYCLE);
            double saut = table_juste(t, 64);
            VERIFIER(o.part_note > 95, "%.0f Hz : une note dans %d %% du son", note, o.part_note);
            VERIFIER(saut < 0.1, "%.0f Hz : un saut de %.3f d'un cycle à l'autre", note, saut);
            for (int c = 0; c < 64; c += 21)
            {
                double force[SPECTRE_CYCLE / 2 + 1], place = 0.0;
                harmoniques(t + c * SPECTRE_CYCLE, force, NULL);
                // Où ce cycle est dans le son : ce que dit sa deuxième harmonique contre la première.
                place = -log(2.0 * force[2] / force[1]) / 0.2;
                double voulue = c / 63.0;
                VERIFIER(fabs(place - voulue) < 0.08, "%.0f Hz : le cycle %d vient de %.2f du son", note, c, place);
                for (int h = 1; h * note < 0.46 * freq && h <= 60; h++)
                {
                    double e = db(force[h] / force[1]) - db(exp(-place * (h - 1) * 0.2) / h);
                    if (db(force[h] / force[1]) > -50.0)
                        pire = fmax(pire, fabs(e));
                }
            }
            VERIFIER(pire < 1.0, "%.0f Hz : une harmonique à %.2f dB de la sienne", note, pire);
            DIRE("  %.0f kHz, %.0f Hz : les harmoniques à %.2f dB près, le plus grand saut %.3f\n", freq / 1000, note, pire, saut);
            free(t);
        }
    double sonne = 440.0 * exp2((SPECTRE_CYCLE_RACINE + SPECTRE_CYCLE_CENTIEMES / 100.0 - 69.0) / 12.0);
    double c = 1200.0 * log2(sonne * SPECTRE_CYCLE / FREQ_ECH);
    VERIFIER(fabs(c) < 0.5, "la racine est à %.2f centième", c);
}

static void essai_glisse(void)
{
    banc_titre("la table : une note qui glisse et vibre donne la même onde partout, sans saut d'octave");
    for (int f = 0; f < 2; f++)
    {
        double freq = FREQS[f], phase = 0.0, pire = 0.0;
        uint32_t nb = (uint32_t)(3.0 * freq);
        double *x = calloc(nb, sizeof *x);
        for (uint32_t i = 0; i < nb; i++)
        {
            double t = i / freq, note = 110.0 * exp2(t / 3.0) * exp2(0.3 / 12.0 * sin(2.0 * M_PI * 5.0 * t));
            phase += 2.0 * M_PI * note / freq;
            // Sa deuxième harmonique est la plus forte : le piège à octaves. Un silence au milieu.
            double silence = t > 1.2 && t < 1.7 ? 0.0 : 1.0;
            x[i] = silence * (0.2 * sin(phase) + 0.4 * sin(2 * phase + 1) + 0.15 * sin(3 * phase + 2) + 0.05 * sin(7 * phase)) + 0.0005 * gauss();
        }
        int16_t *s = seize(x, nb);
        free(x);
        int16_t *t = finir(outil_cycles(&o, s, nb, freq, 48), s, 48 * SPECTRE_CYCLE);
        double saut = table_juste(t, 48);
        for (int c = 0; c < 48; c++)
        {
            double force[SPECTRE_CYCLE / 2 + 1];
            harmoniques(t + c * SPECTRE_CYCLE, force, NULL);
            pire = fmax(pire, fabs(db(force[2] / force[1]) - db(2.0)));
        }
        VERIFIER(pire < 1.5, "la deuxième harmonique s'écarte de %.2f dB", pire);
        VERIFIER(saut < 0.3, "un saut de %.3f", saut);
        DIRE("  les harmoniques à %.2f dB près, le plus grand saut %.3f, une note dans %d %% du son\n", pire, saut, o.part_note);
        free(t);
    }
}

static void essai_octave(void)
{
    banc_titre("la table : une fondamentale qui s'efface par moments ne fait pas changer d'octave");
    double freq = FREQS[0];
    uint32_t nb = (uint32_t)(3.0 * freq);
    double *x = calloc(nb, sizeof *x);
    for (uint32_t i = 0; i < nb; i++)
    {
        double t = i / freq, p = 2.0 * M_PI * 130.8 * t, impaires = 0.5 - 0.48 * cos(2.0 * M_PI * 1.5 * t);
        x[i] = 0.4 * sin(2 * p) + 0.1 * sin(4 * p) + impaires * (0.2 * sin(p) + 0.1 * sin(3 * p));
    }
    int16_t *s = seize(x, nb);
    free(x);
    int16_t *t = finir(outil_cycles(&o, s, nb, freq, 64), s, 64 * SPECTRE_CYCLE);
    table_juste(t, 64);
    int sautes = 0;
    for (int c = 0; c < 64; c++)
    {
        double force[SPECTRE_CYCLE / 2 + 1];
        harmoniques(t + c * SPECTRE_CYCLE, force, NULL);
        sautes += force[2] < 1.5 * force[1];
    }
    VERIFIER(!sautes, "%d cycles sur 64 à l'octave", sautes);
    free(t);
}

static void essai_creux(void)
{
    banc_titre("la table : deux cycles éloignés, mêlés, ne se creusent pas (des harmoniques un peu fausses)");
    double freq = FREQS[0], pire = 0.0;
    uint32_t nb = (uint32_t)(2.0 * freq);
    double *x = calloc(nb, sizeof *x);
    for (uint32_t i = 0; i < nb; i++)
        for (int h = 1; h <= 12; h++)
            x[i] += 0.15 / sqrt(h) * sin(2.0 * M_PI * 146.8 * h * (1.0 + 0.0003 * h * h) * i / freq + h);
    int16_t *s = seize(x, nb);
    free(x);
    int16_t *t = finir(outil_cycles(&o, s, nb, freq, 32), s, 32 * SPECTRE_CYCLE);
    table_juste(t, 32);
    for (int a = 0; a < 32; a++)
        for (int b = 0; b < a; b++)
        {
            double ea = 0.0, mele = 0.0;
            for (int i = 0; i < SPECTRE_CYCLE; i++)
            {
                double u = t[a * SPECTRE_CYCLE + i], v = t[b * SPECTRE_CYCLE + i];
                ea += u * u;
                mele += 0.25 * (u + v) * (u + v);
            }
            pire = fmin(pire, 10.0 * log10(mele / ea));
        }
    VERIFIER(pire > -1.5, "le creux : %.1f dB", pire);
    DIRE("  le pire creux entre deux cycles : %.2f dB\n", pire);
    free(t);
}

static void essai_bruit(void)
{
    banc_titre("la table : un souffle, un coup, un silence donnent une table juste, et le disent");
    double freq = FREQS[0];
    for (int k = 0; k < 3; k++)
    {
        uint32_t nb = k == 1 ? (uint32_t)(0.071 * freq) + 1 : (uint32_t)freq;
        double *x = calloc(nb, sizeof *x);
        for (uint32_t i = 0; i < nb && k < 2; i++)
            x[i] = 0.2 * gauss() * (k ? exp(-60.0 * i / freq) : 1.0);
        int16_t *s = seize(x, nb);
        free(x);
        int16_t *t = finir(outil_cycles(&o, s, nb, freq, 16), s, 16 * SPECTRE_CYCLE);
        VERIFIER(o.part_note == 0, "cas %d : une note dans %d %% du son", k, o.part_note);
        if (k < 2)
            table_juste(t, 16);
        else
            VERIFIER(efficace(t, 0, 16 * SPECTRE_CYCLE) == 0.0, "le silence sonne");
        free(t);
    }
}

// ---------------------------------------------------------------------------

static void essai_refus(void)
{
    banc_titre("les refus, l'abandon, le résultat");
    static int16_t s[40000];
    outil_spectre_t neuf = { 0 };
    VERIFIER(!outil_spectre_avancer(&neuf) && !outil_spectre_prendre(&neuf, NULL), "un outil jamais lancé répond");
    outil_spectre_oublier(&neuf);
    VERIFIER(!outil_nettoyer(&o, s, 40000, 16364, -1) && o.etat == SPECTRE_HORS_BORNES, "force −1 : %d", o.etat);
    VERIFIER(!outil_nettoyer(&o, s, 40000, 16364, 101) && o.etat == SPECTRE_HORS_BORNES, "force 101 : %d", o.etat);
    VERIFIER(!outil_nettoyer(&o, s, 1100, 16364, 50) && o.etat == SPECTRE_TROP_COURT, "trop court : %d", o.etat);
    VERIFIER(!outil_nettoyer(&o, NULL, 0, 16364, 50) && o.etat == SPECTRE_TROP_COURT, "rien : %d", o.etat);
    VERIFIER(!outil_nettoyer(&o, s, 40000, 0, 50) && o.etat == SPECTRE_HORS_BORNES, "fréquence nulle : %d", o.etat);
    VERIFIER(!outil_etaler(&o, s, 40000, 16364, 9.0f, 0, 1) && o.etat == SPECTRE_HORS_BORNES, "9 fois : %d", o.etat);
    VERIFIER(!outil_etaler(&o, s, 40000, 16364, NAN, 0, 1) && o.etat == SPECTRE_HORS_BORNES, "NAN fois : %d", o.etat);
    VERIFIER(!outil_etaler(&o, s, 40000, 16364, 101.0f, 0, 1) && o.etat == SPECTRE_HORS_BORNES, "101 fois : %d", o.etat);
    int16_t *long_ = calloc(200000, sizeof *long_);
    VERIFIER(!outil_etaler(&o, long_, 200000, 16364, 100.0f, 0, 1) && o.etat == SPECTRE_TROP_LONG, "trop long : %d", o.etat);
    VERIFIER(outil_etaler(&o, long_, 200000, 16364, 100.0f, 30000, 1), "le début d'une longue nappe : %d", o.etat);
    free(long_);
    VERIFIER(!outil_cycles(&o, s, 40000, 16364, 0) && o.etat == SPECTRE_HORS_BORNES, "0 cycle : %d", o.etat);
    VERIFIER(!outil_cycles(&o, s, 40000, 16364, 65) && o.etat == SPECTRE_HORS_BORNES, "65 cycles : %d", o.etat);
    // Abandonner à chaque étape : rien ne fuit, rien ne reste.
    for (int k = 0; k < 40; k++)
    {
        VERIFIER(k % 2 ? outil_nettoyer(&o, s, 40000, 16364, 50) : outil_cycles(&o, s, 40000, 16364, 8), "ne part pas : %d", o.etat);
        for (int i = 0; i < k; i++)
            outil_spectre_avancer(&o);
        VERIFIER(k > 10 || !outil_spectre_prendre(&o, NULL), "un résultat avant la fin");
    }
    outil_spectre_oublier(&o);
    VERIFIER(o.etat == SPECTRE_RIEN && !o.travail, "oublié : %d", o.etat);
}

static void essai_hasard(void)
{
    banc_titre("au hasard : toute prise, tout réglage, rien hors des bornes");
    for (int g = 0; g < graines; g++)
    {
        graine = (uint32_t)g * 7919u + 3;
        double freq = FREQS[(int)(hasard() * 2)];
        uint32_t nb = (uint32_t)(freq * (0.07 + pow(hasard(), 3) * 3.0)) + 1;
        int genre = (int)(hasard() * 7);
        int16_t *s = malloc(nb * sizeof *s);
        double f = 30.0 * pow(200.0, hasard()), v = 0.0;
        for (uint32_t i = 0; i < nb; i++)
        {
            switch (genre)
            {
            case 0: v = gauss() * 0.3; break;
            case 1: v = sin(2 * M_PI * f * i / freq); break;
            case 2: v = fmod(f * i / freq, 1.0) < 0.5 ? 1.0 : -1.0; break;
            case 3: v = 0.0; break;
            case 4: v = 1.0; break;
            case 5: v = i == nb / 2 ? 1.0 : 0.0; break;
            default: v = (i / (nb / 5 + 1)) % 2 ? sin(2 * M_PI * f * i / freq) : 0.001 * gauss();
            }
            s[i] = en_16(v);
        }
        for (int q = 0; q < 3; q++)
        {
            int16_t *copie = malloc(nb * sizeof *copie);
            memcpy(copie, s, nb * sizeof *s);
            int cycles = 1 + (int)(hasard() * 64);
            float fois = 10.0f + 90.0f * (float)pow(hasard(), 4);
            uint32_t trames = 1 + (uint32_t)(hasard() * 100000), voulu = (uint32_t)fmin(trames, floor(nb * (double)fois + 0.5));
            snprintf(banc_contexte, sizeof banc_contexte, "graine %d, genre %d, outil %d, %u trames", g, genre, q, nb);
            bool parti = q == 0   ? outil_nettoyer(&o, copie, nb, freq, (int)(hasard() * 101))
                         : q == 1 ? outil_etaler(&o, copie, nb, freq, fois, trames, (uint32_t)g)
                                  : outil_cycles(&o, copie, nb, freq, cycles);
            uint32_t nb2 = q == 0 ? nb : (q == 1 ? voulu : (uint32_t)cycles * SPECTRE_CYCLE);
            int16_t *r = finir(parti, copie, nb2);
            uint32_t bas = 0;
            for (uint32_t i = 0; i < nb2; i++)
                bas += r[i] == -32768;
            VERIFIER(!bas && o.gain > 0.1f && o.gain <= 1.0f, "%u trames hors des bornes, gain %.3f", bas, o.gain);
            VERIFIER(isfinite(o.souffle) && isfinite(o.coupe_bas) && o.silence_a <= nb, "souffle %.1f, coupe %.1f", o.souffle, o.coupe_bas);
            if (genre == 3)
                VERIFIER(efficace(r, 0, nb2) == 0.0, "le silence sonne");
            free(r);
        }
        free(s);
    }
}

static double maintenant(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e3 + t.tv_nsec * 1e-6;
}

// Les chiffres de l'en-tête : compiler à part, en -O2, sans les vérificateurs.
static void essai_cout(void)
{
    if (!voir)
        return;
    banc_titre("ce que ça coûte, pour 60 s à 32 728 Hz");
    double freq = FREQS[1];
    uint32_t nb = (uint32_t)(60 * freq);
    int16_t *s = phrase(nb, freq);
    for (uint32_t i = 0; i < freq / 2; i++)
        s[i] /= 300;
    static const char *noms[] = { "nettoyer", "étaler (8 min 32 s de nappe)", "64 cycles" };
    for (int q = 0; q < 3; q++)
    {
        double t0 = maintenant(), pire = 0.0, avant;
        int etapes = 0;
        bool parti = q == 0 ? outil_nettoyer(&o, s, nb, freq, 50) : q == 1 ? outil_etaler(&o, s, nb, freq, 100.0f, SPECTRE_TRAMES_MAX, 1) : outil_cycles(&o, s, nb, freq, 64);
        VERIFIER(parti, "%s ne part pas", noms[q]);
        bool encore = true;
        while (encore)
        {
            avant = maintenant();
            encore = outil_spectre_avancer(&o);
            pire = fmax(pire, maintenant() - avant);
            etapes++;
        }
        printf("  %s : %.0f ms en %d étapes, la plus longue %.1f ms%s\n", noms[q], maintenant() - t0, etapes, pire, o.appris ? ", souffle appris" : "");
    }
    free(s);
}

int main(int argc, char **argv)
{
    voir = argc > 1 && !strcmp(argv[1], "voir");
    if (argc > 1 && atoi(argv[1]) > 0)
        graines = atoi(argv[1]);
    static const struct
    {
        const char *nom;
        void (*essai)(void);
    } PARTIES[] = {
        { "nettoyer", essai_nettoyer },
        { "silence", essai_silence },
        { "attaque", essai_attaque },
        { "grave", essai_grave },
        { "sans", essai_sans },
        { "etaler", essai_etaler },
        { "soeurs", essai_soeurs },
        { "cycles", essai_cycles },
        { "glisse", essai_glisse },
        { "octave", essai_octave },
        { "creux", essai_creux },
        { "bruit", essai_bruit },
        { "refus", essai_refus },
        { "hasard", essai_hasard },
        { "cout", essai_cout },
    };
    for (size_t i = 0; i < sizeof PARTIES / sizeof *PARTIES; i++)
        if (argc < 3 || !strcmp(argv[2], PARTIES[i].nom))
        {
            graine = 1;     // une partie seule fait ce qu'elle fait avec les autres
            PARTIES[i].essai();
        }
    outil_spectre_oublier(&o);
    return banc_bilan("outils_spectre");
}
