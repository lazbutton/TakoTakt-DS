// TakoTakt DS : essais du lecteur de sample (synthe_sample, -DSAMPLES).
//
// Compilé deux fois : sample, avec les voix de la DS, et sample_32, avec les
// 32 voix et le calcul fin de l'iPhone, comme le Lab. « ./sample 20000 » fait
// autant de graines de l'essai au hasard (2 000 sinon).
//
// Ce qu'on compare au bit près, chaque fois que c'est possible : un sample
// contre l'oscillateur dont il est la copie, une boucle contre la même
// déroulée. Les échantillons sont dans des blocs de mémoire à leur taille
// exacte, rendus dès que le synthé n'en a plus besoin : AddressSanitizer
// arrête l'essai à la première lecture au-dehors.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../source/coeur/synthe_interne.h"

static int echecs, essais;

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

static void titre(const char *t)
{
    printf("[essai] %s\n", t);
}

// Le synthé au repos, avec un patch neutre partout : un sinus, le filtre
// ouvert, l'attaque et la relâche les plus courtes, rien d'autre.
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
    return p;
}

static void preparer(const patch_t *p)
{
    synthe_init();
    synthe_echo(FREQ_ECH / 4, 0, 0);
    synthe_volume(127);
    for (int t = 0; t < NB_PISTES; t++)
        synthe_patch(t, p);
}

// n blocs, gauche et droite à la suite dans g et d (qui peuvent être NULL).
static void rendre(int n, int16_t *g, int16_t *d)
{
    int16_t s[2 * BLOC];
    for (int b = 0; b < n; b++)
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

static uint32_t graine = 0x5A3E1E;
static uint32_t au_hasard(uint32_t n)
{
    return (hasard_suivant(&graine) >> 8) % n;
}

static int16_t *echantillons(uint32_t trames, int canaux)
{
    return malloc(trames * (uint32_t)canaux * sizeof(int16_t));
}

// Un sample d'une zone.
static sample_t une_zone(const int16_t *ech, uint32_t tete, uint32_t boucle, int canaux, int racine)
{
    sample_t s;
    memset(&s, 0, sizeof(s));
    s.frequence = SAMPLE_FREQ_PLEINE;
    s.canaux = (uint8_t)canaux;
    s.nb_zones = 1;
    s.zones[0] = (sample_zone_t){ ech, tete, boucle, (uint8_t)racine, 0, 127 };
    return s;
}

// Un sinus de cette pulsation (radians par trame) ajusté à n trames : son
// amplitude, et ce qui reste une fois ôté, en rms et au pire.
typedef struct
{
    double amplitude, reste, pire;
} raie_t;

static raie_t raie(const int16_t *x, int n, double w)
{
    // Moindres carrés sur cosinus, sinus et constante.
    double a[3][4] = { { 0 } };
    for (int i = 0; i < n; i++)
    {
        double v[4] = { cos(w * i), sin(w * i), 1.0, x[i] };
        for (int l = 0; l < 3; l++)
            for (int c = 0; c < 4; c++)
                a[l][c] += v[l] * v[c];
    }
    for (int l = 0; l < 3; l++)
        for (int m = 0; m < 3; m++)
            if (m != l)
            {
                double k = a[m][l] / a[l][l];
                for (int c = 0; c < 4; c++)
                    a[m][c] -= k * a[l][c];
            }
    double co = a[0][3] / a[0][0], si = a[1][3] / a[1][1], dc = a[2][3] / a[2][2], somme = 0, pire = 0;
    for (int i = 0; i < n; i++)
    {
        double e = fabs(x[i] - co * cos(w * i) - si * sin(w * i) - dc);
        somme += e * e;
        if (e > pire)
            pire = e;
    }
    return (raie_t){ sqrt(co * co + si * si), sqrt(somme / n), pire };
}

static double en_db(double a, double b)
{
    return 20.0 * log10((a > 1e-9 ? a : 1e-9) / b);
}

// Le plus grand écart d'une trame à la suivante.
static int plus_grand_pas(const int16_t *x, int n)
{
    int pire = 0;
    for (int i = 1; i < n; i++)
    {
        int e = abs(x[i] - x[i - 1]);
        if (e > pire)
            pire = e;
    }
    return pire;
}

#define N_BLOCS 1000                    // une seconde
#define N_TRAMES (N_BLOCS * BLOC)
static int16_t ga[N_TRAMES], da[N_TRAMES], gb[N_TRAMES], db[N_TRAMES];

// À sa racine : ce que l'oscillateur donne, recopié dans un sample, sort au
// bit près pareil, à travers tout le reste du patch.
static void essai_racine(void)
{
    titre("à sa racine, un sample est l'oscillateur qu'il copie");
    for (int cas = 0; cas < 8; cas++)
    {
        patch_t p = patch_neutre();
        int note = 33 + 9 * cas, triangle = cas & 1;
        p.p[P_FORME1] = triangle ? FORME_TRIANGLE : FORME_SINUS;
        p.p[P_LFO_VITESSE] = 90;
        if (cas & 2)
        {
            p.p[P_SUB] = 60;
            p.p[P_BRUIT] = 20;
        }
        if (cas & 4)
        {
            p.p[P_COUPURE] = 70;
            p.p[P_RESO] = 90;
            p.p[P_ENV_FILTRE] = 100;
            p.p[P_FD] = 60;
            p.p[P_FS] = 40;
            p.p[P_LFO_FILTRE] = 50;
            p.p[P_TREMOLO] = 60;
            p.p[P_SATURATION] = 40;
            p.p[P_AD] = 80;
            p.p[P_AS] = 80;
            p.p[P_PAN] = 30;
            p.p[P_ECHO] = 70;
        }
        int16_t *ech = echantillons(N_TRAMES, 1);
        for (int copie = 0; copie < 2; copie++)
        {
            preparer(&p);
            synthe_echo(FREQ_ECH / 8, 70, 90);
            if (copie)
            {
                uint32_t ph = 0;
                for (int i = 0; i < N_TRAMES; i++, ph += T_INC[note])
                {
                    int32_t s = (int32_t)(ph >> 16) - 32768;
                    ech[i] = triangle ? (int16_t)(2 * abs(s) - 32768 > 32767 ? 32767 : 2 * abs(s) - 32768)
                                      : T_SINUS[ph >> 22];
                }
                sample_t s = une_zone(ech, N_TRAMES, 0, 1, note);
                VERIFIER(synthe_sample(PISTE_MELODIE, &s), "sample refusé");
            }
            synthe_note_on(PISTE_MELODIE, note, 100);
            rendre(N_BLOCS - 200, copie ? gb : ga, copie ? db : da);
            synthe_note_off(PISTE_MELODIE, note);
            rendre(150, (copie ? gb : ga) + (N_BLOCS - 200) * BLOC, (copie ? db : da) + (N_BLOCS - 200) * BLOC);
        }
        // (Le sommet du triangle, 32 768, ne tient pas sur 16 bits : une unité de moins.)
        int n = (N_BLOCS - 50) * BLOC, differe = 0, crete = 0;
        for (int i = 0; i < n; i++)
        {
            differe += abs(ga[i] - gb[i]) > triangle || abs(da[i] - db[i]) > triangle;
            crete = abs(ga[i]) > crete ? abs(ga[i]) : crete;
        }
        VERIFIER(crete > 1000, "cas %d muet (%d)", cas, crete);
        VERIFIER(!differe, "cas %d : %d trames sur %d diffèrent", cas, differe, n);
        synthe_sample(PISTE_MELODIE, NULL);
        free(ech);
    }
}

// Transposé : la bonne fréquence, à la bonne amplitude, et rien d'autre ; aux
// deux fréquences, en mono et en stéréo, avec les centièmes de la zone.
static void essai_transpose(void)
{
    titre("transposé : la fréquence attendue, aux deux fréquences, mono et stéréo");
    enum { PERIODE = 256, TOURS = 6, TETE = 100 };
    static const struct { int demitons, centiemes, demi, stereo; } CAS[] = {
        { 0, 0, 0, 0 },     { 12, 0, 0, 0 },   { 12, 0, 1, 0 },    { 0, 0, 1, 0 },   { 24, 0, 0, 0 },
        { 7, 0, 0, 0 },     { -5, 0, 0, 0 },   { -12, 0, 0, 0 },   { -24, 0, 1, 0 }, { 0, -12, 0, 0 },
        { 0, 50, 1, 0 },    { 3, -100, 0, 0 }, { 0, 100, 0, 0 },   { 12, 0, 0, 1 },  { 5, 25, 1, 1 },
        { -7, -33, 0, 1 },
    };
    double pleine = 0;
    for (unsigned k = 0; k < sizeof(CAS) / sizeof(CAS[0]); k++)
    {
        int canaux = CAS[k].stereo + 1;
        uint32_t boucle = TOURS * PERIODE;
        int16_t *ech = echantillons(TETE + boucle, canaux);
        double w = 2 * M_PI / PERIODE;
        for (uint32_t i = 0; i < TETE + boucle; i++)
        {
            ech[i * (uint32_t)canaux] = (int16_t)lround(20000 * sin(w * i));
            if (canaux == 2)            // la droite, à la quinte
                ech[2 * i + 1] = (int16_t)lround(20000 * sin(1.5 * w * i));
        }
        sample_t s = une_zone(ech, TETE, boucle, canaux, 60);
        s.zones[0].centiemes = (int8_t)CAS[k].centiemes;
        if (CAS[k].demi)
            s.frequence = SAMPLE_FREQ_DEMI;
        patch_t p = patch_neutre();
        preparer(&p);
        VERIFIER(synthe_sample(0, &s), "sample refusé");
        synthe_note_on(0, 60 + CAS[k].demitons, 100);
        rendre(400, NULL, NULL);        // le temps que le passe-haut de sortie se pose
        rendre(N_BLOCS, ga, da);
        // La hauteur, d'abord : elle se compte en 1/256 de demi-ton, comme
        // celle des oscillateurs (les centièmes de la zone, à 0,2 près).
        double pas = S.voix[0].pas / 65536.0;
        double cents = 1200 * log2(pas * (CAS[k].demi ? 2 : 1)) - (100 * CAS[k].demitons - CAS[k].centiemes);
        VERIFIER(fabs(cents) < 0.25, "cas %u : %+.3f centième de trop", k, cents);
        // Puis le son : cette fréquence-là, et rien d'autre. Le passe-haut de
        // sortie (5 Hz) prend un peu des plus graves.
        raie_t g = raie(ga, N_TRAMES, w * pas), d = raie(da, N_TRAMES, w * pas * (canaux == 2 ? 1.5 : 1.0));
        g.amplitude *= hypot(1.0, 1.0 / (1024 * w * pas));
        d.amplitude *= hypot(1.0, 1.0 / (1024 * w * pas * (canaux == 2 ? 1.5 : 1.0)));
        if (!k)
            pleine = g.amplitude;
        VERIFIER(pleine > 3000 && fabs(en_db(g.amplitude, pleine)) < 0.1 && fabs(en_db(d.amplitude, pleine)) < 0.1,
                 "cas %u : amplitudes %.0f et %.0f au lieu de %.0f", k, g.amplitude, d.amplitude, pleine);
        VERIFIER(en_db(g.reste, g.amplitude) < -60 && en_db(d.reste, d.amplitude) < -60,
                 "cas %u : le reste à %.1f et %.1f dB", k, en_db(g.reste, g.amplitude), en_db(d.reste, d.amplitude));
        // La boucle passe des dizaines de fois : aucun saut, même d'une trame.
        VERIFIER(g.pire < 10 && d.pire < 10, "cas %u : un écart de %.1f à gauche, %.1f à droite", k, g.pire, d.pire);
        synthe_sample(0, NULL);
        free(ech);
    }
}

// Une boucle est exactement la même déroulée, à toute hauteur : la couture,
// les boucles d'une trame, les avances plus longues que la boucle.
static void essai_boucle(void)
{
    titre("une boucle est la même déroulée, au bit près");
    enum { BLOCS = 60 };
    int differe = 0, coutures = 0, courtes = 0;
    for (int g = 0; g < 600; g++)
    {
        patch_t p = patch_neutre();
        preparer(&p);
        int canaux = 1 + (int)au_hasard(2), demi = (int)au_hasard(2);
        uint32_t tete = au_hasard(3) ? au_hasard(2000) : au_hasard(4);
        uint32_t boucle = 1 + (au_hasard(2) ? au_hasard(12) : au_hasard(1500));
        int racine = (int)au_hasard(100), note = (int)au_hasard(128);
        if (note > racine + 84)
            note = racine + 84;         // la boucle déroulée reste raisonnable
        double pas = pow(2.0, (note + 1 - racine) / 12.0);
        uint32_t total = tete + (uint32_t)(pas * (BLOCS + 2) * BLOC) + 2 * boucle + 4;
        int16_t *ech = echantillons(tete + boucle, canaux), *long_ = echantillons(total, canaux);
        for (uint32_t i = 0; i < (tete + boucle) * (uint32_t)canaux; i++)
            ech[i] = (int16_t)(au_hasard(40000) - 20000);
        for (uint32_t i = 0; i < total; i++)
        {
            uint32_t j = i < tete ? i : tete + (i - tete) % boucle;
            for (int c = 0; c < canaux; c++)
                long_[i * (uint32_t)canaux + (uint32_t)c] = ech[j * (uint32_t)canaux + (uint32_t)c];
        }
        int8_t cents = (int8_t)((int)au_hasard(201) - 100);
        for (int deroule = 0; deroule < 2; deroule++)
        {
            preparer(&p);
            sample_t s = deroule ? une_zone(long_, total, 0, canaux, racine) : une_zone(ech, tete, boucle, canaux, racine);
            s.frequence = demi ? SAMPLE_FREQ_DEMI : SAMPLE_FREQ_PLEINE;
            s.zones[0].centiemes = cents;
            synthe_sample(1, &s);
            synthe_note_on(1, note, 110);
            rendre(BLOCS, deroule ? gb : ga, deroule ? db : da);
            VERIFIER(!deroule || S.voix[0].zone == 1, "graine %d : la boucle déroulée est trop courte", g);
            if (!deroule)
            {
                coutures += tete + boucle < pas * BLOCS * BLOC * (demi ? 0.45 : 0.9);
                courtes += boucle < pas / 2;
            }
            synthe_sample(1, NULL);
        }
        differe += memcmp(ga, gb, BLOCS * BLOC * sizeof(int16_t)) || memcmp(da, db, BLOCS * BLOC * sizeof(int16_t));
        free(ech);
        free(long_);
    }
    VERIFIER(!differe, "%d boucles sur 600 ne sont pas les mêmes déroulées", differe);
    VERIFIER(coutures > 300 && courtes > 30, "l'essai ne passe que %d coutures, %d boucles courtes", coutures, courtes);
}

// Chaque note joue sa zone : ses propres échantillons (un niveau constant par
// zone, lu tel quel à toute hauteur).
static void essai_zones(void)
{
    titre("chaque zone prend ses notes");
    static const uint8_t DERNIERES[SAMPLE_ZONES_MAX] = { 23, 35, 36, 47, 59, 71, 83, 100,
                                                         104, 108, 112, 116, 119, 122, 125, 127 };
    _Static_assert(SAMPLE_ZONES_MAX == 16, "une dernière note par zone");
    for (int nb = 1; nb <= SAMPLE_ZONES_MAX; nb++)
    {
        sample_t s = { .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = (uint8_t)nb };
        int16_t *ech[SAMPLE_ZONES_MAX];
        for (int z = 0; z < nb; z++)
        {
            ech[z] = echantillons(64, 1);
            for (int i = 0; i < 64; i++)
                ech[z][i] = (int16_t)(1000 * (z + 1));
            s.zones[z] = (sample_zone_t){ ech[z], 32, 32, (uint8_t)(DERNIERES[z] - 5), 0, DERNIERES[z] };
        }
        patch_t p = patch_neutre();
        int faux = 0;
        for (int note = 0; note < 128; note++)
        {
            int zone = 0;
            while (zone < nb - 1 && note > DERNIERES[zone])
                zone++;
            preparer(&p);
            synthe_sample(2, &s);
            synthe_note_on(2, note, 100);
            rendre(3, NULL, NULL);
            faux += S.voix[0].fin_g != 1000 * (zone + 1);
        }
        VERIFIER(!faux, "%d zones : %d notes sur 128 dans une autre zone", nb, faux);

        // En legato, la note change sans repartir : sa zone aussi ; relâchée,
        // celle qu'on tient encore retrouve la sienne.
        if (nb < 5)
            continue;
        p.p[P_JEU] = JEU_LEGATO;
        preparer(&p);
        synthe_sample(2, &s);
        synthe_note_on(2, 30, 100);
        rendre(40, NULL, NULL);
        int avant = S.voix[0].fin_g;
        // Ni la tête relue, ni la place perdue : dans la boucle elle reste,
        // dans sa zone comme dans une autre.
        uint32_t place = S.voix[0].pos;
        synthe_note_on(2, 31, 100);
        VERIFIER(S.voix[0].pos == place && !S.voix[0].raccord, "legato dans la zone : de la trame %u à %u", place,
                 S.voix[0].pos);
        synthe_note_on(2, 45, 100);
        VERIFIER(place >= 32 && S.voix[0].pos >= 32, "legato : de la trame %u à la tête (%u)", place, S.voix[0].pos);
        rendre(40, NULL, NULL);
        int pendant = S.voix[0].fin_g;
        synthe_note_off(2, 45);
        synthe_note_off(2, 31);
        rendre(40, NULL, NULL);
        VERIFIER(avant == 2000 && pendant == 4000 && S.voix[0].fin_g == 2000 && synthe_voix_actives() == 1,
                 "legato : %d, %d, %d (%d voix)", avant, pendant, S.voix[0].fin_g, synthe_voix_actives());
        for (int z = 0; z < nb; z++)
            free(ech[z]);
        memset(ech, 0, sizeof(ech));
    }
}

// Sans boucle, la voix se libère au bout du sample, touche tenue ou non, sans
// claquer sur une dernière trame loin de zéro ; et au même bloc quand le son
// est joué ailleurs (synthe_muet).
static void essai_fin(void)
{
    titre("sans boucle, la voix se libère à la fin");
    for (int k = 0; k < 6; k++)
    {
        int canaux = 1 + (k & 1), n = 3000 + 777 * k;
        int16_t *ech = echantillons((uint32_t)n, canaux);
        for (int i = 0; i < n * canaux; i++)
            ech[i] = (int16_t)lround(20000 * cos(2 * M_PI * (n - 1 - i / canaux) / 400));   // finit au plus haut
        sample_t s = une_zone(ech, (uint32_t)n, 0, canaux, 60);
        patch_t p = patch_neutre();
        preparer(&p);
        synthe_sample(0, &s);
        synthe_note_on(0, 60, 127);
        int blocs = 0;
        memset(ga, 0, sizeof(ga));
        while (synthe_voix_actives() && blocs < 900)
            rendre(1, ga + BLOC * blocs, da + BLOC * blocs), blocs++;
        int fin = (n + BLOC - 1) / BLOC;
        VERIFIER(blocs >= fin && blocs <= fin + RACCORD_NEUF + 2, "%d trames : libérée au bloc %d (la fin : %d)", n, blocs,
                 fin);
        int crete = 0;
        for (int i = 0; i < n; i++)
            crete = ga[i] > crete ? ga[i] : crete;
        // La pente du son lui-même : 1/64 de la crête par trame. Celle du
        // raccord, un quart par bloc : 1/128. (Jusqu'au dernier bloc de la voix :
        // ensuite, si rien d'autre ne sonne, le synthé remet d'un coup son
        // passe-haut de sortie à zéro, quelle que soit la source.)
        int saut = plus_grand_pas(ga + n - 200, blocs * BLOC - n + 200);
        VERIFIER(crete > 3000 && saut < crete / 60, "%d trames : un saut de %d à la fin (crête %d)", n, saut, crete);
        synthe_sample(0, NULL);
        free(ech);
    }

    int faux = 0, jouees = 0;
    for (int g = 0; g < 300; g++)
    {
        patch_t p = patch_neutre();
        p.p[P_GLISSE] = au_hasard(2) ? (uint8_t)au_hasard(100) : 0;
        p.p[P_ENV_MOD] = (uint8_t)(54 + au_hasard(21));
        p.p[P_FD] = (uint8_t)au_hasard(90);
        p.p[P_FS] = (uint8_t)au_hasard(128);
        p.p[P_UNISSON] = (uint8_t)au_hasard(3);
        int n = 40 + (int)au_hasard(6000), note = 48 + (int)au_hasard(30), avant = 48 + (int)au_hasard(30);
        int16_t *ech = echantillons((uint32_t)n, 1);
        for (int i = 0; i < n; i++)
            ech[i] = (int16_t)(au_hasard(40000) - 20000);
        sample_t s = une_zone(ech, (uint32_t)n, 0, 1, 60);
        int libre[2][8] = { { 0 } };
        for (int muet = 0; muet < 2; muet++)
        {
            preparer(&p);
            synthe_sample(0, &s);
            synthe_muet(muet);
            synthe_note_on(0, avant, 100);
            for (int b = 0; b < 900 && libre[muet][7] < 2; b++)
            {
                if (b == 3)
                    synthe_note_on(0, note, 100);
                int actives = synthe_voix_actives();
                rendre(1, NULL, NULL);
                for (int v = synthe_voix_actives(); v < actives; v++)
                    if (libre[muet][6] < 6)
                        libre[muet][libre[muet][6]++] = b;      // le bloc où elle se libère
                libre[muet][7] = !synthe_voix_actives() && b > 3 ? 2 : 0;
            }
            synthe_muet(false);
            jouees += libre[muet][7] == 2;
        }
        faux += memcmp(libre[0], libre[1], sizeof(libre[0])) != 0;
        synthe_sample(0, NULL);
        free(ech);
    }
    VERIFIER(!faux && jouees == 600, "son ailleurs : %d sur 300 se libèrent à un autre bloc (%d finies)", faux, jouees);
}

// Ce qui agit sur les oscillateurs agit sur le sample : l'unisson, la glisse,
// le vibrato, l'enveloppe de hauteur.
static uint32_t pas_attendu(double demitons)
{
    return (uint32_t)lround(65536.0 * pow(2.0, demitons / 12.0));
}

static bool pres(uint32_t a, uint32_t b)
{
    return (a > b ? a - b : b - a) <= 2 + b / 30000;    // l'arrondi des tables
}

static void essai_modulations(void)
{
    titre("l'unisson, la glisse, le LFO et l'enveloppe mènent sa hauteur");
    int16_t *ech = echantillons(2048, 1);
    for (int i = 0; i < 2048; i++)
        ech[i] = (int16_t)lround(20000 * sin(2 * M_PI * i / 256));
    sample_t s = une_zone(ech, 0, 2048, 1, 60);

    // L'unisson : quatre voix aux écarts du patch, ensemble au départ.
    patch_t p = patch_neutre();
    p.p[P_UNISSON] = 3;
    preparer(&p);
    synthe_sample(0, &s);
    synthe_note_on(0, 72, 100);
    rendre(1, NULL, NULL);
    int justes = 0;
    for (int v = 0; v < 4; v++)
        justes += pres(S.voix[v].pas, pas_attendu(12 + S.voix[v].ecart / 256.0)) && S.voix[v].ecart
                  && S.voix[v].cote == (v & 1 ? COTE_DROITE : COTE_GAUCHE);
    VERIFIER(justes == 4 && synthe_voix_actives() == 4, "unisson : %d voix justes sur 4", justes);

    // La glisse : de la note d'avant à la nouvelle, sans revenir en arrière.
    // (Vers le bas : vers le haut, celle du synthé s'arrête un peu sous la
    // note, oscillateurs compris.)
    p = patch_neutre();
    p.p[P_JEU] = JEU_MONO;
    p.p[P_GLISSE] = 80;
    preparer(&p);
    synthe_sample(0, &s);
    synthe_note_on(0, 72, 100);
    rendre(20, NULL, NULL);
    VERIFIER(S.voix[0].pas == 131072, "une octave au-dessus de la racine, l'avance vaut %u", S.voix[0].pas);
    synthe_note_on(0, 60, 100);
    uint32_t avant = 131072;
    int recule = 0, entre = 0;
    for (int b = 0; b < 900; b++)
    {
        rendre(1, NULL, NULL);
        recule += S.voix[0].pas > avant;
        entre += S.voix[0].pas > 70000 && S.voix[0].pas < 125000;
        avant = S.voix[0].pas;
    }
    VERIFIER(!recule && entre > 20 && avant == 65536, "glisse : %d reculs, %d blocs entre les deux, %u à la fin", recule,
             entre, avant);

    // Le LFO : autour de la note, des deux côtés, de la profondeur du patch.
    p = patch_neutre();
    p.p[P_LFO_HAUTEUR] = 60;
    p.p[P_LFO_VITESSE] = 100;
    preparer(&p);
    synthe_sample(0, &s);
    synthe_note_on(0, 60, 100);
    uint32_t bas = UINT32_MAX, haut = 0;
    for (int b = 0; b < 900; b++)
    {
        rendre(1, NULL, NULL);
        bas = S.voix[0].pas < bas ? S.voix[0].pas : bas;
        haut = S.voix[0].pas > haut ? S.voix[0].pas : haut;
    }
    double profondeur = S.pistes[0].c.lfo_hauteur / 256.0;
    VERIFIER(fabs(12 * log2(haut / 65536.0) - profondeur) < 0.1 && fabs(12 * log2(bas / 65536.0) + profondeur) < 0.1,
             "vibrato : de %.2f à %+.2f demi-tons au lieu de ±%.2f", 12 * log2(bas / 65536.0), 12 * log2(haut / 65536.0),
             profondeur);

    // L'enveloppe de modulation : la hauteur en Mix et en Anneau ; en Sync et
    // en FM, elle allait à ce que le sample remplace.
    for (int mode = 0; mode < NB_MODES_OSC; mode++)
    {
        p = patch_neutre();
        p.p[P_MODE] = (uint8_t)mode;
        p.p[P_ENV_MOD] = 64 + 16;
        p.p[P_FM] = 80;
        preparer(&p);
        synthe_sample(0, &s);
        synthe_note_on(0, 60, 100);
        rendre(300, NULL, NULL);
        double attendu = mode == MODE_MIX || mode == MODE_ANNEAU ? 16 * 195 / 256.0 : 0;
        VERIFIER(fabs(12 * log2(S.voix[0].pas / 65536.0) - attendu) < 0.02, "mode %d : %+.2f demi-tons au lieu de %+.2f",
                 mode, 12 * log2(S.voix[0].pas / 65536.0), attendu);
    }

    // Les bords : la note la plus haute d'une racine 0, la plus basse d'une 127.
    p = patch_neutre();
    for (int sens = 0; sens < 2; sens++)
    {
        s.zones[0].racine = sens ? 127 : 0;
        s.zones[0].centiemes = sens ? SAMPLE_CENTIEMES_MAX : -SAMPLE_CENTIEMES_MAX;
        s.frequence = sens ? SAMPLE_FREQ_DEMI : SAMPLE_FREQ_PLEINE;
        preparer(&p);
        synthe_sample(0, &s);
        synthe_note_on(0, sens ? 0 : 127, 100);
        rendre(50, NULL, NULL);
        VERIFIER(pres(S.voix[0].pas, pas_attendu(sens ? -140 : 128)), "au bord : une avance de %u", S.voix[0].pas);
        VERIFIER((uint64_t)S.voix[0].pas * BLOC + 65535 <= UINT32_MAX, "un bloc ne tient plus sur 32 bits");
    }
    synthe_sample(0, NULL);
    free(ech);
}

// Dans TakoTakt DS, trois réglages des oscillateurs mènent le sample : les
// demi-tons et le désaccord le transposent, la zone avec eux et le sub aussi ;
// le départ saute sa tête. Les autres n'y changent rien.
static void essai_reglages(void)
{
    titre("les demi-tons et le désaccord le transposent, le départ saute sa tête");
    int16_t *ech[2] = { echantillons(1024, 1), echantillons(1024, 1) };
    for (int i = 0; i < 1024; i++)
    {
        ech[0][i] = (int16_t)(i < 512 ? 3000 : 1000);       // la tête, la boucle
        ech[1][i] = (int16_t)(i < 512 ? 4000 : 2000);
    }
    sample_t s = une_zone(ech[0], 512, 512, 1, 60);
    s.nb_zones = 2;
    s.zones[0].derniere = 65;
    s.zones[1] = (sample_zone_t){ ech[1], 512, 512, 72, 0, 127 };
    static const struct { int demitons, desaccord, zone, grave; double hauteur; } CAS[] = {
        { 0, 0, 0, 60, 0 }, { 0, 30, 0, 60, 0.3 }, { 5, 0, 0, 60, 5 }, { 6, 0, 1, 72, 6 }, { 5, 50, 1, 72, 5.5 },
        { 24, -50, 1, 72, 23.5 }, { -24, 0, 0, 60, -24 },
    };
    for (unsigned k = 0; k < sizeof(CAS) / sizeof(CAS[0]); k++)
    {
        patch_t p = patch_neutre();
        p.p[P_DEMITONS] = (uint8_t)(24 + CAS[k].demitons);
        p.p[P_DESACCORD] = (uint8_t)(50 + CAS[k].desaccord);
        preparer(&p);
        synthe_sample(0, &s);
        synthe_note_on(0, 60, 100);
        rendre(1, NULL, NULL);
        const voix_t *v = &S.voix[0];
        double cents = 1200 * log2(v->pas / 65536.0) - 100 * (60 + CAS[k].hauteur - CAS[k].grave);
        VERIFIER(v->zone == CAS[k].zone + 1 && fabs(cents) < 0.5, "cas %u : zone %d, %+.2f centièmes de trop", k,
                 v->zone, cents);
        // Le sub le suit : une octave sous lui.
        double sub = 1200 * log2(v->inc1 / (double)T_INC[60]) - 100 * CAS[k].hauteur;
        VERIFIER(fabs(sub) < 0.5, "cas %u : le sub %+.2f centièmes à côté", k, sub);
    }
    // En jouant : la note suit, dans la zone qu'elle a prise.
    patch_t p = patch_neutre();
    preparer(&p);
    synthe_sample(0, &s);
    synthe_note_on(0, 60, 100);
    rendre(5, NULL, NULL);
    synthe_param(0, P_DEMITONS, 24 + 12);
    rendre(1, NULL, NULL);
    VERIFIER(S.voix[0].pas == 131072 && S.voix[0].zone == 1, "réglé en jouant : avance %u, zone %d", S.voix[0].pas,
             S.voix[0].zone);

    for (int cas = 0; cas < 4; cas++)
    {
        // De la tête ; de la boucle ; une autre valeur : de la tête ; sans boucle : de la tête.
        static const uint8_t DEPARTS[4] = { 0, DEPART_BOUCLE, DEPART_BOUCLE - 1, DEPART_BOUCLE };
        int boucle = cas == 1;
        p = patch_neutre();
        p.p[P_MIX] = DEPARTS[cas];
        sample_t t = s;
        if (cas == 3)
            t.zones[0].boucle = 0;
        preparer(&p);
        synthe_sample(0, &t);
        synthe_note_on(0, 60, 100);
        rendre(1, NULL, NULL);
        VERIFIER(S.voix[0].pos == (boucle ? 512u : 0u) + BLOC && S.voix[0].fin_g == (boucle ? 1000 : 3000),
                 "départ, cas %d : à la trame %u, il rend %d", cas, S.voix[0].pos, S.voix[0].fin_g);
        // La boucle tourne toujours.
        rendre(400, NULL, NULL);
        VERIFIER(synthe_voix_actives() == (cas != 3), "départ, cas %d : %d voix", cas, synthe_voix_actives());
    }

    // Les autres réglages des oscillateurs : le même son, au bit près.
    for (int k = 0; k < 2; k++)
    {
        p = patch_neutre();
        if (k)
        {
            p.p[P_FORME1] = p.p[P_FORME2] = FORME_BRUIT;
            p.p[P_LARGEUR] = 99;
            p.p[P_FM] = 80;
            p.p[P_MIX] = 77;
        }
        preparer(&p);
        synthe_sample(0, &s);
        synthe_note_on(0, 63, 100);
        rendre(100, k ? gb : ga, k ? db : da);
    }
    VERIFIER(!memcmp(ga, gb, 100 * BLOC * sizeof(int16_t)), "les formes, la largeur ou la FM changent un sample");
    synthe_sample(0, NULL);
    free(ech[0]);
    free(ech[1]);
}

// Un sample stéréo aux deux côtés pareils sonne comme le mono, unisson étalé,
// sub, bruit et saturation compris.
static void essai_stereo(void)
{
    titre("stéréo : deux côtés pareils valent le mono");
    int16_t *mono = echantillons(4096, 1), *deux = echantillons(4096, 2);
    for (int i = 0; i < 4096; i++)
        mono[i] = deux[2 * i] = deux[2 * i + 1] = (int16_t)lround(15000 * sin(2 * M_PI * i / 128) + 5000 * sin(2 * M_PI * i / 32));
    for (int cas = 0; cas < 8; cas++)
    {
        patch_t p = patch_neutre();
        p.p[P_PAN] = (uint8_t)(cas & 1 ? 40 : 64);
        p.p[P_UNISSON] = cas & 2 ? 2 : 0;
        p.p[P_STEREO] = 80;
        p.p[P_VOLUME] = 80;
        if (cas & 4)
        {
            p.p[P_SUB] = 50;
            p.p[P_BRUIT] = 30;
            p.p[P_SATURATION] = 30;
            p.p[P_COUPURE] = 90;
            p.p[P_RESO] = 60;
        }
        else if (!(cas & 2))
        {
            p.p[P_ECHO] = 90;           // l'envoi est en mono : égal quand rien n'est étalé
        }
        for (int st = 0; st < 2; st++)
        {
            preparer(&p);
            synthe_echo(FREQ_ECH / 10, 60, 90);
            sample_t s = une_zone(st ? deux : mono, 0, 4096, st + 1, 60);
            synthe_sample(3, &s);
            synthe_note_on(3, 64, 100);
            rendre(300, st ? gb : ga, st ? db : da);
            synthe_param(3, P_STEREO, 20);      // réglé en jouant
            rendre(300, (st ? gb : ga) + 300 * BLOC, (st ? db : da) + 300 * BLOC);
        }
        int pire = 0, crete = 0;
        for (int i = 0; i < 600 * BLOC; i++)
        {
            int e = abs(ga[i] - gb[i]) > abs(da[i] - db[i]) ? abs(ga[i] - gb[i]) : abs(da[i] - db[i]);
            pire = e > pire ? e : pire;
            crete = abs(ga[i]) > crete ? abs(ga[i]) : crete;
        }
        // Étalé, le gain s'arrondit par la voix d'un côté, dans le mélange de
        // l'autre : −50 dB. Sinon, seul l'envoi à l'écho s'arrondit deux fois.
        VERIFIER(crete > 2000 && pire <= (cas & 2 ? crete / 316 : 3), "cas %d : %d d'écart (crête %d)", cas, pire,
                 crete);
    }
    synthe_sample(3, NULL);
    free(mono);
    free(deux);
}

// Ce qui sonne ne claque pas : une note rejouée, un sample changé sous une
// note tenue (l'ancien rendu à la mémoire aussitôt), les oscillateurs qui
// reviennent. Un son grave et plein : sa pente est petite, un saut se voit.
static sample_t *grave(int canaux, double phase, int periode, uint32_t tete)
{
    uint32_t n = tete + 4 * (uint32_t)periode;
    int16_t *ech = echantillons(n, canaux);
    for (uint32_t i = 0; i < n; i++)
        for (int c = 0; c < canaux; c++)
            ech[i * (uint32_t)canaux + (uint32_t)c] = (int16_t)lround(20000 * sin(phase + c * 0.5 + 2 * M_PI * i / periode));
    sample_t *s = malloc(sizeof(*s));
    *s = une_zone(ech, tete, 4 * (uint32_t)periode, canaux, 40);
    return s;
}

static void rendre_a_la_memoire(sample_t *s)
{
    if (!s)
        return;
    int16_t *ech = (int16_t *)(uintptr_t)s->zones[0].ech;
    memset(ech, 0x55, sample_octets(s));        // déjà réécrits, puis rendus
    free(ech);
    free(s);
}

static void essai_sans_clic(void)
{
    titre("rien ne claque : note rejouée, sample changé sous une note tenue");
    static const char *const CAS[] = { "note rejouée",          "note rejouée en mono",     "autre sample",
                                       "sample plus court",     "les oscillateurs reviennent", "un sample prend leur place",
                                       "du mono au stéréo",     "du stéréo au mono",        "voix volée",
                                       "le même, recuit sur place", "du stéréo aux oscillateurs" };
    for (int cas = 0; cas < 11; cas++)
    {
        int pire = 0, crete = 0;
        for (int quand = 0; quand < 24; quand++)
        {
            patch_t p = patch_neutre();
            p.p[P_JEU] = cas == 1 ? JEU_MONO : JEU_POLY;
            p.p[P_FORME1] = FORME_TRIANGLE;     // au plus haut à la phase 0, où attendent les oscillateurs
            preparer(&p);
            synthe_processeur(PROC_HAUT);       // au calcul fin là où il existe
            sample_t *a = cas == 5 ? NULL : grave(cas == 7 || cas == 10 ? 2 : 1, 0.7, 800, 100), *b = NULL;
            if (a)
                synthe_sample(0, a);
            synthe_limiter_voix(cas == 8 ? 1 : VOIX_MAX);
            synthe_note_on(0, 40, 100);
            rendre(60 + quand, ga, da);
            int de = (60 + quand) * BLOC;
            switch (cas)
            {
                case 0: case 1: synthe_note_on(0, 40, 100); break;
                case 8: synthe_note_on(0, 41, 100); break;
                case 2: b = grave(1, 2.5, 900, 50); break;
                case 3: b = grave(1, 1.0, 200, 10); break;
                case 5: b = grave(1, 1.5, 800, 100); break;
                case 6: b = grave(2, 2.0, 800, 100); break;
                case 7: b = grave(1, 2.0, 800, 100); break;
                default: break;
            }
            if ((cas >= 2 && cas <= 7) || cas == 10)
            {
                synthe_sample(0, b);
                rendre_a_la_memoire(a);
                a = NULL;
            }
            else if (cas == 9)
            {
                int16_t *ech = (int16_t *)(uintptr_t)a->zones[0].ech;
                for (uint32_t i = 0; i < a->zones[0].tete + a->zones[0].boucle; i++)
                    ech[i] = (int16_t)-ech[i];
                synthe_sample(0, a);
            }
            rendre(60, ga + de, da + de);
            // Pas d'autre voix que celle qui passe de l'un à l'autre.
            VERIFIER(synthe_voix_actives() == 1, "%s : %d voix", CAS[cas], synthe_voix_actives());
            // Une voix stéréo revenue à une source mono : ses deux côtés pareils,
            // le raccord passé (le passe-haut de sortie, lui, met plus longtemps).
            if (cas == 7 || cas == 10)
            {
                rendre(300, NULL, NULL);
                rendre(40, gb, db);
                int ecart = 0, fort = 0;
                for (int i = 0; i < 40 * BLOC; i++)
                {
                    ecart = abs(gb[i] - db[i]) > ecart ? abs(gb[i] - db[i]) : ecart;
                    fort = abs(gb[i]) > fort ? abs(gb[i]) : fort;
                }
                VERIFIER(ecart < 4 && fort > 3000, "%s : %d entre les deux côtés (crête %d)", CAS[cas], ecart, fort);
            }
            for (int i = 0; i < de; i++)
                crete = ga[i] > crete ? ga[i] : crete;
            int e = plus_grand_pas(ga + de - 64, 60 * BLOC), f = plus_grand_pas(da + de - 64, 60 * BLOC);
            pire = e > pire ? e : pire;
            pire = f > pire ? f : pire;
            synthe_sample(0, NULL);
            rendre_a_la_memoire(a);
            rendre_a_la_memoire(b);
        }
        // La pente du son le plus vif d'ici (une période de 200 trames : 1/32
        // de la crête par trame), et celle du raccord (1/64) ; un saut nu irait
        // jusqu'à deux crêtes.
        VERIFIER(crete > 4000 && pire < crete / 18, "%s : un saut de %d (crête %d)", CAS[cas], pire, crete);
    }
}

// Ce que le lecteur refuse remet les oscillateurs.
static void essai_refus(void)
{
    titre("un sample illisible est refusé");
    int16_t *ech = echantillons(100, 1);
    memset(ech, 0, 200);
    sample_t bon = une_zone(ech, 60, 40, 1, 60);
    patch_t p = patch_neutre();
    preparer(&p);
    VERIFIER(synthe_sample(0, &bon) && sample_octets(&bon) == 200, "le bon est refusé");
    VERIFIER(!synthe_sample(-1, &bon) && !synthe_sample(NB_PISTES, &bon), "une piste qui n'existe pas");
    for (int k = 0; k < 10; k++)
    {
        sample_t s = bon;
        switch (k)
        {
            case 0: s.frequence = 32768; break;
            case 1: s.canaux = 0; break;
            case 2: s.canaux = 3; break;
            case 3: s.nb_zones = 0; break;
            case 4: s.nb_zones = SAMPLE_ZONES_MAX + 1; break;
            case 5: s.zones[0].ech = NULL; break;
            case 6: s.zones[0].tete = s.zones[0].boucle = 0; break;
            case 7: s.zones[0].tete = 0xFFFFFFF0u; break;
            case 8: s.zones[0].racine = 128; break;
            default: s.zones[0].centiemes = 101; break;
        }
        synthe_sample(0, &bon);
        VERIFIER(!synthe_sample(0, &s) && !S.pistes[0].sample.nb_zones, "refus %d : accepté", k);
        synthe_note_on(0, 60, 100);
        rendre(2, NULL, NULL);
        VERIFIER(!S.voix[0].zone, "refus %d : la voix lit un sample", k);
        synthe_silence();
    }
    synthe_sample(0, NULL);
    free(ech);
}

// Au hasard : des samples de toutes les tailles, des patchs, des notes, tout
// ce qui change en jouant. AddressSanitizer et UBSan regardent ; ici, que
// chaque voix reste dans sa zone et que tout finit par se taire.
static sample_t *sample_au_hasard(void)
{
    sample_t *s = calloc(1, sizeof(*s));
    s->frequence = au_hasard(2) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
    s->canaux = (uint8_t)(1 + au_hasard(2));
    s->nb_zones = (uint8_t)(1 + au_hasard(SAMPLE_ZONES_MAX));
    int note = (int)au_hasard(30);
    for (int z = 0; z < s->nb_zones; z++)
    {
        static const uint32_t TAILLES[] = { 3, 40, 300, 3000 };
        uint32_t tete = au_hasard(TAILLES[au_hasard(4)]), boucle = au_hasard(3) ? au_hasard(TAILLES[au_hasard(4)]) : 0;
        if (!(tete + boucle))
            tete = 1;
        int16_t *ech = echantillons(tete + boucle, s->canaux);
        int amplitude = au_hasard(4) ? 20000 : 65535;       // les bornes aussi
        for (uint32_t i = 0; i < (tete + boucle) * s->canaux; i++)
            ech[i] = amplitude == 65535 ? (au_hasard(2) ? 32767 : -32768) : (int16_t)((int)au_hasard(40000) - 20000);
        note += (int)au_hasard(24);
        s->zones[z] = (sample_zone_t){ ech, tete, boucle, (uint8_t)au_hasard(128), (int8_t)((int)au_hasard(201) - 100),
                                       (uint8_t)(note > 127 ? 127 : note) };
    }
    return s;
}

static void liberer_sample(sample_t **s)
{
    if (!*s)
        return;
    for (int z = 0; z < (*s)->nb_zones; z++)
        free((void *)(uintptr_t)(*s)->zones[z].ech);
    free(*s);
    *s = NULL;
}

static void essai_hasard(int graines)
{
    titre("au hasard : rien n'est lu hors des échantillons");
    int dehors = 0, lues = 0, finies = 0, bavardes = 0;
    synthe_init();
    for (int g = 0; g < graines; g++)
    {
        graine = 0x1234567u + (uint32_t)g * 2654435761u;
        synthe_init();
        sample_t *samples[NB_PISTES] = { NULL };
        for (int t = 0; t < NB_PISTES; t++)
        {
            patch_t p;
            for (int i = 0; i < NB_PARAMS; i++)
                p.p[i] = (uint8_t)au_hasard(PARAMS[i].max + 1u);
            p.p[P_AR] = p.p[P_FR] = (uint8_t)au_hasard(40);
            synthe_patch(t, &p);
        }
#if VOIX_EN_PLUS
        if (au_hasard(2))
            synthe_processeur(PROC_MAX);
#endif
        for (int b = 0; b < 90; b++)
        {
            int t = (int)au_hasard(NB_PISTES);
            switch (au_hasard(12))
            {
                case 0: case 1: case 2: case 3:
                    synthe_note_on(t, (int)au_hasard(128), 1 + (int)au_hasard(127));
                    break;
                case 4: case 5:
                    for (int i = 0; i < VOIX_MAX; i++)
                        if (S.voix[i].etat == VOIX_TENUE && au_hasard(2))
                            synthe_note_off(S.voix[i].piste, S.voix[i].note);
                    break;
                case 6: case 7:
                {
                    sample_t *neuf = au_hasard(5) ? sample_au_hasard() : NULL;
                    VERIFIER(synthe_sample(t, neuf), "graine %d : sample refusé", g);
                    liberer_sample(&samples[t]);
                    samples[t] = neuf;
                    break;
                }
                case 8:
                    synthe_param(t, (int)au_hasard(NB_PARAMS), (int)au_hasard(128));
                    break;
                case 9:
                    if (au_hasard(2))
                        synthe_solo(au_hasard(2));
                    else
                        synthe_muet(au_hasard(2));
                    break;
                case 10:
                    synthe_limiter_voix(1 + (int)au_hasard(VOIX_MAX));
                    break;
                default:
                    if (!au_hasard(6))
                        synthe_silence();
                    break;
            }
            rendre(1 + (int)au_hasard(3), NULL, NULL);
            for (int i = 0; i < VOIX_MAX; i++)
            {
                const voix_t *v = &S.voix[i];
                if (v->etat == VOIX_LIBRE)
                {
                    dehors += v->zone || v->stereo || v->raccord;
                    continue;
                }
                finies += v->zone == ZONE_FINIE;
                if (!v->zone || v->zone == ZONE_FINIE)
                    continue;
                const sample_t *s = &son_de(v->piste)->sample;
                lues++;
                if (v->zone > s->nb_zones || v->frac > 65535)
                    dehors++;
                else if (s->zones[v->zone - 1].boucle)
                    dehors += v->pos >= s->zones[v->zone - 1].tete + s->zones[v->zone - 1].boucle + 1700;
            }
        }
        // Tout relâché, tout se tait, avec une relâche courte.
        for (int t = 0; t < NB_PISTES; t++)
            synthe_param(t, P_AR, 20);
        synthe_relacher_tout();
        rendre(100, NULL, NULL);
        bavardes += synthe_voix_actives() != 0;
        for (int t = 0; t < NB_PISTES; t++)
        {
            synthe_sample(t, NULL);
            liberer_sample(&samples[t]);
        }
    }
    VERIFIER(!dehors, "%d voix hors de leur zone", dehors);
    VERIFIER(!bavardes, "%d graines gardent une voix", bavardes);
    VERIFIER(lues > graines * 50 && finies > graines, "l'essai lit trop peu : %d blocs de sample, %d finis", lues, finies);
    printf("  %d graines, %d voix de sample regardées, %d à leur fin\n", graines, lues, finies);
}

int main(int argc, char **argv)
{
    printf("%d voix%s\n", VOIX_MAX, VOIX_EN_PLUS ? ", calcul fin" : "");
    essai_racine();
    essai_transpose();
    essai_boucle();
    essai_zones();
    essai_fin();
    essai_modulations();
    essai_reglages();
    essai_stereo();
    essai_sans_clic();
    essai_refus();
    essai_hasard(argc > 1 ? atoi(argv[1]) : 2000);
    printf("%d vérifications, %d échecs\n", essais, echecs);
    return echecs != 0;
}
