// TakoTakt DS : la réserve des instruments, des sons du synthé que la ROM n'a pas encore, à choisir à l'oreille.
//
// Chacun joue une phrase de deux mesures à 124 (une nappe des accords, une basse sa ligne…), puis sa queue. Ceux de la ROM aussi.
//
//   ./reserve_instruments                  les essais : dans les bornes, il sonne, ne sature pas, s'éteint, ne ressemble à aucun autre
//   ./reserve_instruments voir             leurs mesures, et le volume qui les mettrait au niveau des autres
//   ./reserve_instruments ecrire <dossier> chacun en WAV, la batterie qui les accompagne, et instruments.json, pour la page de choix
//   ./reserve_instruments morceaux <dossier>   les instruments d'usine que jouent les morceaux d'une carte

#include <dirent.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../source/coeur/batterie.h"
#include "../source/coeur/projet.h"
#include "../source/coeur/synthe.h"
#include "../source/coeur/synthe_interne.h"

#pragma clang diagnostic ignored "-Winitializer-overrides"

enum { NAPPE, NAPPE_BASSE, BASSE, CLAVIER, STAB, MELODIE, MELODIE_BASSE, CLOCHE, ARPEGE, PERCU, TENUE };

typedef struct
{
    const char *nom, *ecran, *famille;
    int phrase;
    const char *dit;
    patch_t patch;
} instrument_t;

#define NEUTRE [P_DEMITONS] = 24, [P_DESACCORD] = 50, [P_COUPURE] = 127, [P_ENV_FILTRE] = 64, [P_VELOCITE] = 45, [P_FS] = 127, [P_AS] = 127, [P_AR] = 40, \
    [P_LFO_VITESSE] = 64, [P_VOLUME] = 90, [P_PAN] = 64, [P_ENV_MOD] = 64, [P_ECART] = 40, [P_STEREO] = 90, [P_HD] = 70, [P_HR] = 60, \
    [P_FC] = COURBE_DROITE, [P_AC] = COURBE_DROITE, [P_HC] = COURBE_DROITE, [P_LFO2_FORME] = LFO_SINUS, [P_LFO2_VITESSE] = 64
#define I(nom, ecran, famille, phrase, dit, ...) { nom, ecran, famille, phrase, dit, {{ NEUTRE, __VA_ARGS__ }} }
#define OSC(a, b, demi, cents, mix) [P_FORME1] = a, [P_FORME2] = b, [P_DEMITONS] = demi, [P_DESACCORD] = 50 + (cents), [P_MIX] = mix
#define LARG(x) [P_LARGEUR] = x
#define G(glisse, jeu) [P_GLISSE] = glisse, [P_JEU] = jeu
#define F(sorte, coupure, reso, env, suivi) [P_FILTRE] = sorte, [P_COUPURE] = coupure, [P_RESO] = reso, [P_ENV_FILTRE] = env, [P_SUIVI] = suivi
#define EF(a, d, s, r) [P_FA] = a, [P_FD] = d, [P_FS] = s, [P_FR] = r
#define EA(a, d, s, r) [P_AA] = a, [P_AD] = d, [P_AS] = s, [P_AR] = r
#define EH(a, d, s, r) [P_HA] = a, [P_HD] = d, [P_HS] = s, [P_HR] = r
#define PITCH(x) [P_ENV_MOD] = x
#define FM(indice, env) [P_MODE] = MODE_FM, [P_FM] = indice, [P_ENV_MOD] = env
#define SYNC(env) [P_MODE] = MODE_SYNC, [P_ENV_MOD] = env
#define RING [P_MODE] = MODE_ANNEAU
#define UNI(n, ecart, stereo) [P_UNISSON] = n, [P_ECART] = ecart, [P_STEREO] = stereo
#define L1(forme, vitesse, haut, filtre, timbre) [P_LFO_FORME] = forme, [P_LFO_VITESSE] = vitesse, [P_LFO_HAUTEUR] = haut, [P_LFO_FILTRE] = filtre, [P_LFO_LARGEUR] = timbre
#define L2(forme, vitesse, haut, filtre, vol, timbre) [P_LFO2_FORME] = forme, [P_LFO2_VITESSE] = vitesse, [P_LFO2_HAUTEUR] = haut, [P_LFO2_FILTRE] = filtre, \
    [P_LFO2_VOLUME] = vol, [P_LFO2_TIMBRE] = timbre
#define T1(tempo, depart) [P_LFO_TEMPO] = tempo, [P_LFO_DEPART] = depart
#define T2(tempo, depart) [P_LFO2_TEMPO] = tempo, [P_LFO2_DEPART] = depart
#define SAT(x, sorte) [P_SATURATION] = x, [P_SATUR_SORTE] = sorte
#define BR(x) [P_BRUIT] = x
#define CLAQUE_(x) [P_BRUIT_ENV] = x
#define SUBO(x, sorte) [P_SUB] = x, [P_SUB_SORTE] = sorte
#define LOFI_(x) [P_LOFI] = x
#define DERIVE_(x) [P_DERIVE] = x
#define PHASE_ [P_PHASE] = 1
#define VF(x) [P_VEL_FILTRE] = x
#define VOL(x) [P_VOLUME] = x
#define ECHO(x) [P_ECHO] = x
#define SCIE FORME_SCIE
#define CARRE FORME_CARRE
#define TRI FORME_TRIANGLE
#define SIN FORME_SINUS
#define BRUIT FORME_BRUIT
#define BAS FILTRE_BAS
#define BAS24 FILTRE_BAS_24
#define BANDE FILTRE_BANDE
#define HAUT FILTRE_HAUT
#define TRIA LFO_TRIANGLE
#define CAR LFO_CARRE
#define SCIED LFO_SCIE
#define HASARD LFO_HASARD
#define DERIVE LFO_DERIVE
#define POMPE LFO_POMPE
#define POLY JEU_POLY
#define MONO JEU_MONO
#define LEG JEU_LEGATO
// (un LFO sinus et une onde sinus n'ont pas le même rang)
#undef L1
#undef L2
#define LFO_DE(f) ((f) == SIN ? LFO_SINUS : (f))
#define L1(forme, vitesse, haut, filtre, timbre) [P_LFO_FORME] = LFO_DE(forme), [P_LFO_VITESSE] = vitesse, [P_LFO_HAUTEUR] = haut, [P_LFO_FILTRE] = filtre, [P_LFO_LARGEUR] = timbre
#define L2(forme, vitesse, haut, filtre, vol, timbre) [P_LFO2_FORME] = LFO_DE(forme), [P_LFO2_VITESSE] = vitesse, [P_LFO2_HAUTEUR] = haut, [P_LFO2_FILTRE] = filtre, \
    [P_LFO2_VOLUME] = vol, [P_LFO2_TIMBRE] = timbre
#include "instruments_reserve.h"
#undef HASARD
#undef I

#define NB_RESERVE ((int)(sizeof(INSTRUMENTS) / sizeof(INSTRUMENTS[0])))
#define TOUS_MAX 512
static int nb_tous(void) { return NB_PREREGLAGES + NB_RESERVE; }
static const patch_t *patch_de(int k) { return k < NB_PREREGLAGES ? &PREREGLAGES[k].patch : &INSTRUMENTS[k - NB_PREREGLAGES].patch; }
static const char *nom_de(int k) { return k < NB_PREREGLAGES ? PREREGLAGES[k].nom : INSTRUMENTS[k - NB_PREREGLAGES].nom; }

static int phrase_de(int k)
{
    if (k >= NB_PREREGLAGES)
        return INSTRUMENTS[k - NB_PREREGLAGES].phrase;
    const char *n = nom_de(k);
    if (!strncmp(n, "Stab", 4)) return STAB;
    if (!strcmp(n, "Vibraphone") || !strcmp(n, "Harpe") || !strcmp(n, "Kalimba")) return CLOCHE;
    if (!strcmp(n, "Pluck") || !strcmp(n, "Marimba")) return ARPEGE;
    if (!strcmp(n, "Orgue") || !strcmp(n, "Cuivres")) return CLAVIER;
    static const struct { const char *de; int phrase; } P[] = { { "Bourdon", NAPPE_BASSE }, { "Oiseau", TENUE }, { "Kick", PERCU }, { "Verre", CLOCHE }, { "Chœur ah", NAPPE },
                                                                { "Lead carré", MELODIE }, { "Stab quinte", STAB }, { "Pluck", CLAVIER }, { "Basse ronde", BASSE }, { "Pad chaud", NAPPE } };
    for (int i = 0; i < (int)(sizeof(P) / sizeof(P[0])); i++)
        if (k >= prereglage_nomme(P[i].de))
            return P[i].phrase;
    return NAPPE;
}

// --- Les phrases : deux mesures à 124, en doubles croches ------------------------------------------------------------------------------
#define PAS_T 3959                              // une double croche (32 728,5 trames par seconde, 124 à la noire), en trames
#define PHRASE_T (32 * PAS_T / BLOC * BLOC)
#define TRAMES_MAX (PHRASE_T + 2 * 32768)

typedef struct { int8_t pas, duree, note, vel; } frappe_t;      // duree en doubles croches × 4
#define ACC3(p, d, a, b, c, v) { p, d, a, v }, { p, d, b, v }, { p, d, c, v }
static const frappe_t P_NAPPE[] = { ACC3(0, 62, 57, 64, 72, 90), ACC3(16, 62, 53, 60, 69, 90), { -1, 0, 0, 0 } };
static const frappe_t P_NAPPE_B[] = { { 0, 62, 33, 95 }, { 0, 62, 45, 80 }, { 16, 62, 29, 95 }, { 16, 62, 41, 80 }, { -1, 0, 0, 0 } };
static const frappe_t P_BASSE[] = { { 0, 7, 33, 110 }, { 3, 3, 33, 80 }, { 6, 4, 45, 100 }, { 8, 5, 33, 112 }, { 11, 4, 36, 90 }, { 14, 9, 31, 105 },
                                    { 16, 7, 29, 112 }, { 19, 3, 29, 80 }, { 22, 4, 41, 100 }, { 24, 10, 31, 110 }, { 28, 6, 43, 95 }, { 30, 6, 31, 105 }, { -1, 0, 0, 0 } };
static const frappe_t P_CLAVIER[] = { ACC3(0, 12, 57, 60, 64, 95), { 4, 5, 72, 85 }, { 6, 7, 71, 80 }, ACC3(10, 6, 57, 60, 67, 75), { 14, 6, 69, 92 },
                                      ACC3(16, 12, 53, 57, 60, 98), { 20, 5, 69, 85 }, { 22, 7, 67, 80 }, ACC3(26, 10, 55, 59, 62, 90), { 30, 6, 67, 95 }, { -1, 0, 0, 0 } };
static const frappe_t P_STAB[] = { ACC3(0, 4, 57, 60, 64, 110), ACC3(3, 4, 57, 60, 64, 85), ACC3(6, 4, 57, 60, 64, 100), ACC3(10, 5, 60, 64, 69, 108), ACC3(16, 4, 53, 57, 60, 110),
                                   ACC3(19, 4, 53, 57, 60, 85), ACC3(22, 4, 53, 57, 60, 100), ACC3(26, 8, 55, 59, 62, 112), { -1, 0, 0, 0 } };
static const frappe_t P_MELODIE[] = { { 0, 13, 69, 105 }, { 3, 13, 72, 95 }, { 6, 9, 76, 108 }, { 8, 17, 74, 100 }, { 12, 9, 72, 85 }, { 14, 9, 71, 95 },
                                      { 16, 25, 72, 108 }, { 22, 9, 69, 90 }, { 24, 30, 67, 104 }, { -1, 0, 0, 0 } };
static const frappe_t P_MELODIE_B[] = { { 0, 13, 45, 105 }, { 3, 13, 48, 95 }, { 6, 9, 52, 108 }, { 8, 17, 50, 100 }, { 12, 9, 48, 85 }, { 14, 9, 47, 95 },
                                        { 16, 25, 48, 108 }, { 22, 9, 45, 90 }, { 24, 30, 43, 104 }, { -1, 0, 0, 0 } };
static const frappe_t P_CLOCHE[] = { { 0, 14, 69, 100 }, { 4, 14, 76, 85 }, { 8, 14, 81, 95 }, { 14, 10, 79, 80 }, { 16, 14, 77, 100 }, { 20, 14, 72, 85 }, { 24, 28, 74, 95 }, { -1, 0, 0, 0 } };
static const frappe_t P_ARPEGE[] = { { 0, 4, 57, 105 }, { 2, 4, 64, 85 }, { 3, 3, 69, 75 }, { 4, 4, 72, 100 }, { 6, 4, 64, 80 }, { 8, 4, 57, 105 }, { 10, 4, 69, 85 }, { 11, 3, 72, 75 }, { 12, 4, 76, 100 }, { 14, 4, 72, 80 },
                                     { 16, 4, 53, 105 }, { 18, 4, 60, 85 }, { 19, 3, 65, 75 }, { 20, 4, 69, 100 }, { 22, 4, 60, 80 }, { 24, 4, 55, 105 }, { 26, 4, 62, 85 }, { 27, 3, 67, 75 }, { 28, 4, 71, 100 }, { 30, 4, 74, 80 }, { -1, 0, 0, 0 } };
static const frappe_t P_PERCU[] = { { 0, 6, 48, 110 }, { 4, 6, 60, 95 }, { 7, 4, 60, 75 }, { 10, 6, 48, 100 }, { 12, 6, 67, 100 }, { 16, 6, 48, 110 }, { 20, 6, 60, 95 }, { 23, 4, 60, 75 }, { 26, 6, 48, 100 }, { 28, 8, 72, 100 }, { -1, 0, 0, 0 } };
static const frappe_t P_TENUE[] = { { 0, 60, 57, 105 }, { 16, 60, 64, 105 }, { -1, 0, 0, 0 } };
static const frappe_t *const PHRASES[] = { P_NAPPE, P_NAPPE_B, P_BASSE, P_CLAVIER, P_STAB, P_MELODIE, P_MELODIE_B, P_CLOCHE, P_ARPEGE, P_PERCU, P_TENUE };

// Le son de la phrase, stéréo ; rend le plus de voix entendues d'un coup.
static int jouer(const patch_t *p, int phrase, int16_t *s)
{
    synthe_init();
    synthe_echo(3 * PAS_T, 45, 64);
    synthe_patch(0, p);
    synthe_grain_tempo(PAS_T);
    int voix = 0;
    for (int t = 0; t < TRAMES_MAX; t += BLOC)
    {
        for (const frappe_t *f = PHRASES[phrase]; f->pas >= 0; f++)
        {
            const int de = f->pas * PAS_T, a = de + f->duree * PAS_T / 4;
            if (a >= t && a < t + BLOC)
                synthe_note_off(0, f->note);
        }
        for (const frappe_t *f = PHRASES[phrase]; f->pas >= 0; f++)
            if (f->pas * PAS_T >= t && f->pas * PAS_T < t + BLOC)
                synthe_note_on(0, f->note, f->vel);
        for (int k = 0; k < 64; k++)
            if (k * PAS_T >= t && k * PAS_T < t + BLOC)
                synthe_lfo_pas((uint32_t)k, k * PAS_T - t);
        synthe_bloc(s + 2 * t);
        const int v = synthe_voix_actives();
        voix = v > voix ? v : voix;
    }
    return voix;
}

// --- Les mesures ----------------------------------------------------------------------------------------------------------------------
#define BANDES 20
#define TRANCHES 24
typedef struct
{
    int voix, crete;
    double force, centre, largeur, reste;       // dB, pesée comme l'oreille ; Hz ; 0 (mono) à 1 ; dB des derniers dixièmes de seconde
    double carte[BANDES][TRANCHES];
} mesure_t;

static void mesurer(int k, int16_t *s, mesure_t *m)
{
    memset(m, 0, sizeof(*m));
    m->voix = jouer(patch_de(k), phrase_de(k), s);
    double cote = 0, milieu = 0, fin = 0, somme = 0, pese = 0, haut = -200, tout = 0;
    for (int i = 0; i < TRAMES_MAX; i++)
    {
        const int g = s[2 * i], d = s[2 * i + 1];
        m->crete = abs(g) > m->crete ? abs(g) : m->crete;
        m->crete = abs(d) > m->crete ? abs(d) : m->crete;
        cote += (double)(g - d) * (g - d);
        milieu += (double)(g + d) * (g + d);
        if (i >= TRAMES_MAX - 3277)
            fin += (double)g * g + (double)d * d;
        else
            tout += (double)g * g + (double)d * d;
    }
    m->largeur = cote / (cote + milieu + 1);
    m->reste = 10 * log10((fin / 3277 + 1e-3) / (tout / TRAMES_MAX + 1e-3));
    for (int b = 0; b < BANDES; b++)
    {
        const double fc = 40.0 * pow(2.0, b * 0.44), w = 2 * M_PI * fc / FREQ_ECH, al = sin(w) / 5.6, a0 = 1 + al, b0 = al / a0, a1 = -2 * cos(w) / a0, a2 = (1 - al) / a0;
        double e[2][4] = { { 0 } }, de_bande = 0;
        // La pesée A, qui dit à peu près ce que l'oreille retient
        const double f2 = fc * fc, ra = 12194.0 * 12194.0 * f2 * f2 / ((f2 + 20.6 * 20.6) * sqrt((f2 + 107.7 * 107.7) * (f2 + 737.9 * 737.9)) * (f2 + 12194.0 * 12194.0)) * 1.2589;
        for (int i = 0; i < TRAMES_MAX; i++)
        {
            double x = (s[2 * i] + s[2 * i + 1]) / 65536.0;
            for (int j = 0; j < 2; j++)
            {
                const double y = b0 * (x - e[j][1]) - a1 * e[j][2] - a2 * e[j][3];
                e[j][1] = e[j][0], e[j][0] = x, e[j][3] = e[j][2], e[j][2] = y, x = y;
            }
            m->carte[b][i / (TRAMES_MAX / TRANCHES + 1)] += x * x;
            if (i < PHRASE_T)
                de_bande += x * x;
        }
        somme += de_bande * log(fc), pese += de_bande, m->force += de_bande * (0.25 + 0.75 * ra * ra);
    }
    m->centre = exp(somme / (pese + 1e-12));
    m->force = 10 * log10(m->force / PHRASE_T + 1e-12);
    for (int b = 0; b < BANDES; b++)
        for (int t = 0; t < TRANCHES; t++)
            m->carte[b][t] = 10 * log10(m->carte[b][t] * TRANCHES / TRAMES_MAX + 1e-10), haut = fmax(haut, m->carte[b][t]);
    for (int b = 0; b < BANDES; b++)
        for (int t = 0; t < TRANCHES; t++)
            m->carte[b][t] = fmax(m->carte[b][t] - haut, -45);
}

static double ecart(const mesure_t *a, const mesure_t *b)
{
    double s = 0, p = 0;
    for (int i = 0; i < BANDES; i++)
        for (int t = 0; t < TRANCHES; t++)
        {
            const double w = pow(10, fmax(a->carte[i][t], b->carte[i][t]) / 40);
            s += w * fabs(a->carte[i][t] - b->carte[i][t]), p += w;
        }
    return s / p + 6 * fabs(a->largeur - b->largeur);
}

static mesure_t T[TOUS_MAX];
static int16_t SON[TRAMES_MAX * 2 + 64];

static int voisin(int k, double *d)
{
    int lui = -1;
    *d = 1e9;
    for (int j = 0; j < nb_tous(); j++)
        if (j != k && phrase_de(j) == phrase_de(k) && ecart(&T[k], &T[j]) < *d)
            *d = ecart(&T[k], &T[j]), lui = j;
    return lui;
}

static int croissant(const void *a, const void *b) { return (*(const double *)a > *(const double *)b) - (*(const double *)a < *(const double *)b); }

// La force visée : la médiane de ceux de la ROM qui jouent la même phrase (sinon de toutes).
static double visee(int phrase)
{
    double l[TOUS_MAX];
    int n = 0;
    for (int tour = 0; tour < 2 && n < 3; tour++)
        for (int k = n = 0; k < NB_PREREGLAGES; k++)
            if (tour || phrase_de(k) == phrase || (phrase == NAPPE_BASSE && phrase_de(k) == NAPPE) || (phrase == MELODIE_BASSE && phrase_de(k) == MELODIE))
                l[n++] = T[k].force;
    qsort(l, (size_t)n, sizeof(l[0]), croissant);
    return l[n / 2];
}

static void le32(uint8_t *p, uint32_t v) { for (int i = 0; i < 4; i++) p[i] = (uint8_t)(v >> (8 * i)); }
static void ecrire_wav(const char *nom, const int16_t *s, int n)
{
    uint8_t t[44] = "RIFF    WAVEfmt \x10\0\0\0\1\0\2\0";
    le32(t + 4, 36 + (uint32_t)n * 4), le32(t + 24, 32728), le32(t + 28, 32728 * 4), le32(t + 32, 4 | 16 << 16), memcpy(t + 36, "data", 4), le32(t + 40, (uint32_t)n * 4);
    FILE *f = fopen(nom, "wb");
    if (!f) { printf("%s ne s'écrit pas\n", nom); exit(1); }
    fwrite(t, 1, 44, f), fwrite(s, 4, (size_t)n, f), fclose(f);
}

static void morceaux(const char *ou)
{
    static uint8_t octets[1 << 20];
    static projet_t p;
    static int joue[TOUS_MAX];
    DIR *d = opendir(ou);
    int nb = 0;
    for (struct dirent *e; d && (e = readdir(d));)
    {
        char nom[1024];
        if (!strstr(e->d_name, ".sds") || e->d_name[0] == '.') continue;
        snprintf(nom, sizeof(nom), "%s/%s", ou, e->d_name);
        FILE *f = fopen(nom, "rb");
        const size_t n = f ? fread(octets, 1, sizeof(octets), f) : 0;
        if (f) fclose(f);
        if (!projet_relire(octets, n, &p)) continue;
        nb++;
        for (int t = 0; t < NB_PISTES; t++)
            for (int k = 0; k < NB_PREREGLAGES; k++)
            {
                // (son volume, son pano et son écho se règlent au mixage : le même son)
                patch_t a = p.pistes[t].patch, b = PREREGLAGES[k].patch;
                a.p[P_VOLUME] = b.p[P_VOLUME], a.p[P_PAN] = b.p[P_PAN], a.p[P_ECHO] = b.p[P_ECHO];
                joue[k] += !memcmp(&a, &b, sizeof(a));
            }
    }
    printf("{\"morceaux\":%d,\"sons\":[", nb);
    for (int k = 0; k < NB_PREREGLAGES; k++) printf("%s%d", k ? "," : "", joue[k]);
    printf("]}\n");
}

int main(int argc, char **argv)
{
    if (argc > 2 && !strcmp(argv[1], "morceaux")) return morceaux(argv[2]), 0;
    const int voir = argc > 1 && !strcmp(argv[1], "voir"), ecrire = argc > 2 && !strcmp(argv[1], "ecrire");
    char nom[512];
    for (int k = 0; k < nb_tous(); k++)
    {
        mesurer(k, SON, &T[k]);
        if (ecrire) snprintf(nom, sizeof(nom), "%s/%03d.wav", argv[2], k), ecrire_wav(nom, SON, TRAMES_MAX);
    }
    int faits = 0, echecs = 0;
#define VERIFIER(c, ...) do { faits++; if (!(c)) echecs++, printf("  ÉCHEC : "), printf(__VA_ARGS__), printf("\n"); } while (0)
    FILE *j = NULL;
    if (ecrire)
    {
        // La batterie qui les accompagne : la 909, un temps sur quatre, un contretemps
        static int16_t fut[3][BATTERIE_MAX];
        static int32_t mix[PHRASE_T];
        static const uint8_t NEUFS[3][NB_SONS_FUT] = { { 50, 70, 64, 110 }, { 64, 64, 80, 95 }, { 64, 40, 40, 80 } };
        const int n[3] = { batterie_calculer(0, 6, NEUFS[0], fut[0], NULL), batterie_calculer(1, 6, NEUFS[1], fut[1], NULL), batterie_calculer(2, 6, NEUFS[2], fut[2], NULL) };
        for (int p = 0; p < 32; p++)
            for (int f = 0; f < 3; f++)
                if (f == 0 ? p % 4 == 0 : f == 1 ? p % 8 == 4 : p % 4 == 2)
                    for (int i = 0; i < n[f]; i++)
                        mix[(p * PAS_T + i) % PHRASE_T] += fut[f][i] * (f == 0 ? 60 : f == 1 ? 34 : 20) / 100;
        for (int i = 0; i < PHRASE_T; i++)
            SON[2 * i] = SON[2 * i + 1] = (int16_t)(mix[i] > 32767 ? 32767 : mix[i] < -32767 ? -32767 : mix[i]);
        snprintf(nom, sizeof(nom), "%s/batterie.wav", argv[2]), ecrire_wav(nom, SON, PHRASE_T);
        snprintf(nom, sizeof(nom), "%s/instruments.json", argv[2]);
        j = fopen(nom, "w");
        fprintf(j, "{\"phrase\":%.6f,\"sons\":[", PHRASE_T / 32728.5);
    }
    for (int k = 0; k < nb_tous(); k++)
    {
        const mesure_t *m = &T[k];
        const instrument_t *q = k < NB_PREREGLAGES ? NULL : &INSTRUMENTS[k - NB_PREREGLAGES];
        double d;
        const int lui = voisin(k, &d);
        const double manque = visee(phrase_de(k)) - m->force;
        const int v = patch_de(k)->p[P_VOLUME], mieux = (int)fmin(127, fmax(30, v * pow(10, manque / 40)));
        if (voir)
            printf("%c%-18s %5.1f dB (%+5.1f) vol %3d>%3d crête %5d voix %2d centre %5.0f large %.2f reste %4.0f  %s %.1f\n", q ? '+' : ' ', nom_de(k), m->force, -manque, v, mieux,
                   m->crete, m->voix, m->centre, m->largeur, m->reste, lui < 0 ? "-" : nom_de(lui), d);
        if (j)
            fprintf(j, "%s{\"fr\":\"%s\",\"ecran\":\"%s\",\"famille\":\"%s\",\"dit\":\"%s\",\"voix\":%d,\"voisin\":%d,\"ecart\":%.1f}", k ? ",\n" : "", nom_de(k), q ? q->ecran : "",
                    q ? q->famille : "", q ? q->dit : "", m->voix, lui, d);
        if (!q) continue;
        for (int i = 0; i < NB_PARAMS; i++)
            VERIFIER(q->patch.p[i] <= PARAMS[i].max, "%s : %s vaut %d, au plus %d", q->nom, PARAMS[i].nom, q->patch.p[i], PARAMS[i].max);
        VERIFIER(m->crete > 1500 && m->crete < 32600, "%s : crête %d", q->nom, m->crete);
        VERIFIER(fabs(manque) < 8 || (manque > 0 && v > 118 && manque < 12), "%s : %+.1f dB des autres (volume %d, %d irait)", q->nom, -manque, v, mieux);
        VERIFIER(m->voix <= NB_VOIX_SOLO, "%s : %d voix", q->nom, m->voix);
        VERIFIER(lui < 0 || d > 1.9, "%s et %s : %.1f dB d'écart", q->nom, nom_de(lui), d);
        for (int i = 0; i < k; i++)
            VERIFIER(strcmp(nom_de(i), q->nom), "deux sons nommés %s", q->nom);
        VERIFIER(strlen(q->nom) < NOM_MAX && strlen(q->ecran) <= 11, "%s : un nom trop long", q->nom);
    }
    if (j) fprintf(j, "]}\n"), fclose(j);
    printf("%d instruments, %d de plus que la ROM ; %d vérifications, %d échecs\n", nb_tous(), NB_RESERVE, faits, echecs);
    return echecs != 0 && !ecrire;
}
