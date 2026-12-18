// TakoTakt DS : les sons de la batterie, calculés d'avance (voir batterie.h).
//
// Les coefficients se calculent en flottants (la DS les émule : une dizaine
// par son), les trames en entiers : les enveloppes en Q30, le reste en Q15.
// Compilé en ARM (« .arm.c ») : en Thumb, chaque produit de 64 bits appelait
// une fonction de bibliothèque (__aeabi_lmul), et le kick le plus long
// prenait 71 ms ; en ARM c'est une instruction (SMULL).
//
// Le premier son de chaque fût (Rond, Claire, 808) est celui d'avant les
// modèles, à l'identique : un projet qui ne choisit rien sonne comme avant.

#include <math.h>
#include <stdio.h>

#include "batterie.h"
#include "synthe_interne.h"     // T_SINUS

#define UN_Q30 (1 << 30)

const char *const NOMS_MODELES[NB_FUTS][NB_MODELES_FUT] =
{
    { "Rond", "808", "Sec", "Dur" },
    { "Claire", "Clap", "Rim", "Grosse" },
    { "808", "Bruit", "Shaker", "Ride" },
};

// La durée de chaque son, par rapport à celle que donne le Déclin.
static const double FACTEUR[NB_FUTS][NB_MODELES_FUT] =
{
    { 1.0, 1.6, 0.6, 1.0 },
    { 1.0, 0.8, 0.35, 1.2 },
    { 1.0, 0.8, 1.2, 3.0 },
};

static inline int32_t mul30(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 30);
}

static inline int32_t mul15(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 15);
}

// Saturation douce, Q15 : linéaire près de zéro, ±1 atteint à ±1,5 sans
// coude (x − 4x³/27).
static inline int32_t douce(int32_t x)
{
    x = borner(x, -49152, 49152);
    int32_t x3 = (int32_t)(((int64_t)x * x * x) >> 30);
    return x - x3 * 4 / 27;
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

// Jusqu'à −60 dB, au plus BATTERIE_MAX
static double secondes(int fut, int modele, int declin)
{
    double x = declin / 127.0, s;
    switch (fut)
    {
        case FUT_KICK: s = 0.08 * pow(10.0, x); break;     // 80 à 800 ms
        case FUT_CAISSE: s = 0.06 * pow(10.0, x); break;   // 60 à 600 ms
        default: s = 0.025 * pow(24.0, x); break;          // 25 à 600 ms
    }
    s *= FACTEUR[fut][borner(modele, 0, NB_MODELES_FUT - 1)];
    double max = (double)BATTERIE_MAX / FREQ_ECH;
    return s < 0.02 ? 0.02 : (s > max ? max : s);
}

// La fréquence que règle l'Accord : la hauteur d'arrivée du kick, le corps
// de la caisse (ou la bande du clap, la hauteur du rim), la coupure du
// charley (ou la bande du shaker, la cloche du ride).
static double hertz(int fut, int modele, int accord)
{
    double x = accord / 127.0, o = (accord - 64) / 64.0;
    switch (fut)
    {
        case FUT_KICK:
            return 30.0 * pow(4.0, x);                      // 30 à 120 Hz
        case FUT_CAISSE:
            switch (modele)
            {
                case 1: return 1200.0 * pow(2.0, o);        // 600 Hz à 2,4 kHz
                case 2: return 800.0 * pow(2.0, o);         // 400 Hz à 1,6 kHz
                case 3: return 100.0 * pow(2.8, x);         // 100 à 280 Hz
                default: return 120.0 * pow(2.83, x);       // 120 à 340 Hz
            }
        default:
            switch (modele)
            {
                case 1: return 6000.0 * pow(2.0, o);        // 3 à 12 kHz
                case 2: return 5000.0 * pow(2.0, o * 0.67); // 3,1 à 7,9 kHz
                case 3: return 3000.0 * pow(2.0, o);        // 1,5 à 6 kHz
                default: return 7000.0 * pow(2.0, (accord - 64) / 127.0);  // 4,9 à 9,9 kHz
            }
    }
}

int batterie_duree_ms(int fut, int modele, int declin)
{
    return (int)(secondes(fut, modele, borner(declin, 0, 127)) * 1000.0 + 0.5);
}

void batterie_texte(int fut, int modele, int reglage, int valeur, char *buf)
{
    switch (reglage)
    {
        case SON_ACCORD:
        {
            int hz = (int)(hertz(fut, modele, valeur) + 0.5);
            if (hz >= 1000)
                sprintf(buf, "%d,%d kHz", hz / 1000, (hz % 1000) / 100);
            else
                sprintf(buf, "%d Hz", hz);
            break;
        }
        case SON_DECLIN: sprintf(buf, "%d ms", batterie_duree_ms(fut, modele, valeur)); break;
        case SON_TIMBRE: sprintf(buf, "%d %%", valeur * 100 / 127); break;
        default: sprintf(buf, "%d", valeur); break;
    }
}

#define ATTENDRE(i)                                 \
    do {                                            \
        if (attente && ((i) & 1023) == 1023)        \
            attente();                              \
    } while (0)

// Kick. Rond : de f × (1 + 9 T) à f, 20 ms de constante de temps. 808 : de
// f × (1 + 2 T), 50 ms. Sec : de f × 5 en 10 ms, et un clic de bruit au-delà
// de 1,5 kHz qui dure 1,5 ms (T : son niveau). Dur : de f × 5 en 20 ms, puis
// saturé (T : de ×1 à ×8 avant la saturation).
static void kick(int modele, int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    static const double RAPPORT[NB_MODELES_FUT] = { 9.0, 2.0, 4.0, 4.0 };
    static const double TAU[NB_MODELES_FUT] = { 0.02, 0.05, 0.01, 0.02 };
    double tt = t / 127.0;
    uint32_t inc = increment(hertz(FUT_KICK, modele, a));
    int32_t sup = (int32_t)(inc * (modele <= 1 ? RAPPORT[modele] * tt : RAPPORT[modele]));
    int32_t env = UN_Q30, envp = UN_Q30, rp = constante(TAU[modele]);
    int32_t clic = modele == 2 ? (int32_t)(32767.0 * (0.2 + 0.8 * tt)) : 0;
    int32_t envc = UN_Q30, rc = constante(0.0015), ah = coef_haut(1500.0), hp = 0, prec = 0;
    int32_t pousse = modele == 3 ? (int32_t)(4096.0 * (1.0 + 7.0 * tt)) : 0;    // Q12
    uint32_t ph = 0, hasard = 0x6A09E667u;
    for (int i = 0; i < n; i++)
    {
        int32_t v = mul30(sinus(ph), env);
        if (clic)
        {
            int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
            hp = mul15(hp + x - prec, ah);
            prec = x;
            v += mul15(mul30(hp, envc), clic) * 2;
            envc = mul30(envc, rc);
        }
        if (pousse)
            v = douce((v * pousse) >> 12);
        dest[i] = (int16_t)borner(v, -32767, 32767);
        ph += inc + (uint32_t)mul30(sup, envp);
        envp = mul30(envp, rp);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Caisse claire : le corps tombe de 60 % en 10 ms et s'éteint deux fois plus
// vite que le bruit ; le bruit passe entre 1 et 8 kHz.
static void claire(int a, int t, int n, double s, int32_t r, int16_t *dest, void (*attente)(void))
{
    uint32_t inc = increment(hertz(FUT_CAISSE, 0, a));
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
        ATTENDRE(i);
    }
}

// Clap : du bruit entre f/2 et 2 f, trois éclats à 10 ms d'écart (4 ms de
// constante de temps chacun), puis une traîne qui part avec le troisième
// et s'éteint avant la fin (T : son niveau).
static void clap(int a, int t, int n, double s, int16_t *dest, void (*attente)(void))
{
    double fc = hertz(FUT_CAISSE, 1, a);
    int32_t ah = coef_haut(fc * 0.5), bl = coef_bas(fc * 2.0);
    int32_t eclat = 0, re = constante(0.004);
    int32_t traine = 0, rt = decroissance(s > 0.05 ? s - 0.02 : 0.03);
    int32_t gt = (int32_t)(32768.0 * (0.3 + 0.7 * t / 127.0));
    int ecart = FREQ_ECH / 100;
    int32_t hp = 0, prec = 0, lp = 0;
    uint32_t hasard = 0xBB67AE85u;
    for (int i = 0; i < n; i++)
    {
        if (i == 0 || i == ecart || i == 2 * ecart)
            eclat = UN_Q30;
        if (i == 2 * ecart)
            traine = UN_Q30;
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
        hp = mul15(hp + x - prec, ah);
        prec = x;
        lp += mul15(hp - lp, bl);
        int32_t v = mul30(lp, eclat) + mul15(mul30(lp, traine), gt);
        dest[i] = (int16_t)borner(v * 2, -32767, 32767);
        eclat = mul30(eclat, re);
        traine = mul30(traine, rt);
        ATTENDRE(i);
    }
}

// Rim : deux sinusoïdes (f et 2,3 f, la seconde s'éteint deux fois plus vite,
// T : son niveau) et un clic de 1 ms au-delà de 3 kHz.
static void rim(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double f = hertz(FUT_CAISSE, 2, a);
    uint32_t i1 = increment(f), i2 = increment(f * 2.3), p1 = 0, p2 = 0;
    int32_t g2 = (int32_t)(32768.0 * t / 127.0);
    int32_t env = UN_Q30, env2 = UN_Q30, r2 = mul30(r, r);
    int32_t envc = UN_Q30, rc = constante(0.001), ah = coef_haut(3000.0), hp = 0, prec = 0;
    uint32_t hasard = 0x3C6EF372u;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
        hp = mul15(hp + x - prec, ah);
        prec = x;
        int32_t v = mul30(sinus(p1), env) + mul15(mul30(sinus(p2), env2), g2) + mul30(hp, envc) * 2;
        dest[i] = (int16_t)borner(v >> 1, -32767, 32767);
        p1 += i1;
        p2 += i2;
        env = mul30(env, r);
        env2 = mul30(env2, r2);
        envc = mul30(envc, rc);
        ATTENDRE(i);
    }
}

// Grosse caisse claire : deux corps (f et 1,6 f) qui tombent de 30 % en 15 ms
// et durent 70 % du son, un bruit entre 1,5 et 6 kHz (T : sa part).
static void grosse(int a, int t, int n, double s, int32_t r, int16_t *dest, void (*attente)(void))
{
    double f = hertz(FUT_CAISSE, 3, a);
    uint32_t i1 = increment(f), i2 = increment(f * 1.6), p1 = 0, p2 = 0;
    int32_t s1 = (int32_t)(i1 * 0.3), s2 = (int32_t)(i2 * 0.3);
    int32_t env = UN_Q30, envc = UN_Q30, envp = UN_Q30, rp = constante(0.015);
    int32_t rc = decroissance(s * 0.7 > 0.05 ? s * 0.7 : 0.05);
    int32_t gb = (int32_t)(32768.0 * (0.2 + 0.7 * t / 127.0));
    int32_t gc = (int32_t)(32768.0 * (1.0 - 0.6 * t / 127.0));
    int32_t ah = coef_haut(1500.0), bl = coef_bas(6000.0);
    int32_t hp = 0, prec = 0, lp = 0;
    uint32_t hasard = 0xA54FF53Au;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
        hp = mul15(hp + x - prec, ah);
        prec = x;
        lp += mul15(hp - lp, bl);
        int32_t corps = mul15(mul30((sinus(p1) + sinus(p2)) >> 1, envc), gc);
        int32_t bruit = mul15(mul30(lp, env), gb) * 2;
        dest[i] = (int16_t)borner((corps + bruit) >> 1, -32767, 32767);
        p1 += i1 + (uint32_t)mul30(s1, envp);
        p2 += i2 + (uint32_t)mul30(s2, envp);
        envp = mul30(envp, rp);
        envc = mul30(envc, rc);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Les six carrés aux rapports de la TR-808, montés ou descendus d'une octave
// au plus par l'Accord.
static const double METAL[6] = { 205.3, 304.4, 369.6, 522.7, 540.0, 800.0 };

static inline int32_t metal(uint32_t *phs, const uint32_t *incs)
{
    int32_t m = 0;
    for (int j = 0; j < 6; j++)
    {
        phs[j] += incs[j];
        m += (int32_t)phs[j] < 0 ? 5000 : -5000;
    }
    return m;
}

// Charley 808 : les carrés et du bruit (T : sa part), deux passe-haut à la
// coupure.
static void charley(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double k = pow(2.0, (a - 64) / 64.0);
    uint32_t incs[6], phs[6] = { 0 };
    for (int j = 0; j < 6; j++)
        incs[j] = increment(METAL[j] * k);
    int32_t gm = (int32_t)(32768.0 * (1.0 - t / 127.0)), gn = (int32_t)(32768.0 * t / 127.0);
    int32_t ah = coef_haut(hertz(FUT_CHARLEY, 0, a));
    int32_t env = UN_Q30, h1 = 0, p1 = 0, h2 = 0, p2 = 0;
    uint32_t hasard = 0x9E3779B9u;
    for (int i = 0; i < n; i++)
    {
        int32_t m = metal(phs, incs);
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;    // ±32768
        int32_t src = mul15(m, gm) + mul15(x, gn);
        h1 = mul15(h1 + src - p1, ah);
        p1 = src;
        h2 = mul15(h2 + h1 - p2, ah);
        p2 = h1;
        dest[i] = (int16_t)borner(mul30(h2, env) >> 1, -32768, 32767);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Bruit : du bruit seul, deux passe-haut à la coupure, un passe-bas de 8 à
// 15 kHz (T : la brillance).
static void bruit(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    int32_t ah = coef_haut(hertz(FUT_CHARLEY, 1, a)), bl = coef_bas(8000.0 + 7000.0 * t / 127.0);
    int32_t env = UN_Q30, h1 = 0, p1 = 0, h2 = 0, p2 = 0, lp = 0;
    uint32_t hasard = 0x510E527Fu;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;
        h1 = mul15(h1 + x - p1, ah);
        p1 = x;
        h2 = mul15(h2 + h1 - p2, ah);
        p2 = h1;
        lp += mul15(h2 - lp, bl);
        dest[i] = (int16_t)borner(mul30(lp, env) >> 1, -32767, 32767);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Shaker : du bruit entre 0,7 f et 1,4 f, qui monte en 5 à 40 ms (T) avant de
// s'éteindre.
static void shaker(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double fc = hertz(FUT_CHARLEY, 2, a);
    int32_t ah = coef_haut(fc * 0.7), bl = coef_bas(fc * 1.4);
    int na = (int)(FREQ_ECH * (0.005 + 0.035 * t / 127.0));
    if (na > n / 2)
        na = n / 2;
    int32_t env = UN_Q30, h1 = 0, p1 = 0, lp = 0;
    uint32_t hasard = 0x9B05688Cu;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;
        h1 = mul15(h1 + x - p1, ah);
        p1 = x;
        lp += mul15(h1 - lp, bl);
        int32_t v = mul30(lp, env);
        if (i < na)
            v = v * i / na;
        dest[i] = (int16_t)borner(v, -32767, 32767);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Ride : les carrés derrière un seul passe-haut à 3,5 kHz (plus de corps),
// long, et une cloche (une sinusoïde à la fréquence de l'Accord, T : son
// niveau).
static void ride(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double k = pow(2.0, (a - 64) / 64.0);
    uint32_t incs[6], phs[6] = { 0 };
    for (int j = 0; j < 6; j++)
        incs[j] = increment(METAL[j] * k);
    uint32_t ic = increment(hertz(FUT_CHARLEY, 3, a)), pc = 0;
    int32_t gc = (int32_t)(32768.0 * (0.15 + 0.6 * t / 127.0));
    int32_t ah = coef_haut(3500.0);
    int32_t env = UN_Q30, h1 = 0, p1 = 0;
    for (int i = 0; i < n; i++)
    {
        int32_t m = metal(phs, incs);
        h1 = mul15(h1 + m - p1, ah);
        p1 = m;
        int32_t v = mul30(h1, env) + mul15(mul30(sinus(pc), env), gc);
        dest[i] = (int16_t)borner(v >> 1, -32767, 32767);
        pc += ic;
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

int batterie_calculer(int fut, int modele, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void))
{
    fut = borner(fut, 0, NB_FUTS - 1);
    modele = borner(modele, 0, NB_MODELES_FUT - 1);
    int a = borner(son[SON_ACCORD], 0, 127), t = borner(son[SON_TIMBRE], 0, 127);
    double s = secondes(fut, modele, borner(son[SON_DECLIN], 0, 127));
    int n = borner((int)(s * FREQ_ECH), 64, BATTERIE_MAX);
    int32_t r = decroissance(s);
    switch (fut * NB_MODELES_FUT + modele)
    {
        case FUT_KICK * NB_MODELES_FUT + 0:
        case FUT_KICK * NB_MODELES_FUT + 1:
        case FUT_KICK * NB_MODELES_FUT + 2:
        case FUT_KICK * NB_MODELES_FUT + 3: kick(modele, a, t, n, r, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 1: clap(a, t, n, s, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 2: rim(a, t, n, r, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 3: grosse(a, t, n, s, r, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 1: bruit(a, t, n, r, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 2: shaker(a, t, n, r, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 3: ride(a, t, n, r, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 0: claire(a, t, n, s, r, dest, attente); break;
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
