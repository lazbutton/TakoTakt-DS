// TakoTakt DS : les sons de la batterie, calculés d'avance (voir batterie.h).
//
// Les coefficients se calculent en flottants (la DS les émule : une dizaine
// par son), les trames en entiers : les enveloppes en Q30, le reste en Q15.
// Compilé en ARM (« .arm.c ») : en Thumb, chaque produit de 64 bits appelait
// une fonction de bibliothèque (__aeabi_lmul), et le kick le plus long
// prenait 71 ms ; en ARM c'est une instruction (SMULL).

#include <math.h>
#include <stdio.h>

#include "batterie.h"
#include "synthe_interne.h"     // T_SINUS

#define UN_Q30 (1 << 30)

static inline int32_t mul30(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 30);
}

static inline int32_t mul15(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 15);
}

// Par trame, en Q30 : une décroissance de 60 dB en « s » secondes, ou de
// constante de temps « s » (1/e).
static int32_t decroissance(double s)
{
    return (int32_t)(pow(0.001, 1.0 / (s * FREQ_ECH)) * UN_Q30);
}

static int32_t constante(double s)
{
    return (int32_t)(exp(-1.0 / (s * FREQ_ECH)) * UN_Q30);
}

static uint32_t increment(double f)
{
    return (uint32_t)(f / FREQ_ECH * 4294967296.0);
}

// Filtres d'un pôle, Q15 : passe-haut y = a (y + x − x'), passe-bas y += b (x − y).
static int32_t coef_haut(double fc)
{
    return (int32_t)(32768.0 / (1.0 + 2.0 * M_PI * fc / FREQ_ECH));
}

static int32_t coef_bas(double fc)
{
    return (int32_t)(32768.0 * (1.0 - exp(-2.0 * M_PI * fc / FREQ_ECH)));
}

// Le sinus d'une phase de 32 bits, interpolé dans la table, Q15.
static inline int32_t sinus(uint32_t ph)
{
    int i = (int)(ph >> 22);
    int32_t a = T_SINUS[i], b = T_SINUS[(i + 1) & 1023];
    return a + (((b - a) * (int32_t)((ph >> 6) & 0xFFFF)) >> 16);
}

// Jusqu'à −60 dB
static double secondes(int fut, int declin)
{
    double x = declin / 127.0;
    switch (fut)
    {
        case FUT_KICK: return 0.08 * pow(10.0, x);      // 80 à 800 ms
        case FUT_CAISSE: return 0.06 * pow(10.0, x);    // 60 à 600 ms
        default: return 0.025 * pow(24.0, x);           // 25 à 600 ms
    }
}

// Kick : la hauteur d'arrivée ; caisse : le corps ; charley : la coupure.
static double hertz(int fut, int accord)
{
    double x = accord / 127.0;
    switch (fut)
    {
        case FUT_KICK: return 30.0 * pow(4.0, x);       // 30 à 120 Hz
        case FUT_CAISSE: return 120.0 * pow(2.83, x);   // 120 à 340 Hz
        default: return 7000.0 * pow(2.0, (accord - 64) / 127.0);  // 4,9 à 9,9 kHz
    }
}

int batterie_duree_ms(int fut, int declin)
{
    int ms = (int)(secondes(fut, borner(declin, 0, 127)) * 1000.0 + 0.5);
    return ms < BATTERIE_MAX * 1000 / FREQ_ECH ? ms : BATTERIE_MAX * 1000 / FREQ_ECH;
}

void batterie_texte(int fut, int reglage, int valeur, char *buf)
{
    switch (reglage)
    {
        case SON_ACCORD:
        {
            int hz = (int)(hertz(fut, valeur) + 0.5);
            if (hz >= 1000)
                sprintf(buf, "%d,%d kHz", hz / 1000, (hz % 1000) / 100);
            else
                sprintf(buf, "%d Hz", hz);
            break;
        }
        case SON_DECLIN: sprintf(buf, "%d ms", batterie_duree_ms(fut, valeur)); break;
        case SON_TIMBRE: sprintf(buf, "%d %%", valeur * 100 / 127); break;
        default: sprintf(buf, "%d", valeur); break;
    }
}

static void kick(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    // De f × (1 + 9 × Timbre) à f, en 20 ms (constante de temps).
    uint32_t inc = increment(hertz(FUT_KICK, a));
    int32_t sup = (int32_t)(inc * (9.0 * t / 127.0));
    int32_t env = UN_Q30, envp = UN_Q30, rp = constante(0.02);
    uint32_t ph = 0;
    for (int i = 0; i < n; i++)
    {
        dest[i] = (int16_t)mul30(sinus(ph), env);
        ph += inc + (uint32_t)mul30(sup, envp);
        envp = mul30(envp, rp);
        env = mul30(env, r);
        if (attente && (i & 1023) == 1023)
            attente();
    }
}

static void caisse(int a, int t, int n, double s, int32_t r, int16_t *dest, void (*attente)(void))
{
    // Le corps tombe de 60 % en 10 ms et s'éteint deux fois plus vite que
    // le bruit ; le bruit passe entre 1 et 8 kHz.
    uint32_t inc = increment(hertz(FUT_CAISSE, a));
    int32_t sup = (int32_t)(inc * 0.6);
    int32_t env = UN_Q30, envc = UN_Q30, envp = UN_Q30, rp = constante(0.01);
    int32_t rc = decroissance(s * 0.5 > 0.04 ? s * 0.5 : 0.04);
    int32_t gb = (int32_t)(32768.0 * (0.25 + 0.75 * t / 127.0));
    int32_t gc = (int32_t)(32768.0 * (1.0 - 0.7 * t / 127.0));
    int32_t ah = coef_haut(1000.0), bl = coef_bas(8000.0);
    int32_t hp = 0, prec = 0, lp = 0;
    uint32_t ph = 0, hasard = 0x2545F491u;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;    // ±16384
        hp = mul15(hp + x - prec, ah);
        prec = x;
        lp += mul15(hp - lp, bl);
        int32_t corps = mul15(mul30(sinus(ph), envc), gc);
        int32_t bruit = mul15(mul30(lp, env), gb) * 2;
        dest[i] = (int16_t)borner((corps + bruit) >> 1, -32768, 32767);
        ph += inc + (uint32_t)mul30(sup, envp);
        envp = mul30(envp, rp);
        envc = mul30(envc, rc);
        env = mul30(env, r);
        if (attente && (i & 1023) == 1023)
            attente();
    }
}

static void charley(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    // Six carrés aux rapports de la TR-808, montés ou descendus d'une octave
    // au plus par l'Accord, et du bruit ; deux passe-haut à la coupure.
    static const double METAL[6] = { 205.3, 304.4, 369.6, 522.7, 540.0, 800.0 };
    double k = pow(2.0, (a - 64) / 64.0);
    uint32_t incs[6], phs[6] = { 0 };
    for (int j = 0; j < 6; j++)
        incs[j] = increment(METAL[j] * k);
    int32_t gm = (int32_t)(32768.0 * (1.0 - t / 127.0)), gn = (int32_t)(32768.0 * t / 127.0);
    int32_t ah = coef_haut(hertz(FUT_CHARLEY, a));
    int32_t env = UN_Q30, h1 = 0, p1 = 0, h2 = 0, p2 = 0;
    uint32_t hasard = 0x9E3779B9u;
    for (int i = 0; i < n; i++)
    {
        int32_t m = 0;
        for (int j = 0; j < 6; j++)
        {
            phs[j] += incs[j];
            m += (int32_t)phs[j] < 0 ? 5000 : -5000;
        }
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;    // ±32768
        int32_t src = mul15(m, gm) + mul15(x, gn);
        h1 = mul15(h1 + src - p1, ah);
        p1 = src;
        h2 = mul15(h2 + h1 - p2, ah);
        p2 = h1;
        dest[i] = (int16_t)borner(mul30(h2, env) >> 1, -32768, 32767);
        env = mul30(env, r);
        if (attente && (i & 1023) == 1023)
            attente();
    }
}

int batterie_calculer(int fut, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void))
{
    int a = borner(son[SON_ACCORD], 0, 127), t = borner(son[SON_TIMBRE], 0, 127);
    double s = secondes(fut, borner(son[SON_DECLIN], 0, 127));
    int n = (int)(s * FREQ_ECH);
    n = borner(n, 64, BATTERIE_MAX);
    int32_t r = decroissance(s);
    switch (fut)
    {
        case FUT_KICK: kick(a, t, n, r, dest, attente); break;
        case FUT_CAISSE: caisse(a, t, n, s, r, dest, attente); break;
        default: charley(a, t, n, r, dest, attente); break;
    }

    // Tous à la même crête (au plus ×16), et les 64 dernières trames
    // s'éteignent en ligne droite : pas de clic à la fin.
    int32_t crete = 1;
    for (int i = 0; i < n; i++)
    {
        int32_t v = dest[i] < 0 ? -dest[i] : dest[i];
        if (v > crete)
            crete = v;
    }
    int32_t g = (int32_t)(((int64_t)BATTERIE_CRETE << 16) / crete);
    if (g > 16 << 16)
        g = 16 << 16;
    for (int i = 0; i < n; i++)
    {
        int32_t v = (int32_t)(((int64_t)dest[i] * g) >> 16);
        if (i >= n - 64)
            v = v * (n - i) / 64;
        dest[i] = (int16_t)borner(v, -32767, 32767);
    }
    if (attente)
        attente();
    return n;
}
