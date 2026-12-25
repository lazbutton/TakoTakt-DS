// TakoTakt Lab, essais : les outils du temps (modele/outils_temps.h).
//
//   make outils_temps && ./outils_temps          les vérifications
//   ./outils_temps voir                          et les chiffres
//   ./outils_temps 500                           autant de graines au hasard (40 sinon)
//   ./outils_temps voir tempo                    une seule partie (sinus, accord, coups, transposer,
//                                                voix, accorder, tempo, caler, frequence, refus, hasard)
//
// Tout se juge à l'échantillon ou au spectre, sur des sons dont on sait tout :
// des sinus, des clics, un rythme, une voix de synthèse (ses formants sont une
// formule : on compare chaque harmonique à ce qu'elle doit valoir).

#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "banc.h"
#include "modele/outils_temps.h"

static bool voir;
static int graines = 40;
static uint32_t graine = 1;
static outil_temps_t o;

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

static double db(double x) { return 20.0 * log10(x + 1e-12); }
static double en_centiemes(double f, double voulue) { return 1200.0 * log2(f / voulue); }

// Un son à sa taille exacte : AddressSanitizer voit ce qui en sort.
static int16_t *son_neuf(uint32_t nb) { return calloc(nb, sizeof(int16_t)); }

static int16_t *sinus(uint32_t nb, double freq, double f, double force)
{
    int16_t *s = son_neuf(nb);
    for (uint32_t i = 0; i < nb; i++)
        s[i] = (int16_t)lrint(force * 32767.0 * sin(2.0 * M_PI * f * i / freq));
    return s;
}

// Le résultat de l'outil lancé ; le son donné est rendu.
static int16_t *finir(bool parti, int16_t *donne, uint32_t *nb)
{
    free(donne);        // l'outil en a pris une copie
    VERIFIER(parti, "l'outil ne part pas : %d", o.etat);
    VERIFIER(outil_temps_finir(&o) && o.avance == 100, "l'outil ne finit pas : état %d", o.etat);
    *nb = 0;
    int16_t *s = outil_temps_prendre(&o, nb);
    VERIFIER(s != NULL, "rien n'en sort");
    if (!s)
        s = son_neuf(1);
    return s;
}

// La force et la phase d'une fréquence dans [de, de + nb[, sous une fenêtre de Hann.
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

// La fréquence exacte près de f : ce que tourne la phase d'un bout à l'autre.
static double frequence(const int16_t *s, uint32_t de, uint32_t nb, double freq, double f)
{
    for (int tour = 0; tour < 4; tour++)
    {
        double a, b;
        uint32_t part = tour < 2 ? nb / 8 : nb / 2, pas = tour < 2 ? nb / 16 : nb / 2;
        raie(s, de, part, freq, f, &a);
        raie(s, de + pas, part, freq, f, &b);
        f += remainder(b - a, 2.0 * M_PI) / (2.0 * M_PI) * freq / pas;
    }
    return f;
}

// Ce qui reste quand on ôte la fréquence f (décibels sous elle), par tranches de 100 ms.
static double salete(const int16_t *s, uint32_t de, uint32_t nb, double freq, double f)
{
    uint32_t n = (uint32_t)(freq / 10);
    double pire = -200.0;
    for (uint32_t t = de; t + n <= de + nb; t += n)
    {
        double phase, a = raie(s, t, n, freq, f, &phase), reste = 0.0;
        for (uint32_t i = 0; i < n; i++)
        {
            double h = 0.5 - 0.5 * cos(2.0 * M_PI * (i + 0.5) / n);
            double v = (s[t + i] / 32767.0 - a * cos(2.0 * M_PI * f * (t + i) / freq + phase)) * h;
            reste += v * v;
        }
        double d = db(sqrt(reste / n * 16.0 / 3.0 / 2.0)) - db(a / sqrt(2.0)) - 3.0;
        if (d > pire)
            pire = d;
    }
    return pire;
}

static double efficace(const int16_t *s, uint32_t de, uint32_t a)
{
    double e = 0.0;
    for (uint32_t i = de; i < a; i++)
        e += s[i] / 32767.0 * (s[i] / 32767.0);
    return a > de ? sqrt(e / (a - de)) : 0.0;
}

static const double FREQS[2] = { 16364.0, 32728.0 };

// ---------------------------------------------------------------------------

static void essai_etirer_sinus(void)
{
    banc_titre("étirer : un sinus garde sa fréquence, son niveau, et prend la durée voulue");
    static const double notes[] = { 55.0, 110.0, 261.63, 440.0, 1760.0, 5000.0 };
    static const float parts[] = { 50.0f, 73.0f, 99.0f, 150.0f, 200.0f };
    double pire_c = 0, pire_s = -200, pire_n = 0;
    for (int f = 0; f < 2; f++)
        for (int n = 0; n < 6; n++)
            for (int p = 0; p < 5; p++)
            {
                double freq = FREQS[f];
                uint32_t nb = (uint32_t)(1.5 * freq) + 7, nb2;
                int16_t *s = sinus(nb, freq, notes[n], 0.5);
                s = finir(outil_etirer(&o, s, nb, freq, parts[p]), s, &nb2);
                VERIFIER(nb2 == (uint32_t)floor(nb * (double)parts[p] / 100.0 + 0.5), "%u trames pour %u à %.0f %%", nb2, nb, parts[p]);
                double c = en_centiemes(frequence(s, 0, nb2, freq, notes[n]), notes[n]);
                double sale = salete(s, 0, nb2, freq, notes[n]);
                double niveau = db(efficace(s, 0, nb2)) - db(0.5 / sqrt(2.0));
                // Les bouts aussi : une boucle ne doit pas y baisser.
                uint32_t bout = (uint32_t)(freq * 0.02);
                double fin = db(efficace(s, nb2 - bout, nb2)) - db(0.5 / sqrt(2.0));
                double debut = db(efficace(s, 0, bout)) - db(0.5 / sqrt(2.0));
                VERIFIER(fabs(c) < 1.0, "%.0f Hz à %.0f %% : %.2f centièmes", notes[n], parts[p], c);
                VERIFIER(fabs(niveau) < 0.3, "%.0f Hz à %.0f %% : niveau %.2f dB", notes[n], parts[p], niveau);
                VERIFIER(sale < -45.0, "%.0f Hz à %.0f %% : du bruit à %.1f dB", notes[n], parts[p], sale);
                VERIFIER(fabs(fin) < 1.5 && fabs(debut) < 1.5, "%.0f Hz à %.0f %% : les bouts à %.2f et %.2f dB", notes[n], parts[p],
                         debut, fin);
                pire_c = fmax(pire_c, fabs(c));
                pire_s = fmax(pire_s, sale);
                pire_n = fmax(pire_n, fabs(niveau));
                free(s);
            }
    DIRE("  au pire : %.4f centième, %.2f dB de niveau, le reste à %.0f dB\n", pire_c, pire_n, pire_s);
}

// Un accord de sinus, étiré : chaque note à sa fréquence et à son niveau.
static void essai_etirer_accord(void)
{
    banc_titre("étirer : un accord garde chacune de ses notes");
    static const double notes[] = { 130.81, 155.56, 196.0, 261.63, 392.0, 523.25 };
    static const float parts[] = { 60.0f, 150.0f, 200.0f };
    for (int f = 0; f < 2; f++)
        for (int p = 0; p < 3; p++)
        {
            double freq = FREQS[f], pire = 0.0, pire_c = 0.0;
            uint32_t nb = (uint32_t)(3.0 * freq), nb2;
            int16_t *s = son_neuf(nb);
            for (uint32_t i = 0; i < nb; i++)
            {
                double v = 0.0;
                for (int n = 0; n < 6; n++)
                    v += 0.12 * sin(2.0 * M_PI * notes[n] * i / freq + n);
                s[i] = (int16_t)lrint(32767.0 * v);
            }
            s = finir(outil_etirer(&o, s, nb, freq, parts[p]), s, &nb2);
            double tout = 0.0;
            for (int n = 0; n < 6; n++)
            {
                double a = raie(s, 0, nb2, freq, notes[n], NULL);
                pire = fmax(pire, fabs(db(a / 0.12)));
                pire_c = fmax(pire_c, fabs(en_centiemes(frequence(s, 0, nb2, freq, notes[n]), notes[n])));
                tout += a * a / 2.0;
            }
            double e = efficace(s, 0, nb2);
            DIRE("  %.0f Hz, %.0f %% : au pire %.2f dB, %.2f centième ; hors des notes %.1f dB\n", freq, parts[p], pire, pire_c,
                 10.0 * log10(fmax(1e-9, 1.0 - tout / (e * e))));
            VERIFIER(pire < 1.5 && pire_c < 3.0, "%.0f %% : une note à %.2f dB, %.2f centièmes", parts[p], pire, pire_c);
            free(s);
        }
}

// ---------------------------------------------------------------------------
// Des coups

// Un coup de caisse claire : du bruit et un corps, qui s'éteignent.
static void coup(double *x, uint32_t nb, double freq, double t, double force, double corps, double duree)
{
    uint32_t de = (uint32_t)lround(t * freq);
    for (uint32_t i = de; i < nb && i < de + (uint32_t)(6.0 * duree * freq); i++)
    {
        double s = (i - de) / freq;
        x[i] += force * exp(-s / duree) * (0.5 * (2.0 * hasard() - 1.0) + 0.5 * cos(2.0 * M_PI * corps * s));
    }
}

static int16_t *en_16_bits(double *x, uint32_t nb)
{
    int16_t *s = son_neuf(nb);
    double haut = 1.0;
    for (uint32_t i = 0; i < nb; i++)
        haut = fmax(haut, fabs(x[i]));
    for (uint32_t i = 0; i < nb; i++)
        s[i] = (int16_t)lrint(32767.0 * x[i] / haut);
    free(x);
    return s;
}

static void essai_etirer_coups(void)
{
    banc_titre("étirer : chaque coup reste net, à sa place, sans écho avant lui");
    static const float parts[] = { 50.0f, 80.0f, 125.0f, 200.0f };
    for (int f = 0; f < 2; f++)
        for (int p = 0; p < 4; p++)
        {
            double freq = FREQS[f], r = parts[p] / 100.0, pire = 0.0, avant = -200.0, pareil = 1.0;
            uint32_t nb = (uint32_t)(2.0 * freq), nb2;
            double *x = calloc(nb, sizeof(double));
            for (int k = 0; k < 8; k++)
                coup(x, nb, freq, 0.25 * k, 0.6 + 0.3 * (k & 1), 190.0, 0.03);
            int16_t *s = en_16_bits(x, nb), *source = son_neuf(nb);
            memcpy(source, s, nb * sizeof *s);
            s = finir(outil_etirer(&o, s, nb, freq, parts[p]), s, &nb2);
            for (int k = 1; k < 8; k++)
            {
                int64_t voulu = llround(0.25 * k * r * freq), la = voulu - (int64_t)(0.05 * freq);
                while (la < voulu + (int64_t)(0.05 * freq) && abs(s[la]) < 6000)
                    la++;
                int64_t depuis = llround(0.25 * k * freq);
                while (abs(source[depuis]) < 6000)
                    depuis++;
                pire = fmax(pire, fabs(1000.0 * (la - voulu - (depuis - llround(0.25 * k * freq))) / freq));
                uint32_t ms5 = (uint32_t)(0.005 * freq);
                avant = fmax(avant, db(efficace(s, (uint32_t)voulu - 3 * ms5, (uint32_t)voulu - ms5 / 5) /
                                       efficace(s, (uint32_t)voulu, (uint32_t)voulu + 2 * ms5)));
                // Les 20 premières ms : les mêmes échantillons.
                double mieux = 0.0;     // la place d'un coup s'arrondit à la trame
                for (int decale = -1; decale <= 1; decale++)
                {
                    double xy = 0, xx = 0, yy = 0;
                    for (int64_t i = 0; i < (int64_t)(0.02 * freq); i++)
                    {
                        double a = source[llround(0.25 * k * freq) + i], b = s[voulu + decale + i];
                        xy += a * b;
                        xx += a * a;
                        yy += b * b;
                    }
                    mieux = fmax(mieux, xy / sqrt(xx * yy));
                }
                pareil = fmin(pareil, mieux);
            }
            DIRE("  %.0f Hz, %.0f %% : à %.2f ms près, %.0f dB juste avant, ressemblance %.4f\n", freq, parts[p], pire, avant, pareil);
            VERIFIER(pire < 0.5, "%.0f %% : un coup à %.2f ms de sa place", parts[p], pire);
            VERIFIER(avant < -24.0, "%.0f %% : un écho avant un coup, à %.0f dB", parts[p], avant);
            VERIFIER(pareil > 0.99, "%.0f %% : un coup abîmé (ressemblance %.3f)", parts[p], pareil);
            free(s);
            free(source);
        }
}

// ---------------------------------------------------------------------------
// Transposer

static void essai_transposer_sinus(void)
{
    banc_titre("transposer : la fréquence voulue, la durée et le niveau gardés");
    static const int cents[] = { -1200, -700, -37, 50, 400, 1200 };
    double pire_c = 0, pire_n = 0, pire_s = -200;
    for (int f = 0; f < 2; f++)
        for (int t = 0; t < 2; t++)
            for (int c = 0; c < 6; c++)
                for (double note = 110.0; note < 2000.0; note *= 4.0)
                {
                    double freq = FREQS[f], voulue = note * exp2(cents[c] / 1200.0);
                    uint32_t nb = (uint32_t)(1.3 * freq) + 3, nb2;
                    int16_t *s = sinus(nb, freq, note, 0.5);
                    s = finir(outil_transposer(&o, s, nb, freq, cents[c], t), s, &nb2);
                    VERIFIER(nb2 == nb, "%u trames pour %u", nb2, nb);
                    double e = en_centiemes(frequence(s, 0, nb2, freq, voulue), voulue);
                    double niveau = db(efficace(s, 0, nb2)) - db(0.5 / sqrt(2.0));
                    double sale = salete(s, 0, nb2, freq, voulue);
                    VERIFIER(fabs(e) < 1.0, "%.0f Hz de %d : à %.2f centièmes", note, cents[c], e);
                    VERIFIER(fabs(niveau) < 0.5, "%.0f Hz de %d : niveau %.2f dB", note, cents[c], niveau);
                    VERIFIER(sale < (t ? -30.0 : -45.0), "%.0f Hz de %d, timbre %d : du bruit à %.1f dB", note, cents[c], t, sale);
                    pire_c = fmax(pire_c, fabs(e));
                    pire_n = fmax(pire_n, fabs(niveau));
                    pire_s = fmax(pire_s, sale);
                    free(s);
                }
    DIRE("  au pire : %.4f centième, %.2f dB de niveau, le reste à %.0f dB\n", pire_c, pire_n, pire_s);
}

// Une voix de synthèse : les harmoniques d'une note, à travers trois formants.
static double formants(double f)
{
    static const double F[3] = { 700.0, 1220.0, 2600.0 }, B[3] = { 110.0, 120.0, 160.0 };
    double h = 1.0;
    for (int i = 0; i < 3; i++)
    {
        double a = F[i] * F[i] - f * f, b = B[i] * f;
        h *= F[i] * F[i] / sqrt(a * a + b * b);
    }
    return h * 100.0 / (f + 100.0);
}

static int16_t *voix(uint32_t nb, double freq, double note, double vibrato)
{
    double *x = calloc(nb, sizeof(double)), phase = 0.0;
    for (uint32_t i = 0; i < nb; i++)
    {
        double f = note * exp2(vibrato * sin(2.0 * M_PI * 5.5 * i / freq) / 1200.0);
        phase += 2.0 * M_PI * f / freq;
        for (int k = 1; k * f < 0.45 * freq && k * f < 6000.0; k++)
            x[i] += 0.12 * formants(k * f) * cos(k * phase + 0.3 * k * k);
    }
    double haut = 0.0;
    for (uint32_t i = 0; i < nb; i++)
        haut = fmax(haut, fabs(x[i]));
    for (uint32_t i = 0; i < nb; i++)
        x[i] *= 0.7 / haut;
    return en_16_bits(x, nb);
}

// L'écart (efficace, en dB, au niveau près) entre les harmoniques de « note »
// et la courbe des formants, lue à f × decale (1 : les formants n'ont pas bougé).
static double ecart_formants(const int16_t *s, uint32_t nb, double freq, double note, double decale)
{
    double d[64], poids[64], somme = 0.0, total = 0.0, haut = 0.0;
    int n = 0;
    for (int k = 1; k * note < 3500.0 && k * note * decale < 3500.0 && n < 64; k++)
        haut = fmax(haut, formants(k * note * decale));
    for (int k = 1; k * note < 3500.0 && k * note * decale < 3500.0 && n < 64; k++)
    {
        double voulu = formants(k * note * decale);
        if (db(voulu / haut) < -35.0)
            continue;
        d[n] = db(raie(s, nb / 8, nb * 3 / 4, freq, k * note, NULL)) - db(voulu);
        poids[n] = 1.0;
        somme += d[n];
        total += poids[n++];
    }
    double e = 0.0;
    for (int i = 0; i < n; i++)
        e += (d[i] - somme / total) * (d[i] - somme / total);
    return n ? sqrt(e / n) : 99.0;
}

static void essai_voix(void)
{
    banc_titre("une voix garde ses formants, transposée ou accordée");
    static const int cents[] = { -700, -400, 300, 500, 800, 1200 };
    static const double notes[] = { 110.0, 147.0, 220.0 };
    double pire[2] = { 0, 0 }, pire_c[2] = { 0, 0 }, somme[3] = { 0 };
    for (int f = 0; f < 2; f++)
        for (int n = f ? 1 : 0; n < (f ? 2 : 3); n++)    // à 32 kHz, une seule
            for (int c = 0; c < 6; c++)
            {
                double ecarts[3] = { 0 };
                for (int q = 0; q < 3; q++)      // accorder, transposer avec le timbre, sans
                {
                    double freq = FREQS[f], voulue = notes[n] * exp2(cents[c] / 1200.0);
                    uint32_t nb = (uint32_t)(1.2 * freq), nb2;
                    int16_t *s = voix(nb, freq, notes[n], 0.0);
                    double depart = ecart_formants(s, nb, freq, notes[n], 1.0);
                    VERIFIER(depart < 0.5, "la voix d'essai ne suit pas sa formule : %.2f dB", depart);
                    double avant = efficace(s, nb / 4, nb / 2);
                    s = finir(q ? outil_transposer(&o, s, nb, freq, cents[c], q == 1) : outil_accorder(&o, s, nb, freq, 100.0f, cents[c]),
                              s, &nb2);
                    VERIFIER(nb2 == nb, "%u trames pour %u", nb2, nb);
                    double e = ecart_formants(s, nb, freq, voulue, 1.0);
                    ecarts[q] = e;
                    if (q == 2)
                    {
                        // Sans garder le timbre, ils partent avec la note : la mesure les voit bouger.
                        double suivi = ecart_formants(s, nb, freq, voulue, notes[n] / voulue);
                        VERIFIER(suivi < 1.0 && e > 3.0, "%.0f Hz de %d sans le timbre : %.1f dB de la bande, %.1f des formants",
                                 notes[n], cents[c], suivi, e);
                        free(s);
                        continue;
                    }
                    double juste = en_centiemes(frequence(s, nb / 8, nb * 3 / 4, freq, voulue), voulue);
                    double niveau = db(efficace(s, nb / 4, nb / 2) / o.gain / avant);
                    DIRE("  %s %.0f Hz, note %.0f de %+5d : formants à %.1f dB, %.2f centième, niveau %+.1f dB\n",
                         q ? "transposer" : "accorder  ", freq, notes[n], cents[c], e, juste, niveau);
                    VERIFIER(e < (q ? 5.5 : 4.0), "%s, %.0f Hz de %d : formants à %.1f dB près", q ? "transposer" : "accorder", notes[n], cents[c], e);
                    VERIFIER(fabs(juste) < 2.0, "%s, %.0f Hz de %d : à %.2f centièmes", q ? "transposer" : "accorder", notes[n],
                             cents[c], juste);
                    VERIFIER(fabs(niveau) < 3.0, "%s, %.0f Hz de %d : niveau %.1f dB", q ? "transposer" : "accorder", notes[n],
                             cents[c], niveau);
                    pire[q] = fmax(pire[q], e);
                    pire_c[q] = fmax(pire_c[q], fabs(juste));
                    free(s);
                }
                somme[0] += ecarts[0] / 24;
                somme[1] += ecarts[1] / 24;
                somme[2] += ecarts[2] / 24;
                VERIFIER(ecarts[0] < 0.75 * ecarts[2] && ecarts[1] < 0.75 * ecarts[2], "%.0f Hz de %d : %.1f et %.1f dB contre %.1f sans rien garder",
                         notes[n], cents[c], ecarts[0], ecarts[1], ecarts[2]);
            }
    DIRE("  accorder : %.1f dB en moyenne, %.1f au pire, %.2f centième ; transposer : %.1f, %.1f, %.2f ; sans garder le timbre : %.1f\n",
         somme[0], pire[0], pire_c[0], somme[1], pire[1], pire_c[1], somme[2]);
}

// ---------------------------------------------------------------------------
// Accorder

static void essai_accorder(void)
{
    banc_titre("accorder : rien de changé rend le son lui-même ; étirer garde la note, le vibrato, les souffles");
    for (int f = 0; f < 2; f++)
    {
        double freq = FREQS[f];
        uint32_t nb = (uint32_t)(1.5 * freq), nb2;
        int16_t *s = voix(nb, freq, 160.0, 40.0), *source = son_neuf(nb);
        // Une consonne au milieu : du bruit.
        for (uint32_t i = nb / 2; i < nb / 2 + (uint32_t)(0.1 * freq); i++)
            s[i] = (int16_t)(4000.0 * (2.0 * hasard() - 1.0));
        memcpy(source, s, nb * sizeof *s);
        s = finir(outil_accorder(&o, s, nb, freq, 100.0f, 0), s, &nb2);
        VERIFIER(o.part_note > 80, "la voix n'a de note que sur %d %%", o.part_note);
        double reste = 0.0, tout = 0.0;
        for (uint32_t i = (uint32_t)(0.01 * freq); i < nb - (uint32_t)(0.02 * freq); i++)
        {
            double d = s[i] / o.gain - source[i];
            reste += d * d;
            tout += (double)source[i] * source[i];
        }
        DIRE("  %.0f Hz : rien de changé, à %.0f dB près ; une note sur %d %%\n", freq, 10.0 * log10(reste / tout), o.part_note);
        VERIFIER(reste < tout * 1e-4, "rien de changé, et pourtant %.1f dB d'écart", 10.0 * log10(reste / tout));
        free(s);
        free(source);

        static const float parts[] = { 50.0f, 80.0f, 160.0f, 200.0f };
        for (int p = 0; p < 4; p++)
        {
            s = voix(nb, freq, 140.0, 0.0);
            s = finir(outil_accorder(&o, s, nb, freq, parts[p], 0), s, &nb2);
            VERIFIER(nb2 == (uint32_t)floor(nb * (double)parts[p] / 100.0 + 0.5), "%u trames", nb2);
            double c = en_centiemes(frequence(s, nb2 / 8, nb2 * 3 / 4, freq, 140.0), 140.0), e = ecart_formants(s, nb2, freq, 140.0, 1.0);
            DIRE("  %.0f Hz, %.0f %% : %.2f centième, formants à %.2f dB\n", freq, parts[p], c, e);
            VERIFIER(fabs(c) < 1.0 && e < 1.0, "%.0f %% : %.2f centièmes, formants à %.2f dB", parts[p], c, e);
            free(s);
            // Un sinus aussi.
            s = sinus(nb, freq, 440.0, 0.5);
            s = finir(outil_accorder(&o, s, nb, freq, parts[p], 0), s, &nb2);
            c = en_centiemes(frequence(s, nb2 / 8, nb2 * 3 / 4, freq, 440.0), 440.0);
            VERIFIER(fabs(c) < 1.0, "un sinus à %.0f %% : %.2f centièmes", parts[p], c);
            free(s);
        }
    }

    // Une note qui bouge, une octave d'écart : pas de saut, la part à note le dit ;
    // du bruit : pas de note.
    uint32_t nb = 32728, nb2;
    int16_t *s = son_neuf(nb);
    for (uint32_t i = 0; i < nb; i++)
        s[i] = (int16_t)(16000.0 * (2.0 * hasard() - 1.0));
    double avant = efficace(s, 0, nb);
    s = finir(outil_accorder(&o, s, nb, 32728.0, 200.0f, 0), s, &nb2);
    double niveau = db(efficace(s, 0, nb2) / o.gain / avant);
    DIRE("  du bruit : une note sur %d %%, niveau %+.1f dB\n", o.part_note, niveau);
    VERIFIER(o.part_note < 10, "du bruit aurait une note sur %d %%", o.part_note);
    VERIFIER(fabs(niveau) < 2.0, "du bruit étiré : niveau %.1f dB", niveau);
    free(s);
}

// ---------------------------------------------------------------------------
// Le tempo

static int16_t *clics(double bpm, double secondes, double freq, double depart, uint32_t *nb)
{
    *nb = (uint32_t)lround(secondes * freq);
    int16_t *s = son_neuf(*nb);
    for (double t = depart; t < secondes; t += 60.0 / bpm)
        for (uint32_t i = 0; i < (uint32_t)(0.003 * freq); i++)
        {
            uint32_t j = (uint32_t)lround(t * freq) + i;
            if (j < *nb)
                s[j] = (int16_t)(26000.0 * exp(-(double)i / (0.0008 * freq)) * (i & 1 ? -1 : 1));
        }
    return s;
}

// Un rythme : grosse caisse à chaque temps, caisse claire aux 2 et 4, charley
// aux croches, quelques doubles croches ; du souffle, et une main humaine.
static bool casse;      // un rythme cassé : la grosse caisse n'est plus sur chaque temps
static int16_t *rythme(double bpm, int temps, double reste, double freq, double jeu, uint32_t *nb)
{
    double T = 60.0 / bpm;
    *nb = (uint32_t)lround((temps * T + reste) * freq);
    double *x = calloc(*nb, sizeof(double));
    for (int k = 0; k < temps * 4; k++)
    {
        double t = fmax(0.0, k * T / 4.0 + (k ? jeu * (2.0 * hasard() - 1.0) : 0.0));
        if (casse ? k % 16 == 0 || k % 16 == 6 : k % 4 == 0)
            coup(x, *nb, freq, t, 0.8, 55.0, 0.09);
        if (k % 8 == 4)
            coup(x, *nb, freq, t, 0.6, 190.0, 0.05);
        if (k % 2 == 0)
            coup(x, *nb, freq, t, 0.2, 5000.0, 0.012);
        if (k % 16 == 7 || k % 16 == 10)
            coup(x, *nb, freq, t, 0.35, 60.0, 0.05);
    }
    for (uint32_t i = 0; i < *nb; i++)
        x[i] += 0.002 * (2.0 * hasard() - 1.0);
    return en_16_bits(x, *nb);
}

static void essai_tempo(void)
{
    banc_titre("le tempo : une suite de clics à 120, retrouvée à ± 0,5");
    uint32_t nb;
    double pire = 0.0;
    for (int f = 0; f < 2; f++)
        for (double s = 2.0; s < 9.0; s += 1.7)
            for (double depart = 0.0; depart < 0.5; depart += 0.13)
            {
                int16_t *x = clics(120.0, s, FREQS[f], depart, &nb);
                VERIFIER(outil_tempo(&o, x, nb, FREQS[f]) && outil_temps_finir(&o), "le tempo ne part pas");
                free(x);
                VERIFIER(o.boucle.trouve && fabsf(o.boucle.bpm - 120.0f) < 0.05f, "%.1f s, départ %.2f : %.2f (trouvé %d, confiance %d)",
                         s, depart, o.boucle.bpm, o.boucle.trouve, o.boucle.confiance);
                VERIFIER(o.boucle.entiere || fabs(o.boucle.debut / FREQS[f] - depart) < 0.005, "%.1f s : premier temps à %.3f s, pas %.3f",
                         s, o.boucle.debut / FREQS[f], depart);
                VERIFIER(o.boucle.fin <= nb && o.boucle.debut < o.boucle.fin, "la boucle sort de la prise");
                VERIFIER(outil_temps_prendre(&o, NULL) == NULL, "le tempo ne rend pas de son");
                pire = fmax(pire, fabs(o.boucle.bpm - 120.0));
            }
    DIRE("  au pire à %.3f\n", pire);

    banc_titre("le tempo : des rythmes de 70 à 200, à la main, avec du souffle");
    int octaves = 0;
    static const double bpms[] = { 70, 84.5, 97.3, 110, 120, 128, 140, 155, 174, 180, 200 };
    for (int f = 0; f < 2; f++)
        for (int b = 0; b < 11; b++)
            for (int temps = 4; temps <= 16; temps *= 2)
                for (int bout = 0; bout < 2; bout++)
                {
                    int16_t *x = rythme(bpms[b], temps, bout ? 0.31 * 60.0 / bpms[b] : 0.0, FREQS[f], 0.004, &nb);
                    VERIFIER(outil_tempo(&o, x, nb, FREQS[f]) && outil_temps_finir(&o), "le tempo ne part pas");
                    free(x);
                    const temps_boucle_t *t = &o.boucle;
                    double rapport = t->bpm / bpms[b], octave = exp2(round(log2(rapport)));
                    DIRE("  %.0f Hz, %5.1f, %2d temps%s : %.2f, %d temps, confiance %d%s%s\n", FREQS[f], bpms[b], temps,
                         bout ? " et un bout" : "", t->bpm, t->temps, t->confiance, t->entiere ? ", entière" : "",
                         octave != 1.0 ? " <- à l'octave" : "");
                    VERIFIER(t->trouve && fabs(rapport / octave - 1.0) < (temps > 4 ? 0.004 : 0.01), "%.1f, %d temps : %.2f", bpms[b], temps, t->bpm);
                    octaves += octave != 1.0;
                    if (octave == 1.0)
                        VERIFIER(t->temps == temps && t->entiere == !bout, "%.1f, %d temps (bout %d) : %d temps, entière %d", bpms[b],
                                 temps, bout, t->temps, t->entiere);
                }
    DIRE("  comptés au double ou à la moitié : %d sur 132\n", octaves);
    // Mesuré sur 40 graines : 3,5 % (200 ou 70, une seule mesure).
    VERIFIER(octaves <= 10, "%d rythmes sur 132 comptés au double ou à la moitié", octaves);

    banc_titre("le tempo : des rythmes cassés, juste ou à l'octave");
    int rates = 0;
    octaves = 0;
    casse = true;
    for (int b = 0; b < 11; b++)
        for (int temps = 8; temps <= 32; temps *= 2)
        {
            int16_t *x = rythme(bpms[b], temps, 0.0, 16364.0, 0.004, &nb);
            VERIFIER(outil_tempo(&o, x, nb, 16364.0) && outil_temps_finir(&o), "le tempo ne part pas");
            free(x);
            double rapport = o.boucle.bpm / bpms[b], octave = exp2(round(log2(rapport)));
            octaves += octave != 1.0;
            rates += !o.boucle.trouve || fabs(rapport / octave - 1.0) > 0.01;
        }
    casse = false;
    DIRE("  comptés au double ou à la moitié : %d sur 33 ; un autre tempo : %d\n", octaves, rates);
    VERIFIER(rates == 0, "%d rythmes cassés sur 33 à un autre tempo", rates);

    banc_titre("le tempo : une nappe, du bruit n'en ont pas");
    int faux = 0;
    for (int g = 0; g < 12; g++)
    {
        uint32_t n = (uint32_t)((2.0 + g * 0.5) * 16364);
        int16_t *x = g & 1 ? son_neuf(n) : voix(n, 16364.0, 100.0 + 20.0 * g, 20.0);
        for (uint32_t i = 0; i < n && (g & 1); i++)
            x[i] = (int16_t)(16000.0 * (2.0 * hasard() - 1.0));
        VERIFIER(outil_tempo(&o, x, n, 16364.0) && outil_temps_finir(&o), "le tempo ne part pas");
        free(x);
        faux += o.boucle.trouve;
        VERIFIER(o.boucle.temps >= 1 && o.boucle.bpm >= 85.0f && o.boucle.bpm < 171.0f, "la proposition : %d temps à %.1f",
                 o.boucle.temps, o.boucle.bpm);
    }
    VERIFIER(faux == 0, "%d tempos sur 12 sons qui n'en ont pas", faux);
}

static void essai_caler(void)
{
    banc_titre("caler : une boucle de 97,3 mise à 140 tombe sur ses temps");
    for (int f = 0; f < 2; f++)
        for (int k = 0; k < 2; k++)
        {
            double freq = FREQS[f];
            float vers = k ? 140.0f : 75.0f;
            uint32_t nb, nb2;
            int16_t *s = rythme(97.3, 8, 0.2, freq, 0.0, &nb);
            VERIFIER(outil_tempo(&o, s, nb, freq) && outil_temps_finir(&o), "le tempo ne part pas");
            temps_boucle_t b = o.boucle;
            int16_t *boucle = son_neuf(b.fin - b.debut);
            memcpy(boucle, s + b.debut, (b.fin - b.debut) * sizeof *s);
            free(s);
            s = finir(outil_caler(&o, boucle, b.fin - b.debut, freq, b.temps, vers), boucle, &nb2);
            VERIFIER(nb2 == temps_trames(b.temps, vers, freq) && nb2 == (uint32_t)lround(b.temps * 60.0 / vers * freq),
                     "%u trames pour %d temps à %.0f", nb2, b.temps, vers);
            VERIFIER(outil_tempo(&o, s, nb2, freq) && outil_temps_finir(&o), "le tempo ne repart pas");
            VERIFIER(o.boucle.entiere && o.boucle.temps == 8 && fabsf(o.boucle.bpm - vers) < 0.5f, "retrouvée à %.2f, %d temps, entière %d",
                     o.boucle.bpm, o.boucle.temps, o.boucle.entiere);
            DIRE("  vers %.0f : retrouvée à %.2f, %d temps\n", vers, o.boucle.bpm, o.boucle.temps);
            free(s);
        }
}

// ---------------------------------------------------------------------------
// Rééchantillonner

static void essai_reechantillonner(void)
{
    banc_titre("rééchantillonner : la même note, le même niveau, rien de replié");
    static const double de[] = { 44100, 48000, 22050, 96000, 16364, 32728, 8000 };
    double pire_c = 0, pire_n = 0, pire_s = -200, pire_r = -200;
    for (int d = 0; d < 7; d++)
        for (int v = 0; v < 2; v++)
        {
            double vers = FREQS[v], basse = fmin(de[d], vers);
            uint32_t nb = (uint32_t)(0.8 * de[d]), nb2;
            static const double parts[] = { 0.02, 0.2, 0.41 };
            for (int p = 0; p < 3; p++)
            {
                double f = parts[p] * basse;
                int16_t *s = sinus(nb, de[d], f, 0.7);
                s = finir(outil_reechantillonner(&o, s, nb, de[d], vers), s, &nb2);
                VERIFIER(nb2 == (uint32_t)floor(nb * vers / de[d] + 0.5), "%u trames", nb2);
                uint32_t bord = (uint32_t)(0.02 * vers), n = nb2 - 2 * bord;
                double c = en_centiemes(frequence(s, bord, n, vers, f), f), niveau = db(raie(s, bord, n, vers, f, NULL) / 0.7 / o.gain);
                double sale = salete(s, bord, n, vers, f);
                pire_c = fmax(pire_c, fabs(c));
                pire_n = fmax(pire_n, fabs(niveau));
                pire_s = fmax(pire_s, sale);
                VERIFIER(fabs(c) < 0.1 && fabs(niveau) < 0.1 && sale < -70.0, "%.0f vers %.0f, %.0f Hz : %.3f centième, %.2f dB, %.0f dB de reste",
                         de[d], vers, f, c, niveau, sale);
                free(s);
            }
            // Au-dessus de ce que la nouvelle fréquence peut porter : du silence.
            if (vers < de[d])
            {
                double f = fmin(0.49 * de[d], 0.53 * vers + 0.2 * (de[d] - vers));
                int16_t *s = sinus(nb, de[d], f, 0.7);
                s = finir(outil_reechantillonner(&o, s, nb, de[d], vers), s, &nb2);
                uint32_t bord = (uint32_t)(0.02 * vers);
                double r = db(efficace(s, bord, nb2 - bord) / (0.7 / sqrt(2.0)));
                pire_r = fmax(pire_r, r);
                VERIFIER(r < -70.0, "%.0f vers %.0f : %.0f Hz s'y replie à %.0f dB", de[d], vers, f, r);
                free(s);
            }
        }
    DIRE("  au pire : %.4f centième, %.3f dB, le reste à %.0f dB, le repli à %.0f dB\n", pire_c, pire_n, pire_s, pire_r);

    // Un tout petit son passe aussi ; un son à fond ne déborde pas.
    uint32_t nb2;
    int16_t *s = son_neuf(3);
    s[1] = 32767;
    s = finir(outil_reechantillonner(&o, s, 3, 44100.0, 16364.0), s, &nb2);
    VERIFIER(nb2 == 1, "3 trames en font %u", nb2);
    free(s);
    s = son_neuf(4000);
    for (int i = 0; i < 4000; i++)
        s[i] = (i / 37) & 1 ? 32767 : -32768;
    s = finir(outil_reechantillonner(&o, s, 4000, 44100.0, 32728.0), s, &nb2);
    VERIFIER(o.gain < 1.0f && o.gain > 0.7f, "un carré à fond : gain %.2f", o.gain);
    free(s);
}

// ---------------------------------------------------------------------------
// Les refus, les étapes, le hasard

static void essai_refus(void)
{
    banc_titre("les refus");
    int16_t *s = sinus(16364, 16364.0, 440.0, 0.5);
    uint32_t nb = 16364;
#define REFUS(appel, voulu) VERIFIER(!(appel) && o.etat == (voulu) && !outil_temps_avancer(&o) && !outil_temps_prendre(&o, NULL), "%s : %d", #appel, o.etat)
    REFUS(outil_etirer(&o, s, nb, 16364.0, 49.0f), TEMPS_HORS_BORNES);
    REFUS(outil_etirer(&o, s, nb, 16364.0, 201.0f), TEMPS_HORS_BORNES);
    REFUS(outil_etirer(&o, s, nb, 16364.0, NAN), TEMPS_HORS_BORNES);
    REFUS(outil_etirer(&o, s, nb, 0.0, 150.0f), TEMPS_HORS_BORNES);
    REFUS(outil_etirer(&o, s, 1000, 16364.0, 150.0f), TEMPS_TROP_COURT);
    REFUS(outil_etirer(&o, s, 0, 16364.0, 150.0f), TEMPS_TROP_COURT);
    REFUS(outil_etirer(&o, s, TEMPS_TRAMES_MAX + 1, 16364.0, 50.0f), TEMPS_TROP_LONG);
    REFUS(outil_etirer(&o, s, TEMPS_TRAMES_MAX / 2 + 9, 16364.0, 200.0f), TEMPS_TROP_LONG);
    REFUS(outil_transposer(&o, s, nb, 16364.0, 1201, true), TEMPS_HORS_BORNES);
    REFUS(outil_accorder(&o, s, nb, 16364.0, 100.0f, -1201), TEMPS_HORS_BORNES);
    REFUS(outil_accorder(&o, s, nb, 16364.0, 20.0f, 0), TEMPS_HORS_BORNES);
    REFUS(outil_caler(&o, s, nb, 16364.0, 16, 60.0f), TEMPS_HORS_BORNES);
    REFUS(outil_caler(&o, s, nb, 16364.0, 0, 120.0f), TEMPS_HORS_BORNES);
    REFUS(outil_caler(&o, s, nb, 16364.0, 4, 0.0f), TEMPS_HORS_BORNES);
    REFUS(outil_tempo(&o, s, 100, 16364.0), TEMPS_TROP_COURT);
    REFUS(outil_reechantillonner(&o, s, nb, 16364.0, 100.0), TEMPS_HORS_BORNES);
    REFUS(outil_reechantillonner(&o, s, 0, 16364.0, 32728.0), TEMPS_TROP_COURT);

    banc_titre("par étapes : l'avance monte, un outil abandonné, relancé, pris une fois");
    VERIFIER(outil_transposer(&o, s, nb, 16364.0, 700, true), "l'outil ne part pas");
    int avant = 0, etapes = 0, saut = 0;
    while (outil_temps_avancer(&o))
    {
        VERIFIER(o.etat == TEMPS_EN_COURS && o.avance >= avant && o.avance < 100, "avance %d après %d", o.avance, avant);
        saut = o.avance - avant > saut ? o.avance - avant : saut;
        avant = o.avance;
        etapes++;
    }
    DIRE("  1 s transposée en %d étapes, au plus %d %% d'un coup\n", etapes, saut);
    VERIFIER(etapes > 20 && o.etat == TEMPS_FINI && o.avance == 100, "%d étapes, état %d", etapes, o.etat);
    int16_t *r = outil_temps_prendre(&o, NULL);
    VERIFIER(r && !outil_temps_prendre(&o, NULL), "le résultat se prend une fois");
    free(r);
    VERIFIER(outil_etirer(&o, s, nb, 16364.0, 150.0f) && outil_temps_avancer(&o), "l'outil ne part pas");
    VERIFIER(outil_accorder(&o, s, nb, 16364.0, 150.0f, 0) && outil_temps_avancer(&o) && o.avance < 60, "relancé en route");
    outil_temps_oublier(&o);
    VERIFIER(o.etat == TEMPS_RIEN && !outil_temps_avancer(&o), "oublié");
    // Rien à changer : l'octet près.
    uint32_t nb2;
    VERIFIER(outil_etirer(&o, s, nb, 16364.0, 100.0f) && outil_temps_finir(&o), "100 %%");
    r = outil_temps_prendre(&o, &nb2);
    VERIFIER(r && nb2 == nb && !memcmp(r, s, nb * sizeof *s), "à 100 %%, le son change");
    free(r);
    free(s);
}

static void essai_hasard(void)
{
    banc_titre("au hasard : n'importe quel son, n'importe quel réglage");
    for (int g = 0; g < graines; g++)
    {
        graine = (uint32_t)g * 7919u + 17u;
        snprintf(banc_contexte, sizeof banc_contexte, "au hasard, graine %d", g);
        double freq = hasard() < 0.4 ? 16364.0 : (hasard() < 0.7 ? 32728.0 : 8000.0 + 88000.0 * hasard());
        uint32_t nb = (uint32_t)(freq * (0.0701 + (hasard() < 0.3 ? 0.1 : 1.5) * hasard())) + 1, nb2 = 0;
        int16_t *s = son_neuf(nb);
        int genre = (int)(6.0 * hasard());
        double f = 30.0 * exp2(8.0 * hasard()), phase = 0.0, v = 0.0;
        for (uint32_t i = 0; i < nb; i++)
        {
            phase += f / freq;
            if (hasard() < 3.0 / freq)
                f = 30.0 * exp2(8.0 * hasard());
            switch (genre)
            {
            case 0: v = 2.0 * hasard() - 1.0; break;                            // du bruit
            case 1: v = fmod(phase, 1.0) < 0.5 ? 1.0 : -1.0; break;             // un carré à fond
            case 2: v = hasard() < 8.0 / freq ? 1.0 : 0.95 * v; break;          // des coups
            case 3: v = sin(2.0 * M_PI * phase) * (fmod(phase, 40.0) < 20.0); break;    // des bouts de sinus
            case 4: v = 0.0; break;                                             // du silence
            default: v = i == nb / 2 ? 1.0 : 0.0; break;                        // un clic
            }
            s[i] = (int16_t)(v < 0 ? 32768.0 * v : 32767.0 * v);
        }
        int cents = (int)(2400.0 * hasard()) - 1200;
        float part = 50.0f + 150.0f * (float)hasard();
        for (int q = 0; q < 6; q++)
        {
            bool parti = false;
            uint32_t voulu = 0;
            switch (q)
            {
            case 0: parti = outil_etirer(&o, s, nb, freq, part); voulu = (uint32_t)floor(nb * (double)part / 100.0 + 0.5); break;
            case 1: parti = outil_transposer(&o, s, nb, freq, cents, g & 1); voulu = nb; break;
            case 2: parti = outil_accorder(&o, s, nb, freq, part, cents); voulu = (uint32_t)floor(nb * (double)part / 100.0 + 0.5); break;
            case 3: parti = outil_tempo(&o, s, nb, freq); break;
            case 4: parti = outil_reechantillonner(&o, s, nb, freq, 16364.0); voulu = (uint32_t)floor(nb * 16364.0 / freq + 0.5); break;
            default:
            {
                float bpm = (float)(60.0 * freq / nb / (0.26 + 3.7 * hasard()));
                parti = outil_caler(&o, s, nb, freq, 1, bpm);
                voulu = temps_trames(1, bpm, freq);
            }
            }
            VERIFIER(parti && outil_temps_finir(&o), "outil %d : état %d", q, o.etat);
            VERIFIER(o.gain > 0.15f && o.gain <= 1.0f, "outil %d, genre %d : gain %.3f", q, genre, o.gain);
            if (q == 3)
            {
                VERIFIER(o.boucle.debut < o.boucle.fin && o.boucle.fin <= nb && o.boucle.temps > 0 && isfinite(o.boucle.bpm),
                         "le tempo : %u à %u, %d temps", o.boucle.debut, o.boucle.fin, o.boucle.temps);
                continue;
            }
            int16_t *r = outil_temps_prendre(&o, &nb2);
            VERIFIER(r && nb2 == voulu, "outil %d : %u trames, pas %u", q, nb2, voulu);
            uint32_t bas = 0;
            for (uint32_t i = 0; i < nb2 && r; i++)
                bas += r[i] == -32768;
            VERIFIER(!bas, "outil %d : %u trames hors des bornes", q, bas);
            if (genre == 4 && r)
                VERIFIER(efficace(r, 0, nb2) == 0.0, "outil %d : le silence sonne", q);
            free(r);
        }
        free(s);
    }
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
        { "sinus", essai_etirer_sinus },
        { "accord", essai_etirer_accord },
        { "coups", essai_etirer_coups },
        { "transposer", essai_transposer_sinus },
        { "voix", essai_voix },
        { "accorder", essai_accorder },
        { "tempo", essai_tempo },
        { "caler", essai_caler },
        { "frequence", essai_reechantillonner },
        { "refus", essai_refus },
        { "hasard", essai_hasard },
    };
    for (size_t i = 0; i < sizeof PARTIES / sizeof *PARTIES; i++)
        if (argc < 3 || !strcmp(argv[2], PARTIES[i].nom))
        {
            graine = 1;     // une partie seule fait ce qu'elle fait avec les autres
            PARTIES[i].essai();
        }
    outil_temps_oublier(&o);
    return banc_bilan("outils_temps");
}
