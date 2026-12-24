// TakoTakt Lab : essais des trois effets de PUSH (CHORUS, SPACE, TONE), sur
// le Mac. Seul, sans le Makefile du Lab, depuis labo/essais :
//
// cc -std=gnu11 -O2 -g -Wall -Wextra -DESSAI_HOTE -fsanitize=address,undefined -fno-sanitize-recover=undefined -o /tmp/effets effets.c ../source/moteur/effets.arm.c -lm && /tmp/effets
//
// Avec les vérificateurs (address, undefined), un entier qui déborde arrête
// l'essai : « une entrée pleine sature sans jamais replier » en dépend.
// « effets chiffres » écrit aussi chaque mesure.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../source/moteur/effets.h"

static int echecs, essais;
static bool chiffres;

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
#define NOTER(...)                                              \
    do {                                                        \
        if (chiffres)                                           \
            printf(__VA_ARGS__);                                \
    } while (0)

static void titre(const char *t)
{
    printf("[essai] %s\n", t);
}

// Les vraies trames du son par seconde (commun.h) : 32 728,5.
#define FE ((double)HORLOGE_BUS / TOPS_PAR_TRAME)
#define BLOCS_S(s) ((int)((s) * FE / BLOC))

static effets_t E, F;
static uint32_t graine = 1;

static double hasard(void)          // de −1 à 1
{
    return (int32_t)hasard_suivant(&graine) / 2147483648.0;
}

static int16_t en16(double x)
{
    x = floor(x * 32768 + 0.5);
    return (int16_t)(x > 32767 ? 32767 : (x < -32768 ? -32768 : x));
}

static double db(double rapport)    // d'un rapport d'amplitudes
{
    return 20 * log10(rapport + 1e-12);
}

// Tout éteint, le reste au milieu.
static effets_reglages_t reglages(void)
{
    static effets_t neuf;
    effets_init(&neuf);
    return neuf.r;
}

static void repartir(effets_t *e, const effets_reglages_t *r, uint32_t boucle)
{
    effets_init(e);
    effets_boucle(e, boucle);
    effets_regler(e, r);
    effets_vider(e);
}

// Éteint : le bloc ressort à l'octet.

static void bloc_au_hasard(int16_t b[2 * BLOC])
{
    for (int i = 0; i < 2 * BLOC; i++)
    {
        uint32_t h = hasard_suivant(&graine);
        b[i] = (h & 0x70000) == 0 ? ((h & 1) ? 32767 : -32768) : (int16_t)h;
    }
}

static void essai_eteint(void)
{
    titre("éteint, le bloc ressort à l'octet");
    int16_t b[2 * BLOC], avant[2 * BLOC];
    effets_reglages_t r = reglages();
    r.tone.grave = 12;
    r.tone.grain = 100;
    r.tone.gain_auto = 1000;
    r.chorus.mix = r.space.mix = 100;
    repartir(&E, &r, 0);
    int faux = 0;
    for (int n = 0; n < 5000; n++)
    {
        bloc_au_hasard(b);
        memcpy(avant, b, sizeof(b));
        effets_bloc(&E, b);
        faux += memcmp(avant, b, sizeof(b)) != 0;
    }
    VERIFIER(faux == 0, "%d blocs changés, tout éteint", faux);

    // Allumé, puis éteint : au bout d'un quart de seconde, de nouveau à l'octet.
    for (int m = 1; m < 8; m++)
    {
        r = reglages();
        r.chorus.marche = m & 1;
        r.space.marche = (m >> 1) & 1;
        r.tone.marche = m >> 2;
        r.tone.milieu = 9;
        r.tone.grain = 60;
        repartir(&E, &r, 0);
        int changes = 0;
        for (int n = 0; n < 500; n++)
        {
            bloc_au_hasard(b);
            memcpy(avant, b, sizeof(b));
            effets_bloc(&E, b);
            changes += memcmp(avant, b, sizeof(b)) != 0;
        }
        r.chorus.marche = r.space.marche = r.tone.marche = 0;
        effets_regler(&E, &r);
        int dernier = 0;
        for (int n = 0; n < 1000; n++)
        {
            bloc_au_hasard(b);
            memcpy(avant, b, sizeof(b));
            effets_bloc(&E, b);
            if (memcmp(avant, b, sizeof(b)))
                dernier = n + 1;
        }
        NOTER("  modules %d : éteints pour de bon en %.0f ms\n", m, dernier * BLOC * 1000 / FE);
        VERIFIER(changes == 500, "modules %d : %d blocs changés sur 500 une fois allumés", m, changes);
        VERIFIER(dernier < BLOCS_S(0.25), "modules %d : encore là %d blocs après", m, dernier);
        VERIFIER(E.space.vide == 0 && E.chorus.vide == 0, "modules %d : mémoire pas vidée", m);
        int reste = 0;
        for (size_t i = 0; i < sizeof(E.lignes) / 4 && (m & 2); i++)
            reste += E.lignes[i] != 0;
        for (size_t i = 0; i < sizeof(E.retards) / 2 && (m & 1); i++)
            reste += E.retards[i] != 0;
        VERIFIER(reste == 0, "modules %d : %d mots restent en mémoire", m, reste);
    }
}

// CHORUS

static void essai_chorus(void)
{
    titre("CHORUS : trois retards à un tiers de tour, le niveau, la largeur");
    static const char *const NOMS[NB_CHORUS] = { "Light", "Rich", "Wide" };
    int16_t b[2 * BLOC];

    // Des tours entiers : 0,50 Hz sur 4 s, deux tours ; jamais zéro.
    uint32_t boucle = (uint32_t)(4 * FE / BLOC) * BLOC;
    VERIFIER(effets_chorus_tours(50, boucle) == 2, "0,50 Hz sur 4 s : %d tours", effets_chorus_tours(50, boucle));
    VERIFIER(effets_chorus_tours(5, BLOCS_S(1) * BLOC) == 1, "0,05 Hz sur 1 s : %d tours",
             effets_chorus_tours(5, BLOCS_S(1) * BLOC));
    VERIFIER(effets_chorus_tours(500, boucle) == 20, "5 Hz sur 4 s : %d tours", effets_chorus_tours(500, boucle));
    VERIFIER(effets_chorus_tours(50, 0) == 0 && effets_chorus_vitesse(37, 0) == 37, "sans boucle");
    VERIFIER(effets_chorus_vitesse(5, BLOCS_S(1) * BLOC) == 100, "0,05 Hz sur 1 s devient %d",
             effets_chorus_vitesse(5, BLOCS_S(1) * BLOC));

    // Une impulsion tous les 64 blocs : trois retards à lire. La place de
    // chacun suit un sinus, de la vitesse demandée ; l'écart de leurs phases.
    for (int type = 0; type < NB_CHORUS; type++)
    {
        effets_reglages_t r = reglages();
        r.chorus = (__typeof__(r.chorus)){ .marche = 1, .type = (uint8_t)type, .vitesse = 60, .profondeur = 30,
                                           .largeur = 0, .mix = 100 };
        if (type == CHORUS_WIDE)
            r.chorus.largeur = 100;     // à WIDTH 0, son troisième retard se tait
        enum { TOUS = 64 };             // blocs entre deux impulsions (62 ms : plus long que les retards)
        uint32_t t = 64 * TOUS * BLOC;  // 4 s
        double f = 2.0 / t;             // 0,6 Hz sur 4 s : deux tours
        repartir(&E, &r, t);
        double sc[3][3] = { { 0 } };    // la constante, le sinus, le cosinus de chaque retard
        int n = 0;
        static double tampon[TOUS * BLOC];
        for (int k = 0; k < (int)(t / BLOC / TOUS); k++, n++)
        {
            for (int j = 0; j < TOUS; j++)
            {
                memset(b, 0, sizeof(b));
                if (j == 0)
                    b[0] = b[1] = 32000;
                effets_bloc(&E, b);
                for (int i = 0; i < BLOC; i++)
                    tampon[j * BLOC + i] = abs(b[2 * i]) + abs(b[2 * i + 1]);
            }
            // Trois paquets d'un ou deux échantillons : leur centre.
            int trouves = 0;
            for (int i = 1; i < TOUS * BLOC - 1 && trouves < 3; i++)
                if (fabs(tampon[i]) > 40)
                {
                    double s = 0, c = 0;
                    for (int j = i; j < i + 3; j++)
                    {
                        s += tampon[j];
                        c += tampon[j] * j;
                    }
                    double ici = c / s, quand = (double)k * TOUS * BLOC + ici;
                    sc[trouves][0] += ici;
                    sc[trouves][1] += ici * sin(2 * M_PI * f * quand);
                    sc[trouves][2] += ici * cos(2 * M_PI * f * quand);
                    trouves++;
                    i += 4;
                }
            VERIFIER(trouves == 3, "%s : %d retards", NOMS[type], trouves);
        }
        double a[3], p[3];
        for (int k = 0; k < 3; k++)
        {
            a[k] = 2 * hypot(sc[k][1], sc[k][2]) / n;
            p[k] = atan2(sc[k][2], sc[k][1]) * 180 / M_PI;
        }
        double e1 = fmod(p[1] - p[0] + 720, 360), e2 = fmod(p[2] - p[1] + 720, 360);
        NOTER("  %-5s : %.1f, %.1f, %.1f ms ; course %.2f, %.2f, %.2f ms ; écarts %.1f°, %.1f°\n", NOMS[type],
              sc[0][0] / n / FE * 1000, sc[1][0] / n / FE * 1000, sc[2][0] / n / FE * 1000, a[0] / FE * 1000,
              a[1] / FE * 1000, a[2] / FE * 1000, e1, e2);
        VERIFIER(fabs(e1 - 120) < 3 && fabs(e2 - 120) < 3, "%s : %.1f° et %.1f° au lieu de 120", NOMS[type], e1, e2);
        VERIFIER(a[0] > 10 && fabs(a[1] / a[0] - 1) < 0.05 && fabs(a[2] / a[0] - 1) < 0.05,
                 "%s : courses %.1f, %.1f, %.1f trames", NOMS[type], a[0], a[1], a[2]);
    }

    // Le niveau de l'effet seul, et la largeur : un bruit au milieu.
    for (int type = 0; type < NB_CHORUS; type++)
        for (int largeur = 0; largeur <= 100; largeur += 50)
        {
            effets_reglages_t r = reglages();
            r.chorus = (__typeof__(r.chorus)){ .marche = 1, .type = (uint8_t)type, .vitesse = 50, .profondeur = 40,
                                               .largeur = (uint8_t)largeur, .mix = 100 };
            repartir(&E, &r, 0);
            double x2 = 0, gg = 0, dd = 0, gd = 0;
            for (int n = 0; n < BLOCS_S(3); n++)
            {
                for (int i = 0; i < BLOC; i++)
                {
                    b[2 * i] = b[2 * i + 1] = en16(0.2 * hasard());
                    x2 += (double)b[2 * i] * b[2 * i];
                }
                effets_bloc(&E, b);
                for (int i = 0; i < BLOC; i++)
                {
                    gg += (double)b[2 * i] * b[2 * i];
                    dd += (double)b[2 * i + 1] * b[2 * i + 1];
                    gd += (double)b[2 * i] * b[2 * i + 1];
                }
            }
            double g = db(sqrt(gg / x2)), d = db(sqrt(dd / x2)), corr = gd / sqrt(gg * dd);
            NOTER("  %-5s, largeur %3d : %+.1f et %+.1f dB, corrélation %.2f\n", NOMS[type], largeur, g, d, corr);
            VERIFIER(fabs(g) < 2 && fabs(d) < 2, "%s, largeur %d : %+.1f et %+.1f dB", NOMS[type], largeur, g, d);
            VERIFIER(largeur ? corr < 0.95 - 0.003 * largeur : corr > 0.999, "%s, largeur %d : corrélation %.2f", NOMS[type],
                     largeur, corr);
        }
}

// TONE

// Le gain à une fréquence : un sinus d'amplitude « a », ses deux quadratures.
static double gain_sinus(const effets_reglages_t *r, double hz, double a)
{
    int16_t b[2 * BLOC];
    repartir(&E, r, 0);
    double s = 0, c = 0, xs = 0, xc = 0;
    int avant = BLOCS_S(0.15), n = avant + BLOCS_S(0.4);
    for (int j = 0; j < n; j++)
    {
        for (int i = 0; i < BLOC; i++)
            b[2 * i] = b[2 * i + 1] = en16(a * sin(2 * M_PI * hz * (j * BLOC + i) / FE));
        int16_t x[2 * BLOC];
        memcpy(x, b, sizeof(b));
        effets_bloc(&E, b);
        for (int i = 0; i < BLOC && j >= avant; i++)
        {
            double t = 2 * M_PI * hz * (j * BLOC + i) / FE;
            // Une fenêtre en cloche : les bords ne comptent pas.
            double w = 0.5 - 0.5 * cos(2 * M_PI * ((j - avant) * BLOC + i) / ((n - avant) * BLOC));
            s += w * b[2 * i] * sin(t);
            c += w * b[2 * i] * cos(t);
            xs += w * x[2 * i] * sin(t);
            xc += w * x[2 * i] * cos(t);
        }
    }
    return db(hypot(s, c) / hypot(xs, xc));
}

static void essai_tone(void)
{
    titre("TONE : la réponse, à 1 dB près");
    static const struct { int g, m, hz, a; } CAS[] = {
        { 0, 0, 800, 0 },   { 2, -3, 800, 4 },    { 12, 0, 800, 0 },    { -12, 0, 800, 0 },  { 0, 12, 800, 0 },
        { 0, -12, 800, 0 }, { 0, 0, 800, 12 },    { 0, 0, 800, -12 },   { 0, 12, 100, 0 },   { 0, -12, 100, 0 },
        { 0, 12, 8000, 0 }, { 0, -12, 8000, 0 },  { 12, 12, 100, 0 },   { 0, 12, 5000, 12 }, { -12, 12, 1000, -12 },
        { 12, -12, 400, 12 }, { -12, -12, 100, -12 }, { 6, -6, 2500, 6 },
    };
    static const int HZ[] = { 30, 60, 100, 160, 250, 400, 630, 800, 1000, 1600, 2500, 4000, 5200, 8000, 11000, 15000 };
    double pire = 0, planche = 0;
    for (size_t c = 0; c < sizeof(CAS) / sizeof(CAS[0]); c++)
    {
        effets_reglages_t r = reglages();
        r.tone.marche = 1;
        r.tone.grave = (int8_t)CAS[c].g;
        r.tone.milieu = (int8_t)CAS[c].m;
        r.tone.milieu_hz = (uint16_t)CAS[c].hz;
        r.tone.aigu = (int8_t)CAS[c].a;
        for (size_t f = 0; f < sizeof(HZ) / sizeof(HZ[0]); f++)
        {
            double g = gain_sinus(&r, HZ[f], 0.05), dit = effets_tone_reponse(&r, HZ[f]) / 10.0;
            if (fabs(g - dit) > pire)
                pire = fabs(g - dit);
            VERIFIER(fabs(g - dit) < 1, "%+d, %+d à %d Hz, %+d : %.2f dB à %d Hz, la courbe dit %.1f", CAS[c].g, CAS[c].m,
                     CAS[c].hz, CAS[c].a, g, HZ[f], dit);
            if (c == 1)
            {
                // La courbe de la planche Push-Tone (egal, outils/maquettes_labo.py).
                double h = HZ[f];
                double voulu = 2 / (1 + pow(h / 160, 2)) - 3 * exp(-pow(log2(h / 800), 2) / 0.9) + 4 / (1 + pow(5200 / h, 2));
                if (fabs(g - voulu) > planche)
                    planche = fabs(g - voulu);
                VERIFIER(fabs(g - voulu) < 1, "la planche : %.2f dB à %d Hz au lieu de %.2f", g, HZ[f], voulu);
            }
        }
    }
    NOTER("  au plus %.2f dB de la courbe annoncée, %.2f dB de celle de la planche\n", pire, planche);

    // Ce qu'on demande est ce qu'on a : au fond du plateau, au milieu de la cloche.
    for (int d = -12; d <= 12; d += 3)
    {
        effets_reglages_t r = reglages();
        r.tone.marche = 1;
        r.tone.grave = (int8_t)d;
        double g = gain_sinus(&r, 25, 0.05);
        r.tone.grave = 0;
        r.tone.milieu = (int8_t)d;
        r.tone.milieu_hz = 1500;
        double m = gain_sinus(&r, 1500, 0.05);
        r.tone.milieu = 0;
        r.tone.aigu = (int8_t)d;
        double a = gain_sinus(&r, 15500, 0.05);
        NOTER("  demandé %+3d dB : LOW %+.2f, MID %+.2f, HIGH %+.2f\n", d, g, m, a);
        VERIFIER(fabs(g - d) < 1 && fabs(m - d) < 1 && fabs(a - d) < 1, "demandé %+d dB : %+.2f, %+.2f, %+.2f", d, g, m, a);
        // Et là où on le demande : la moitié à 160 Hz pour LOW, à 5 200 pour HIGH.
        r.tone.aigu = 0;
        r.tone.grave = (int8_t)d;
        g = gain_sinus(&r, 160, 0.05);
        r.tone.grave = 0;
        r.tone.aigu = (int8_t)d;
        a = gain_sinus(&r, 5200, 0.05);
        VERIFIER(fabs(g - d / 2.0) < 0.3 && fabs(a - d / 2.0) < 0.3, "demandé %+d dB : %+.2f à 160 Hz, %+.2f à 5 200", d, g, a);
    }
}

static void essai_grain(void)
{
    titre("DRIVE et LEVEL : le niveau tenu, la courbe monte toujours");
    effets_reglages_t r = reglages();
    r.tone.marche = 1;
    for (int g = 0; g <= 100; g += 10)
    {
        r.tone.grain = (uint8_t)g;
        double n = gain_sinus(&r, 440, 0.16);
        NOTER("  DRIVE %3d : %+.2f dB\n", g, n);
        VERIFIER(fabs(n) < 1, "DRIVE %d : un son moyen change de %+.2f dB", g, n);
    }
    r.tone.grain = 0;
    r.tone.gain_auto = 2 * TONE_GAIN_UN;
    double n = gain_sinus(&r, 440, 0.1);
    VERIFIER(fabs(n - 6.02) < 0.05, "LEVEL Auto à 2 : %+.2f dB", n);
    r.tone.niveau = TONE_FIXE;
    n = gain_sinus(&r, 440, 0.1);
    VERIFIER(fabs(n) < 0.01, "LEVEL fixe : %+.2f dB", n);

    // Les filtres à zéro, TONE est une courbe : les 65 536 valeurs, dans
    // l'ordre. Elle ne redescend jamais (elle ne replie pas) et garde le signe.
    static int16_t x[65536 + BLOC];
    for (int g = 0; g <= 100; g += 5)
        for (int niveau = 0; niveau < 3; niveau++)
        {
            r = reglages();
            r.tone.marche = 1;
            r.tone.grain = (uint8_t)g;
            r.tone.gain_auto = niveau == 0 ? TONE_GAIN_UN : (niveau == 1 ? 32767 : 500);
            repartir(&E, &r, 0);
            int recule = 0, signe = 0, avant = -40000;
            for (int j = 0; j < 65536; j += BLOC)
            {
                int16_t b[2 * BLOC];
                for (int i = 0; i < BLOC; i++)
                {
                    b[2 * i] = (int16_t)(j + i - 32768);
                    b[2 * i + 1] = (int16_t)(32767 - j - i);
                }
                effets_bloc(&E, b);
                for (int i = 0; i < BLOC; i++)
                {
                    int v = j + i - 32768;
                    x[j + i] = b[2 * i];
                    recule += b[2 * i] < avant - 1;
                    avant = b[2 * i];
                    signe += (v > 100 && b[2 * i] < 0) || (v < -100 && b[2 * i] > 0);
                    signe += (v > 100 && b[2 * i + 1] > 0) || (v < -100 && b[2 * i + 1] < 0);
                }
            }
            VERIFIER(recule == 0 && signe == 0, "DRIVE %d, gain %d : %d reculs, %d signes perdus", g, r.tone.gain_auto,
                     recule, signe);
            if (!g && !niveau)
            {
                int faux = 0;
                for (int j = 32768 - 24576; j <= 32768 + 24576; j++)
                    faux += x[j] != j - 32768;
                VERIFIER(faux == 0, "TONE à zéro change %d valeurs sous le plafond", faux);
                VERIFIER(x[65535] > 30000 && x[0] < -30000, "le plein sort à %d et %d", x[0], x[65535]);
            }
        }
}

// SPACE

#define DECLIN_MAX (20 * 32768)
static float declin[DECLIN_MAX];

// La durée de la queue, jusqu'à −60 dB : après une bouffée de bruit d'un
// tiers de seconde, l'énergie qui reste à venir (Schroeder), en dB ; « pente » :
// d'après sa pente de −5 à −35 dB. « bas » et « haut » : un passe-bas et un
// passe-haut (Hz, 0 : aucun) avant de mesurer.
static double duree_queue(const effets_reglages_t *r, double bas, double haut, double *pente)
{
    int16_t b[2 * BLOC];
    repartir(&E, r, 0);
    for (int n = 0; n < BLOCS_S(0.33); n++)
    {
        for (int i = 0; i < BLOC; i++)
            b[2 * i] = b[2 * i + 1] = en16(0.9 * hasard());
        effets_bloc(&E, b);
    }
    int n = (int)((r->space.duree * 1.5 / 1000 + 0.4) * FE);
    n = n > DECLIN_MAX ? DECLIN_MAX : n / BLOC * BLOC;
    double kb = bas ? 1 - exp(-2 * M_PI * bas / FE) : 1, kh = haut ? 1 - exp(-2 * M_PI * haut / FE) : 0;
    double z[2][8] = { { 0 } };
    for (int j = 0; j < n; j += BLOC)
    {
        memset(b, 0, sizeof(b));
        effets_bloc(&E, b);
        for (int i = 0; i < BLOC; i++)
        {
            double e = 0;
            for (int c = 0; c < 2; c++)
            {
                double x = b[2 * i + c];
                for (int k = 0; k < 4; k++)     // quatre pôles de suite
                {
                    x = bas ? (z[c][k] += (x - z[c][k]) * kb) : x;
                    if (haut)
                    {
                        z[c][4 + k] += (x - z[c][4 + k]) * kh;
                        x -= z[c][4 + k];
                    }
                }
                e += x * x;
            }
            declin[j + i] = (float)e;
        }
    }
    double somme = 0;
    static double reste[DECLIN_MAX + 1];
    reste[n] = 0;
    for (int j = n - 1; j >= 0; j--)
        reste[j] = somme += declin[j];
    // La queue commence quand la dernière trame de la bouffée a passé PRE.
    int debut = (int)(r->space.avance * FE / 1000), t5 = 0, t35 = 0, t60 = 0;
    for (int j = debut; j < n; j++)
    {
        double d = 10 * log10(reste[j] / reste[debut] + 1e-30);
        t5 = d > -5 ? j : t5;
        t35 = d > -35 ? j : t35;
        t60 = d > -60 ? j : t60;
    }
    *pente = (t35 - t5) * 2 / FE;
    return (t60 - debut) / FE;
}

static void essai_space(void)
{
    titre("SPACE : −60 dB au temps demandé, à 10 % près");
    static const char *const NOMS[NB_SPACES] = { "Room", "Hall", "Plate", "Cloud" };
    static const int DUREES[] = { 300, 1000, 3200, 12000 };
    double pire = 0;
    for (int type = 0; type < NB_SPACES; type++)
        for (int taille = 0; taille <= 100; taille += 50)
            for (int k = 0; k < 4; k++)
            {
                effets_reglages_t r = reglages();
                r.space = (__typeof__(r.space)){ .marche = 1, .type = (uint8_t)type, .taille = (uint8_t)taille,
                                                 .duree = (uint16_t)DUREES[k], .mix = 100 };
                double pente, t = duree_queue(&r, 0, 0, &pente), veut = DUREES[k] / 1000.0;
                NOTER("  %-5s taille %3d, %4.1f s : %.2f s (pente %.2f)\n", NOMS[type], taille, veut, t, pente);
                if (fabs(t / veut - 1) > pire)
                    pire = fabs(t / veut - 1);
                VERIFIER(fabs(t / veut - 1) < 0.1, "%s, taille %d : −60 dB en %.2f s au lieu de %.1f", NOMS[type], taille,
                         t, veut);
            }
    NOTER("  au plus %.1f %% d'écart\n", pire * 100);

    // DAMP : le grave garde sa durée, l'aigu tombe plus vite, et d'autant plus.
    for (int type = 0; type < NB_SPACES; type++)
    {
        double avant = 1e9;
        for (int amorti = 0; amorti <= 100; amorti += 50)
        {
            effets_reglages_t r = reglages();
            r.space = (__typeof__(r.space)){ .marche = 1, .type = (uint8_t)type, .taille = 60, .duree = 3200,
                                             .amorti = (uint8_t)amorti, .avance = 20, .mix = 100 };
            double p, g = duree_queue(&r, 200, 0, &p), pa;
            duree_queue(&r, 0, 4000, &pa);
            NOTER("  %-5s DAMP %3d : le grave %.2f s, l'aigu %.2f s (pente)\n", NOMS[type], amorti, g, pa);
            VERIFIER(fabs(g / 3.2 - 1) < 0.1, "%s, DAMP %d : le grave dure %.2f s au lieu de 3,2", NOMS[type], amorti, g);
            VERIFIER(pa < avant * 0.7, "%s, DAMP %d : l'aigu dure %.2f s", NOMS[type], amorti, pa);
            avant = pa;
        }
    }

    // PRE : rien avant, tout de suite après. MIX : la réverbe d'un son tenu a
    // son niveau, quelle que soit DECAY.
    for (int avance = 0; avance <= 100; avance += 20)
    {
        effets_reglages_t r = reglages();
        r.space = (__typeof__(r.space)){ .marche = 1, .type = SPACE_PLATE, .taille = 50, .duree = 2000,
                                         .avance = (uint8_t)avance, .mix = 100 };
        repartir(&E, &r, 0);
        int premier = -1;
        for (int n = 0; n < BLOCS_S(0.2); n++)
        {
            int16_t b[2 * BLOC] = { 0 };
            if (!n)
                b[0] = b[1] = 32000;
            effets_bloc(&E, b);
            for (int i = 0; i < BLOC; i++)
                if (premier < 0 && abs(b[2 * i]) > 60)
                    premier = n * BLOC + i;
        }
        double ms = premier * 1000 / FE;
        NOTER("  PRE %3d ms : le premier écho à %.1f ms\n", avance, ms);
        // SPACE calcule deux blocs à la fois : 1 ms de retard, reprise sur PRE.
        VERIFIER(ms >= avance - 0.1 && ms < (avance ? avance + 0.5 : 1.1), "PRE %d ms : le premier écho à %.1f ms", avance,
                 ms);
    }
    for (int type = 0; type < NB_SPACES; type++)
        for (int k = 0; k < 4; k++)
        {
            effets_reglages_t r = reglages();
            r.space = (__typeof__(r.space)){ .marche = 1, .type = (uint8_t)type, .taille = 60, .duree = (uint16_t)DUREES[k],
                                             .mix = 100 };
            repartir(&E, &r, 0);
            double x2 = 0, gg = 0, dd = 0, gd = 0;
            int avant = BLOCS_S(DUREES[k] / 1000.0);
            for (int n = 0; n < avant + BLOCS_S(6); n++)
            {
                int16_t b[2 * BLOC];
                static double p;
                for (int i = 0; i < BLOC; i++)
                {
                    p += (hasard() - p) * 0.3;      // un bruit surtout sous 2 kHz : la réverbe s'arrête à 8
                    b[2 * i] = b[2 * i + 1] = en16(0.2 * p);
                    x2 += n >= avant ? (double)b[2 * i] * b[2 * i] : 0;
                }
                effets_bloc(&E, b);
                for (int i = 0; i < BLOC && n >= avant; i++)
                {
                    gg += (double)b[2 * i] * b[2 * i];
                    dd += (double)b[2 * i + 1] * b[2 * i + 1];
                    gd += (double)b[2 * i] * b[2 * i + 1];
                }
            }
            double g = db(sqrt(gg / x2)), d = db(sqrt(dd / x2)), corr = gd / sqrt(gg * dd);
            NOTER("  %-5s %4.1f s : %+.1f et %+.1f dB, corrélation %.2f\n", NOMS[type], DUREES[k] / 1000.0, g, d, corr);
            VERIFIER(fabs(g) < 2 && fabs(d) < 2, "%s, %d ms : la réverbe d'un bruit tenu à %+.1f et %+.1f dB", NOMS[type],
                     DUREES[k], g, d);
            // Courte, elle est surtout faite des premiers échos, que les deux
            // côtés partagent.
            VERIFIER(fabs(corr) < (k ? 0.3 : 0.4), "%s, %d ms : la gauche et la droite se ressemblent (%.2f)", NOMS[type], DUREES[k],
                     corr);
        }
}

// Une entrée pleine

static effets_reglages_t au_plus_fort(void)
{
    effets_reglages_t r = reglages();
    r.chorus = (__typeof__(r.chorus)){ .marche = 1, .type = CHORUS_RICH, .vitesse = 50, .profondeur = 100, .largeur = 0,
                                       .mix = 50 };
    r.space = (__typeof__(r.space)){ .marche = 1, .type = SPACE_ROOM, .taille = 0, .duree = 12000, .mix = 50 };
    r.tone.marche = 1;
    r.tone.grave = r.tone.milieu = r.tone.aigu = 12;
    r.tone.milieu_hz = 100;
    r.tone.gain_auto = 32767;
    return r;
}

static double onde(int sorte, double hz, int t)
{
    double p = fmod(hz * t / FE, 1);
    switch (sorte)
    {
        case 0: return p < 0.5 ? 1 : -1;
        case 1: return sin(2 * M_PI * p);
        case 2: return hasard() > 0 ? 1 : -1;
        default: return 1;
    }
}

static void essai_plein(void)
{
    titre("une entrée pleine sature sans jamais replier");
    // Le pire des réglages et des ondes à plein : un entier qui déborde
    // arrêterait l'essai (voir en tête). Les états restent loin du bord.
    double marge = 0;
    int16_t b[2 * BLOC];
    for (int type = 0; type < NB_SPACES; type++)
        for (int k = 0; k < 24; k++)
        {
            effets_reglages_t r = au_plus_fort();
            r.space.type = (uint8_t)type;
            r.space.mix = k & 1 ? 100 : 50;
            r.chorus.type = (uint8_t)(k % NB_CHORUS);
            r.tone.grain = k % 5 == 4 ? 100 : 0;
            r.tone.milieu_hz = k & 2 ? 100 : (k & 4 ? 6000 : 1000);
            repartir(&E, &r, 0);
            double hz = 25 * pow(2, (k / 4) * 1.4);
            for (int n = 0; n < BLOCS_S(6); n++)
            {
                for (int i = 0; i < BLOC; i++)
                {
                    double x = onde(k % 4, hz, n * BLOC + i);
                    b[2 * i] = en16(x);
                    b[2 * i + 1] = en16(k & 8 ? -x : x);
                }
                effets_bloc(&E, b);
            }
            for (size_t i = 0; i < sizeof(E.lignes) / 4; i++)
                marge = fmax(marge, fabs(E.lignes[i] / 2147483648.0));
            for (int c = 0; c < 2; c++)
                for (int i = 0; i < 4; i++)
                    marge = fmax(marge, fabs(E.tone.etat[c][i] / 2147483648.0));
        }
    NOTER("  l'état le plus fort : %.1f %% de ce que tient un mot\n", marge * 100);
    VERIFIER(marge < 0.5, "un état monte à %.0f %% de ce que tient un mot", marge * 100);

    // Seize fois plus fort, le même son, ou le plafond : tant que rien ne
    // déborde, la sortie est celle d'une entrée seize fois plus faible, seize
    // fois plus forte ; au-delà, elle est au plafond, du même côté.
    for (int cas = 0; cas < 3; cas++)
    {
        effets_reglages_t r = reglages();
        r.chorus.marche = cas == 0;
        r.space.marche = cas == 1;
        r.tone.marche = cas == 2;
        r.chorus.mix = 60;
        r.chorus.largeur = 0;
        r.space.mix = 100;
        r.space.duree = 6000;
        r.tone.grave = 12;
        r.tone.milieu = 6;
        r.tone.aigu = 6;
        repartir(&E, &r, 0);
        repartir(&F, &r, 0);
        int faux = 0, plafonnes = 0;
        double ecart = 0;
        for (int n = 0; n < BLOCS_S(8); n++)
        {
            int16_t petit[2 * BLOC];
            for (int i = 0; i < 2 * BLOC; i++)
            {
                int v = (int)floor(2047.9 * onde(i & 1 ? 1 : 0, i & 1 ? 97 : 55, n * BLOC + i / 2));
                petit[i] = (int16_t)v;
                b[i] = (int16_t)(16 * v);
            }
            effets_bloc(&E, petit);
            effets_bloc(&F, b);
            for (int i = 0; i < 2 * BLOC; i++)
            {
                double veut = 16.0 * petit[i];
                if (fabs(veut) < 24000)
                {
                    ecart = fmax(ecart, fabs(veut - b[i]));
                    faux += fabs(veut - b[i]) > 200;
                }
                else
                {
                    plafonnes++;
                    faux += b[i] * veut < 0 || abs(b[i]) < 23800;
                }
            }
        }
        NOTER("  module %d : %d échantillons au plafond, ailleurs %.0f d'écart au plus\n", cas, plafonnes, ecart);
        VERIFIER(faux == 0, "module %d : %d échantillons repliés", cas, faux);
        VERIFIER(plafonnes > 1000, "module %d : l'entrée n'a pas saturé (%d)", cas, plafonnes);
    }
}

// Le temps long

static void essai_heure(void)
{
    titre("une heure de bruit, puis le silence");
    effets_reglages_t r = reglages();
    r.chorus.marche = r.space.marche = r.tone.marche = 1;
    r.space.duree = 12000;
    r.space.mix = 60;
    r.tone.grave = 6;
    r.tone.milieu = 6;
    r.tone.milieu_hz = 100;
    r.tone.aigu = 3;
    r.tone.grain = 20;
    repartir(&E, &r, 0);
    enum { TRANCHES = 60 };
    double efficace[TRANCHES], moyenne[TRANCHES];
    int16_t b[2 * BLOC];
    uint32_t h = 12345;
    for (int m = 0; m < TRANCHES; m++)
    {
        int64_t e = 0, s = 0;
        int blocs = BLOCS_S(60);
        for (int n = 0; n < blocs; n++)
        {
            // Un quart du plein, de moyenne nulle de chaque côté : ce qui
            // resterait de continu viendrait du calcul.
            for (int i = 0; i < BLOC; i += 2)
                for (int c = 0; c < 2; c++)
                {
                    int16_t x = (int16_t)((int32_t)hasard_suivant(&h) >> 18);
                    b[2 * i + c] = x;
                    b[2 * i + 2 + c] = (int16_t)-x;
                }
            effets_bloc(&E, b);
            for (int i = 0; i < 2 * BLOC; i++)
            {
                e += (int32_t)b[i] * b[i];
                s += b[i];
            }
        }
        efficace[m] = sqrt((double)e / (blocs * 2.0 * BLOC));
        moyenne[m] = (double)s / (blocs * 2.0 * BLOC);
    }
    double lo = 1e9, hi = 0, dc = 0;
    for (int m = 1; m < TRANCHES; m++)
    {
        lo = fmin(lo, efficace[m]);
        hi = fmax(hi, efficace[m]);
        dc = fmax(dc, fabs(moyenne[m]));
    }
    NOTER("  de minute en minute : %.2f dB d'écart, %.1f de composante continue au plus (sur 32 768)\n", db(hi / lo), dc);
    VERIFIER(db(hi / lo) < 0.2, "le niveau dérive de %.2f dB en une heure", db(hi / lo));
    VERIFIER(dc < 8, "la moyenne monte à %.1f sur 32 768", dc);
    VERIFIER(fabs(efficace[1] / efficace[TRANCHES - 1] - 1) < 0.02, "la dernière minute à %.1f, la deuxième à %.1f",
             efficace[TRANCHES - 1], efficace[1]);

    // Puis le silence : la queue tombe, et finit à zéro pour de bon.
    int crete = 0, dernier = 0;
    for (int n = 0; n < BLOCS_S(40); n++)
    {
        memset(b, 0, sizeof(b));
        effets_bloc(&E, b);
        for (int i = 0; i < 2 * BLOC; i++)
        {
            if (b[i])
                dernier = n;
            if (n > BLOCS_S(24) && abs(b[i]) > crete)
                crete = abs(b[i]);
        }
    }
    NOTER("  le silence : à zéro après %.1f s ; crête après 24 s : %d\n", dernier * BLOC / FE, crete);
    VERIFIER(crete < 1.04, "24 s après, la crête est encore à %d (%.0f dB)", crete, db(crete / 32768.0));
    VERIFIER(dernier < BLOCS_S(36), "encore %.1f s après, quelque chose sort", dernier * BLOC / FE);
    int reste = 0;
    for (size_t i = 0; i < sizeof(E.lignes) / 4; i++)
        reste += E.lignes[i] != 0;
    for (size_t i = 0; i < sizeof(E.retards) / 2; i++)
        reste += E.retards[i] != 0;
    VERIFIER(reste == 0, "le silence n'a pas vidé les mémoires : %d mots", reste);
    // Et le son revient : un bloc fort, la réverbe repart.
    for (int n = 0; n < BLOCS_S(0.2); n++)
    {
        for (int i = 0; i < 2 * BLOC; i++)
            b[i] = n ? 0 : 12000;
        effets_bloc(&E, b);
        for (int i = 0; i < 2 * BLOC && n > BLOCS_S(0.1); i++)
            reste += abs(b[i]) > 20;
    }
    VERIFIER(reste > 100, "après le silence, la réverbe ne repart pas (%d)", reste);
}

static void essai_nul(void)
{
    titre("une entrée nulle rend moins que −90 dB");
    int16_t b[2 * BLOC];
    int pire = 0;
    for (int k = 0; k < 48; k++)
    {
        effets_reglages_t r = au_plus_fort();
        r.space.type = (uint8_t)(k % NB_SPACES);
        r.space.taille = k & 4 ? 100 : 0;
        r.space.amorti = k & 8 ? 60 : 0;
        r.chorus.type = (uint8_t)(k % NB_CHORUS);
        r.tone.gain_auto = TONE_GAIN_UN;
        r.tone.grain = k & 16 ? 50 : 0;
        repartir(&E, &r, 0);
        // Rien n'est jamais entré ; puis un bruit d'une seconde, et on attend
        // que la queue soit tombée de 100 dB.
        int crete = 0;
        for (int n = 0; n < BLOCS_S(2); n++)
        {
            memset(b, 0, sizeof(b));
            effets_bloc(&E, b);
            for (int i = 0; i < 2 * BLOC; i++)
                crete = abs(b[i]) > crete ? abs(b[i]) : crete;
        }
        VERIFIER(crete == 0, "réglage %d : du silence sort %d", k, crete);
        for (int n = 0; n < BLOCS_S(1); n++)
        {
            for (int i = 0; i < 2 * BLOC; i++)
                b[i] = en16(0.3 * hasard());
            effets_bloc(&E, b);
        }
        crete = 0;
        int attente = BLOCS_S(12.0 * 110 / 60);
        for (int n = 0; n < attente + BLOCS_S(1); n++)
        {
            memset(b, 0, sizeof(b));
            effets_bloc(&E, b);
            E.calme = 0;            // sans la coupure du silence : c'est le calcul qu'on regarde
            for (int i = 0; i < 2 * BLOC && n >= attente; i++)
                crete = abs(b[i]) > crete ? abs(b[i]) : crete;
        }
        pire = crete > pire ? crete : pire;
        VERIFIER(db(crete / 32768.0) < -90, "réglage %d : il reste %d (%.0f dB)", k, crete, db(crete / 32768.0));
    }
    NOTER("  le pire : %d sur 32 768\n", pire);
}

// La boucle

// Une entrée périodique, « avance » trames de passées ; l'écart entre une
// boucle et la suivante, en dB sous le son.
static double couture(const effets_reglages_t *r, uint32_t boucle, bool calee, uint32_t avance)
{
    static int16_t entre[8 * 32768 * 2], une[8 * 32768 * 2];
    uint32_t h = 777;
    double p[2] = { 0 };
    for (uint32_t i = 0; i < 2 * boucle; i++)
    {
        p[i & 1] += ((int32_t)hasard_suivant(&h) / 2147483648.0 - p[i & 1]) * 0.3;
        entre[i] = en16(0.4 * p[i & 1]);
    }
    repartir(&E, r, calee ? boucle : 0);
    int16_t b[2 * BLOC];
    uint32_t t = 0;
    uint32_t boucles = (avance + boucle - 1) / boucle;
    double e = 0, s = 0;
    for (uint32_t k = 0; k < boucles + 2; k++)
        for (t = 0; t < boucle; t += BLOC)
        {
            memcpy(b, entre + 2 * t, sizeof(b));
            effets_bloc(&E, b);
            if (k == boucles)
                memcpy(une + 2 * t, b, sizeof(b));
            else if (k == boucles + 1)
                for (int i = 0; i < 2 * BLOC; i++)
                {
                    double d = b[i] - une[2 * t + i];
                    e += d * d;
                    s += (double)b[i] * b[i];
                }
        }
    return 10 * log10(e / s + 1e-15);
}

static void essai_boucle(void)
{
    titre("une entrée périodique : l'état en fin de boucle retrouve celui du début");
    effets_reglages_t tous = reglages();
    tous.chorus.marche = tous.space.marche = tous.tone.marche = 1;
    tous.tone.grave = 6;
    tous.tone.grain = 30;
    static const int SECONDES[] = { 1, 2, 4 };
    for (int k = 0; k < 3; k++)
    {
        uint32_t boucle = (uint32_t)BLOCS_S(SECONDES[k]) * BLOC;
        effets_reglages_t r = reglages();
        r.chorus.marche = 1;
        r.chorus.vitesse = 37;
        r.chorus.profondeur = 100;
        double c = couture(&r, boucle, true, effets_memoire(&r)), libre = couture(&r, boucle, false, effets_memoire(&r));
        r = reglages();
        r.space.marche = 1;
        r.space.amorti = 0;
        double s = couture(&r, boucle, true, effets_memoire(&r)), slibre = couture(&r, boucle, false, effets_memoire(&r));
        double t = couture(&tous, boucle, true, effets_memoire(&tous));
        double tt = couture(&tous, boucle, true, 3 * effets_memoire(&tous));
        NOTER("  %d s : CHORUS %.0f dB (sans la boucle %.0f), SPACE %.0f (%.0f), les trois %.0f, plus tard %.0f\n",
              SECONDES[k], c, libre, s, slibre, t, tt);
        VERIFIER(c < -80, "%d s, CHORUS : la boucle se referme à %.0f dB", SECONDES[k], c);
        VERIFIER(s < -60, "%d s, SPACE : la boucle se referme à %.0f dB", SECONDES[k], s);
        VERIFIER(t < -60, "%d s, les trois : la boucle se referme à %.0f dB", SECONDES[k], t);
        VERIFIER(tt < -70, "%d s, les trois, bien plus tard : %.0f dB", SECONDES[k], tt);
        VERIFIER(libre > -45 && slibre > -45, "%d s : sans la boucle, %.0f et %.0f dB : l'essai ne voit rien", SECONDES[k],
                 libre, slibre);
    }
    // Ce que fait le rendu : une boucle de 4 s rendue deux fois, la seconde
    // gardée. Elle vaut pour les queues de la planche (3,2 s) ; au-delà,
    // effets_memoire dit combien de boucles passer.
    uint32_t boucle = (uint32_t)BLOCS_S(4) * BLOC;
    double d = couture(&tous, boucle, true, boucle);
    VERIFIER(d < -60, "4 s, DECAY 3,2 s, la seconde boucle : %.0f dB", d);
    tous.space.duree = 12000;
    double l = couture(&tous, boucle, true, boucle), m = couture(&tous, boucle, true, effets_memoire(&tous));
    NOTER("  4 s, la seconde boucle : DECAY 3,2 s %.0f dB ; 12 s %.0f dB, et %.0f après effets_memoire\n", d, l, m);
    VERIFIER(m < -60, "4 s, DECAY 12 s, après effets_memoire : %.0f dB", m);
}

// Régler en jouant

// Le plus grand à-coup d'un sinus grave : sa dérivée seconde, au-dessus de
// celle du sinus, en dB sous lui.
typedef struct
{
    double y1[2], y2[2], pire;
} acoup_t;

static void acoup(acoup_t *a, const int16_t b[2 * BLOC])
{
    for (int i = 0; i < 2 * BLOC; i++)
    {
        int c = i & 1;
        double d = b[i] - 2 * a->y1[c] + a->y2[c];
        a->pire = fmax(a->pire, fabs(d));
        a->y2[c] = a->y1[c];
        a->y1[c] = b[i];
    }
}

static void essai_glisse(void)
{
    titre("régler en jouant, sans clic");
    static const char *const NOMS[] = { "rien ne bouge", "CHORUS s'allume et s'éteint", "CHORUS : MIX", "CHORUS : TYPE, DEPTH, RATE, WIDTH",
                                        "SPACE s'allume et s'éteint", "SPACE : MIX", "SPACE : SIZE, TYPE, PRE", "SPACE : DECAY, DAMP",
                                        "TONE s'allume et s'éteint", "TONE : LOW, MID, HIGH", "TONE : MID AT", "TONE : DRIVE, LEVEL" };
    double calme = 0;
    for (int cas = 0; cas < 12; cas++)
    {
        effets_reglages_t r = reglages();
        r.chorus.marche = cas != 1;
        r.space.marche = cas != 4;
        r.tone.marche = cas != 8;
        r.tone.grave = 6;
        r.tone.grain = 30;
        repartir(&E, &r, 0);
        acoup_t a = { .pire = 0 };
        for (int n = 0; n < BLOCS_S(8); n++)
        {
            int16_t b[2 * BLOC];
            for (int i = 0; i < BLOC; i++)
                b[2 * i] = b[2 * i + 1] = en16(0.2 * sin(2 * M_PI * 110 * (n * BLOC + i) / FE));
            if (n % 97 == 0)
            {
                bool pair = n / 97 % 2;
                switch (cas)
                {
                    case 1: r.chorus.marche ^= 1; break;
                    case 2: r.chorus.mix = pair ? 100 : 0; break;
                    case 3:
                        r.chorus.type = (uint8_t)(n / 97 % NB_CHORUS);
                        r.chorus.profondeur = pair ? 100 : 0;
                        r.chorus.vitesse = pair ? 500 : 30;
                        r.chorus.largeur = pair ? 100 : 0;
                        break;
                    case 4: r.space.marche ^= 1; break;
                    case 5: r.space.mix = pair ? 100 : 0; break;
                    case 6:
                        r.space.taille = pair ? 100 : 20;
                        r.space.type = (uint8_t)(n / 194 % NB_SPACES);
                        r.space.avance = pair ? 0 : 70;
                        break;
                    case 7:
                        r.space.duree = pair ? 12000 : 300;
                        r.space.amorti = pair ? 100 : 0;
                        break;
                    case 8: r.tone.marche ^= 1; break;
                    case 9:
                        r.tone.grave = pair ? 6 : -6;       // plus fort, le sinus lui-même monterait trop
                        r.tone.milieu = pair ? -12 : 12;
                        r.tone.aigu = pair ? 12 : -12;
                        break;
                    case 10:
                        r.tone.milieu = 12;
                        r.tone.milieu_hz = pair ? 100 : 8000;
                        break;
                    case 11:
                        r.tone.grain = pair ? 50 : 0;       // plus fort, le grain lui-même fait des coins
                        r.tone.gain_auto = pair ? 5000 : 3000;
                        break;
                    default: break;
                }
                effets_regler(&E, &r);
            }
            effets_bloc(&E, b);
            acoup(&a, b);
            if (n == 8)
                a.pire = 0;             // le sinus vient de partir
        }
        double d = db(a.pire / (0.2 * 32768));
        if (!cas)
            calme = d;
        NOTER("  %-36s %.0f dB\n", NOMS[cas], d);
        VERIFIER(d < -34, "%s : un à-coup à %.0f dB sous le son (%.0f au repos)", NOMS[cas], d, calme);
    }
}

static void essai_hasard(void)
{
    titre("au hasard : rien ne déborde, et le même départ donne le même son");
    int16_t b[2 * BLOC];
    for (int tour = 0; tour < 2000; tour++)
    {
        uint32_t depart = graine;
        uint32_t somme[2] = { 0, 0 };
        for (int passe = 0; passe < 2; passe++)
        {
            graine = depart;
            if (passe)
                bloc_au_hasard(b);      // l'état d'avant ne compte pas
            graine = depart;
            effets_reglages_t r;
            for (int c = 0; c < 6; c++)
            {
                uint8_t *o = (uint8_t *)&r;
                for (size_t i = 0; i < sizeof(r); i++)
                    o[i] = (uint8_t)(hasard_suivant(&graine) >> 9);     // des réglages impossibles aussi
                uint32_t h = hasard_suivant(&graine);
                r.chorus.marche = h & 1;
                r.space.marche = (h >> 1) & 1;
                r.tone.marche = (h >> 2) & 1;
                if (c == 0)
                {
                    effets_boucle(&E, h & 8 ? (h >> 8) : 0);
                    effets_regler(&E, &r);
                    effets_vider(&E);
                }
                else
                {
                    if (h & 16)
                        effets_boucle(&E, (h >> 5) & 0x1FFFF);
                    effets_regler(&E, &r);
                }
                for (int n = 0; n < 12; n++)
                {
                    if (h & 0x60)
                        bloc_au_hasard(b);
                    else
                        memset(b, 0, sizeof(b));
                    effets_bloc(&E, b);
                    for (int i = 0; i < 2 * BLOC; i++)
                        somme[passe] = somme[passe] * 31 + (uint16_t)b[i];
                }
            }
        }
        VERIFIER(somme[0] == somme[1], "tour %d : deux rendus différents", tour);
    }
    VERIFIER(effets_tone_reponse(&E.r, 0) < 1000 && effets_tone_reponse(&E.r, 40000) < 1000, "la courbe aux bords");
}

int main(int argc, char **argv)
{
    chiffres = argc > 1 && !strcmp(argv[1], "chiffres");
    essai_eteint();
    essai_chorus();
    essai_tone();
    essai_grain();
    essai_space();
    essai_plein();
    essai_nul();
    essai_boucle();
    essai_glisse();
    essai_hasard();
    essai_heure();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
