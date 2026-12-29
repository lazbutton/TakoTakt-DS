// TakoTakt DS : le banc du moteur (make BANC=1). Mesure le temps de calcul du
// son, sans écran ni réseau : une seconde de son par essai, en part du
// processeur de la DS (67 MHz). Sert à comparer deux façons de calculer.
// Chaque ligne va aussi au journal de l'émulateur : melonDS lancé d'un
// terminal l'y écrit (outils/mesurer.sh).

#ifdef BANC

#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>

#include <nds.h>

#include "../coeur/projet.h"
#include "../coeur/synthe.h"

static int16_t tampon[BLOC * 2];

// À l'écran et au journal.
static void dire(const char *format, ...) __attribute__((format(printf, 1, 2)));

static void dire(const char *format, ...)
{
    char t[64];
    va_list va;
    va_start(va, format);
    vsnprintf(t, sizeof(t), format, va);
    va_end(va);
    printf("%s", t);
    fprintf(stderr, "%s", t);
}

#if SAMPLES
static const sample_t *source;      // la piste le joue à la place de ses oscillateurs ; NULL : eux
#endif

// Une seconde de son avec « n » notes du préréglage « pre » (modifié par
// « id = val » si id >= 0, joué en poly) ; rend la part du processeur en
// dixièmes de %.
// (« en_plus » : d'autres réglages, des paires id, valeur, finies par −1.)
static const int8_t *en_plus;

static int mesurer(const char *pre, int id, int val, int n)
{
    synthe_init();
    synthe_solo(n > NB_VOIX);
    patch_t p = PREREGLAGES[prereglage_nomme(pre)].patch;
    p.p[P_JEU] = 0;
    if (id >= 0)
        p.p[id] = (uint8_t)val;
    for (const int8_t *q = en_plus; q && *q >= 0; q += 2)
        p.p[q[0]] = (uint8_t)q[1];
    synthe_patch(0, &p);
#if SAMPLES
    synthe_sample(0, source);
#endif
    for (int i = 0; i < n; i++)
        synthe_note_on(0, 36 + i * 3, 100);
    for (int i = 0; i < 64; i++)
        synthe_bloc(tampon);
    cpuStartTiming(0);
    for (int i = 0; i < FREQ_ECH / BLOC; i++)
        synthe_bloc(tampon);
    uint32_t t = cpuEndTiming();
    return (int)((uint64_t)t * 1000 / BUS_CLOCK);
}

static void ligne(const char *nom, const char *pre, int id, int val)
{
    printf("%s…\r", nom);
    int a = mesurer(pre, id, val, 1), b = mesurer(pre, id, val, 8), c = mesurer(pre, id, val, NB_VOIX_SOLO);
    int voix = (b - a) * 10 / 7;    // centièmes de % par voix
    dire("%-10s%3d,%d%3d,%d%3d,%d %d,%02d\n", nom, a / 10, a % 10, b / 10, b % 10,
           c / 10, c % 10, voix / 100, voix % 100);
}

#if SAMPLES
// Le même son et les mêmes notes, d'un sample d'une seconde en boucle, en mono
// ou en stéréo (sa racine au milieu : presque toutes les notes transposent).
static void ligne_sample(const char *nom, int canaux)
{
    const int trames = SAMPLE_FREQ_PLEINE;
    int16_t *ech = malloc((size_t)trames * canaux * sizeof(int16_t));
    for (int i = 0; i < trames * canaux; i++)
        ech[i] = (int16_t)(i * 263);
    sample_t s = { .frequence = SAMPLE_FREQ_PLEINE, .canaux = (uint8_t)canaux, .nb_zones = 1,
                   .zones = { { .ech = ech, .boucle = (uint32_t)trames, .racine = 60, .derniere = 127 } } };
    source = &s;
    ligne(nom, "Pad chaud", -1, 0);
    source = NULL;
    synthe_init();
    free(ech);
}
#endif

// La batterie : « n » fûts qui sonnent sans cesse (relancés dès qu'ils
// s'éteignent), sans voix, envoyés ou non à l'écho ; en dixièmes de %
// (l'écho compris, comme dès que quelque chose sonne).
static int mesurer_batterie(int n, int echo)
{
    synthe_init();
    batterie_t b;
    batterie_vide(&b);
    for (int f = 0; f < NB_FUTS; f++)
    {
        synthe_batterie(f, 0, b.son[f]);
        synthe_batterie_echo(f, echo);
    }
    cpuStartTiming(0);
    for (int i = 0; i < FREQ_ECH / BLOC; i++)
    {
        for (int f = 0; f < n; f++)
            if (!synthe_frappe_en_cours(f))
                synthe_frappe(f, 100, 0);
        synthe_bloc(tampon);
    }
    uint32_t t = cpuEndTiming();
    return (int)((uint64_t)t * 1000 / BUS_CLOCK);
}

// Un mélange : 4 notes du « Pad chaud » (écho compris) et les trois fûts
// relancés sans cesse, envoyés à l'écho, sur la sortie casque « mode » ; en
// dixièmes de %.
static int mesurer_casque(int mode)
{
    synthe_init();
    synthe_casque(mode);
    patch_t p = PREREGLAGES[prereglage_nomme("Pad chaud")].patch;
    p.p[P_JEU] = 0;
    synthe_patch(0, &p);
    for (int i = 0; i < 4; i++)
        synthe_note_on(0, 48 + i * 4, 100);
    batterie_t b;
    batterie_vide(&b);
    for (int f = 0; f < NB_FUTS; f++)
    {
        synthe_batterie(f, 0, b.son[f]);
        synthe_batterie_echo(f, 64);
    }
    for (int i = 0; i < 64; i++)
        synthe_bloc(tampon);
    cpuStartTiming(0);
    for (int i = 0; i < FREQ_ECH / BLOC; i++)
    {
        for (int f = 0; f < NB_FUTS; f++)
            if (!synthe_frappe_en_cours(f))
                synthe_frappe(f, 100, 0);
        synthe_bloc(tampon);
    }
    uint32_t t = cpuEndTiming();
    synthe_casque(CASQUE_STEREO);
    return (int)((uint64_t)t * 1000 / BUS_CLOCK);
}

// Le calcul d'un son de batterie, en dixièmes de ms : le plus long (le kick
// au plus long déclin), pour le son Rond (0) ou le Tek (4).
static int mesurer_calcul(int modele)
{
    batterie_t b;
    batterie_vide(&b);
    b.son[FUT_KICK][SON_DECLIN] = 127;
    synthe_init();
    cpuStartTiming(0);
    synthe_batterie(FUT_KICK, modele, b.son[FUT_KICK]);
    uint32_t t = cpuEndTiming();
    return (int)((uint64_t)t * 10000 / BUS_CLOCK);
}

// Celui de chacun des sons d'un fût : le plus long, aux réglages d'un projet
// neuf puis au plus long déclin.
static void mesurer_calculs(int fut)
{
    batterie_t b;
    batterie_vide(&b);
    int pire[2] = { 0, 0 }, lui[2] = { 0, 0 };
    for (int long_ = 0; long_ < 2; long_++)
        for (int m = 0; m < nb_modeles_fut(fut); m++)
        {
            if (long_)
                b.son[fut][SON_DECLIN] = 127;
            synthe_init();
            cpuStartTiming(0);
            synthe_batterie(fut, m, b.son[fut]);
            const int t = (int)((uint64_t)cpuEndTiming() * 10000 / BUS_CLOCK);
            if (t > pire[long_])
            {
                pire[long_] = t;
                lui[long_] = m;
            }
        }
    dire("%s : %d,%d (son %d), long %d,%d (%d)\n", NOMS_FUTS[fut], pire[0] / 10, pire[0] % 10, lui[0] + 1, pire[1] / 10, pire[1] % 10, lui[1] + 1);
}

int main(void)
{
    consoleDemoInit();
    consoleDebugInit(DebugDevice_NOCASH);
    defaultExceptionHandler();
    dire("Banc du moteur, en part du CPU\n");
    dire("            1v   8v  %dv /voix\n", NB_VOIX_SOLO);
    int z = mesurer("Pad chaud", -1, 0, 0);
    dire("Echo seul %3d,%d\n", z / 10, z % 10);
    ligne("Scie+scie", "Pad chaud", -1, 0);
    ligne("Carre", "Lead carré", -1, 0);
    ligne("Scie+carre", "Basse ronde", -1, 0);
    ligne("Sinus", "Orgue", -1, 0);
    ligne("Bruit+sat", "Pad chaud", P_SATURATION, 80);
    ligne("Passe-haut", "Pad chaud", P_FILTRE, 2);
    ligne("Sub", "Reese", P_UNISSON, 0);
    ligne("Sync", "Sync lead", -1, 0);
    ligne("FM", "Piano FM", -1, 0);
    ligne("Anneau", "Métal", -1, 0);
    // Les réglages de la version 10, sur les deux scies.
    static const int8_t PLI[] = { P_SATURATION, 80, -1 }, DEUX_LFO[] = { P_LFO_FILTRE, 40, P_LFO2_VOLUME, 60, -1 };
    ligne("Bas 24", "Pad chaud", P_FILTRE, 3);
    ligne("Creux", "Pad chaud", P_FILTRE, 4);
    en_plus = PLI;
    ligne("Pli", "Pad chaud", P_SATUR_SORTE, 2);
    en_plus = DEUX_LFO;
    ligne("2 LFO", "Pad chaud", P_LFO_HAUTEUR, 10);
    en_plus = NULL;
    ligne("Lo-fi", "Pad chaud", P_LOFI, 60);
    ligne("Env haut.", "Pad chaud", P_ENV_MOD, 80);
#if SAMPLES
    ligne_sample("Sample", 1);
    ligne_sample("Samp. st.", 2);
#endif
    printf("Batterie…\r");
    int b1 = mesurer_batterie(1, 0), b3 = mesurer_batterie(3, 0), c = mesurer_calcul(0), ct = mesurer_calcul(4);
    int e1 = mesurer_batterie(1, 64), e3 = mesurer_batterie(3, 64);
    int fut = (b3 - b1) * 10 / 2, fut_e = (e3 - e1) * 10 / 2;     // centièmes de % par fût
    dire("Batterie %2d,%d 3f%3d,%d /fut %d,%02d\n", b1 / 10, b1 % 10, b3 / 10, b3 % 10, fut / 100, fut % 100);
    dire("+ echo   %2d,%d 3f%3d,%d /fut %d,%02d\n", e1 / 10, e1 % 10, e3 / 10, e3 % 10, fut_e / 100,
           fut_e % 100);
    dire("Calcul kick 0,8 s : %d,%d ms\n", c / 10, c % 10);
    dire("Calcul Tek  0,8 s : %d,%d ms\n", ct / 10, ct % 10);
    for (int f = 0; f < NB_FUTS; f++)
        mesurer_calculs(f);
    printf("Sortie…\r");
    int s0 = mesurer_casque(CASQUE_STEREO), s1 = mesurer_casque(CASQUE_CLIC), s2 = mesurer_casque(CASQUE_SEPARE);
    dire("4v+3f st%3d,%d clic%3d,%d sep%3d,%d\n", s0 / 10, s0 % 10, s1 / 10, s1 % 10, s2 / 10, s2 % 10);
    dire("Fini.\n");
    while (1)
        swiWaitForVBlank();
}

#endif
