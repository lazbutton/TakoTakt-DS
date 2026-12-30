// TakoTakt DS : les réglages du son nés avec la version 10 des projets, mesurés sur le
// son lui-même (essais/reglages, sur le Mac) : la course de la saturation et du bruit,
// les trois enveloppes (tenue, courbe), les deux LFO (formes, tempo, départ, fondu, ce
// qu'ils poussent), le filtre à 24 dB et le creux, le sub, les saturations, le lo-fi, la
// dérive, le départ des ondes ; et qu'un son d'avant sonne comme avant.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../source/coeur/projet.h"
#include "../source/coeur/synthe_interne.h"

static int essais, echecs;
#define VERIFIER(cond, ...)                                  \
    do                                                       \
    {                                                        \
        essais++;                                            \
        if (!(cond))                                         \
        {                                                    \
            echecs++;                                        \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);  \
            printf(__VA_ARGS__);                             \
            printf("\n");                                    \
        }                                                    \
    } while (0)

static void titre(const char *t) { printf("[reglages] %s\n", t); }

#define FE (HORLOGE_BUS / (double)TOPS_PAR_TRAME)
#define MS_BLOCS(ms) ((int)((ms) * FREQ_ECH / 1000 / BLOC))

// Un son nu : une scie tenue, sans filtre, ni enveloppe, ni écho, ni vélocité.
static patch_t nu(void)
{
    patch_t p;
    memset(&p, 0, sizeof(p));
    uint8_t *q = p.p;
    q[P_DEMITONS] = 24;
    q[P_DESACCORD] = 50;
    q[P_COUPURE] = 127;
    q[P_ENV_FILTRE] = q[P_ENV_MOD] = q[P_PAN] = 64;
    q[P_AS] = q[P_FS] = q[P_HS] = 127;
    q[P_VOLUME] = 100;
    q[P_FC] = q[P_AC] = q[P_HC] = COURBE_DROITE;
    q[P_LFO_FORME] = q[P_LFO2_FORME] = LFO_SINUS;
    return p;
}

static void jouer(const patch_t *p, int note)
{
    synthe_init();
    synthe_echo(8000, 0, 0);
    synthe_patch(0, p);
    synthe_note_on(0, note, 127);
}

#define SON_MAX (1 << 16)
static double son[SON_MAX];     // la gauche, de −1 à 1
static double son_d[SON_MAX];

static void ecouter(int trames)
{
    int16_t b[BLOC * 2];
    for (int t = 0; t < trames; t += BLOC)
    {
        synthe_bloc(b);
        for (int i = 0; i < BLOC; i++)
        {
            son[t + i] = b[2 * i] / 32768.0;
            son_d[t + i] = b[2 * i + 1] / 32768.0;
        }
    }
}

static double rms(const double *x, int de, int a)
{
    double s = 0;
    for (int i = de; i < a; i++)
        s += x[i] * x[i];
    return sqrt(s / (a - de));
}

static double db(double a, double b) { return 20 * log10((a + 1e-9) / (b + 1e-9)); }

// Le niveau d'une fréquence dans son[de..de + n[ (une fenêtre de Hann).
static double raie(int de, int n, double f)
{
    double c = 0, s = 0;
    for (int i = 0; i < n; i++)
    {
        double w = 0.5 - 0.5 * cos(2 * M_PI * i / n), a = 2 * M_PI * f * i / FE;
        c += w * son[de + i] * cos(a);
        s += w * son[de + i] * sin(a);
    }
    return 4 * sqrt(c * c + s * s) / n;
}

static double hz(double note) { return 440 * pow(2, (note - 69) / 12) * FE / FREQ_ECH; }

// Le niveau d'une voix tenue, le réglage « id » à « v ».
static double niveau(patch_t p, int id, int v)
{
    p.p[id] = (uint8_t)v;
    jouer(&p, 45);
    ecouter(12288);
    return rms(son, 4096, 12288);
}

static void essai_courses(void)
{
    titre("la saturation et le bruit montent doucement : aucun cran ne saute");
    patch_t p = nu();
    double avant = niveau(p, P_SATURATION, 0);
    double premier = fabs(db(niveau(p, P_SATURATION, 1), avant));
    VERIFIER(premier < 1.0, "le premier cran de la saturation change le niveau de %.2f dB", premier);
    double pire = 0;
    avant = niveau(p, P_SATURATION, 1);
    for (int v = 2; v <= 127; v++)
    {
        double n = niveau(p, P_SATURATION, v), e = fabs(db(n, avant));
        pire = e > pire ? e : pire;
        avant = n;
    }
    VERIFIER(pire < 0.35, "un cran de la saturation change le niveau de %.2f dB", pire);

    // Le bruit seul, dans le silence des oscillateurs (à −∞ : le sinus d'une note coupé).
    p.p[P_FORME1] = p.p[P_FORME2] = FORME_SINUS;
    double muet = niveau(p, P_BRUIT, 0);
    double b10 = niveau(p, P_BRUIT, 10), b127 = niveau(p, P_BRUIT, 127);
    VERIFIER(fabs(db(b10, muet)) < 0.05, "le bruit à 10 change le niveau de %.2f dB", db(b10, muet));
    VERIFIER(b127 > muet * 1.1, "le bruit à fond ne s'entend pas");
}

static void essai_comme_avant(void)
{
    titre("un son d'avant la version 10 : ce qu'il ne disait pas est neutre, ses courses converties");
    for (int s = 0; s < 128; s++)
    {
        patch_t p = nu();
        p.p[P_SATURATION] = p.p[P_BRUIT] = (uint8_t)s;
        p.p[P_FA] = 11;
        p.p[P_FD] = 22;
        p.p[P_FS] = 33;
        p.p[P_FR] = 44;
        p.p[P_VELOCITE] = 55;
        p.p[P_LFO_LARGEUR] = 66;
        memset(p.p + NB_PARAMS_V9, 0xAA, NB_PARAMS - NB_PARAMS_V9);
        patch_depuis_v9(&p);
        synthe_init();
        synthe_patch(0, &p);
        const cuit_t *c = &S.pistes[0].c;
        // Les lois d'avant : 16 + 240 s / 127 seizièmes, et s × 128 / 127 cent-vingt-huitièmes.
        double sat = s ? (16 + s * 240 / 127) / 16.0 : 0, bruit = s * 128 / 127 / 128.0;
        VERIFIER(s ? fabs(db(c->sat / 256.0, sat)) < 0.16 : !c->sat, "saturation %d : %.3f au lieu de %.3f", s,
                 c->sat / 256.0, sat);
        VERIFIER(s ? fabs(db(c->bruit / 32768.0, bruit)) < 0.7 : !c->bruit, "bruit %d : %.4f au lieu de %.4f", s,
                 c->bruit / 32768.0, bruit);
        VERIFIER(p.p[P_HA] == 11 && p.p[P_HD] == 22 && p.p[P_HS] == 33 && p.p[P_HR] == 44 && p.p[P_VEL_FILTRE] == 55,
                 "l'enveloppe de la hauteur, ou la vélocité du filtre, n'est pas celle d'avant");
        VERIFIER(!p.p[P_LFO_LARGEUR] && !c->lfo_sert, "un LFO qui ne menait rien mène quelque chose");
        VERIFIER(!c->lofi && !c->sub_sorte && !c->sat_sorte && !c->derive && !c->phase && !c->bruit_env && !c->fc
                 && !c->ac && !c->hc && !c->ft && !c->at && !c->ht && !c->vel_h, "un réglage neuf n'est pas neutre");
    }
    patch_t p = nu();
    p.p[P_FORME2] = FORME_CARRE;
    p.p[P_LFO_LARGEUR] = 66;
    patch_depuis_v9(&p);
    VERIFIER(p.p[P_LFO_LARGEUR] == 66, "la largeur d'un carré, menée par le LFO, s'est perdue");
    int d_avant = 0;
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        patch_t q = PREREGLAGES[i].patch, r = q;
        for (int k = 0; k < NB_PARAMS; k++)
            VERIFIER(q.p[k] <= PARAMS[k].max, "« %s » : %s hors de ses bornes", PREREGLAGES[i].nom, PARAMS[k].nom);
        patch_depuis_v9(&r);
        d_avant += !memcmp(q.p + NB_PARAMS_V9, r.p + NB_PARAMS_V9, NB_PARAMS - NB_PARAMS_V9);
    }
    // (ceux d'après la version 10, TOUT de synthe.c, se servent des réglages neufs)
    VERIFIER(d_avant >= 62, "%d préréglages ont la suite d'un son d'avant, au lieu de 62", d_avant);
}

// L'enveloppe du volume, relevée au niveau du synthé, bloc par bloc.
static double env(int quelle)
{
    const voix_t *v = &S.voix[0];
    const cuit_t *c = &S.pistes[0].c;
    int32_t n = quelle == 0 ? env_lue(v->env_a, c->ac) : (quelle == 1 ? env_lue(v->env_f, c->fc) : env_lue(v->env_h, c->hc));
    return n / (double)UN_Q24;
}

static void essai_enveloppes(void)
{
    titre("enveloppes : la tenue garde le haut le temps dit, puis le déclin ; lâchée pendant, elle tombe d'en haut");
    static const uint8_t T[3][4] = { { P_AA, P_AT, P_AD, P_AS }, { P_FA, P_FT, P_FD, P_FS }, { P_HA, P_HT, P_HD, P_HS } };
    int16_t b[BLOC * 2];
    for (int e = 0; e < 3; e++)
    {
        patch_t p = nu();
        p.p[P_ENV_MOD] = 80;
        p.p[T[e][0]] = 0;
        p.p[T[e][1]] = 70;      // 0,16 s
        p.p[T[e][2]] = 40;
        p.p[T[e][3]] = 0;
        jouer(&p, 45);
        int haut = 0, blocs = 0;
        for (; blocs < 2000; blocs++)
        {
            synthe_bloc(b);
            if (env(e) >= 0.999)
                haut++;
            else if (haut)
                break;
        }
        double ms = haut * BLOC * 1000.0 / FREQ_ECH, voulu = 1000 * 0.001 * pow(10000, 70 / 127.0);
        VERIFIER(fabs(ms - voulu) < 4, "enveloppe %d : tenue %.0f ms au lieu de %.0f", e, ms, voulu);
        jouer(&p, 45);
        for (int i = 0; i < 40; i++)
            synthe_bloc(b);
        VERIFIER(S.voix[0].env_a >= 0 && env(e) > 0.999, "enveloppe %d : pas en haut pendant la tenue", e);
        synthe_note_off(0, 45);
        synthe_bloc(b);
        VERIFIER(env(e) < 1 && S.voix[0].env_a <= UN_Q24, "enveloppe %d : lâchée, elle reste en haut", e);
    }

    titre("enveloppes : la courbe ronde garde du corps, la sèche tombe d'abord ; les bouts ne bougent pas");
    double milieu[3];
    for (int k = 0; k < 3; k++)
    {
        patch_t p = nu();
        p.p[P_AD] = 90;
        p.p[P_AS] = 0;
        p.p[P_AC] = (uint8_t)(k * 63 + (k == 1));       // 0, 64, 126
        jouer(&p, 45);
        for (int i = 0; i < 3; i++)
            synthe_bloc(b);
        VERIFIER(env(0) > 0.95, "courbe %d : elle part de %.2f", k, env(0));
        for (int i = 0; i < 70; i++)
            synthe_bloc(b);
        milieu[k] = env(0);
        for (int i = 0; i < 3000; i++)
            synthe_bloc(b);
        VERIFIER(!synthe_voix_actives(), "courbe %d : la voix ne finit pas", k);
    }
    VERIFIER(milieu[0] < milieu[1] * 0.85 && milieu[2] > milieu[1] * 1.15, "sèche %.2f, droite %.2f, ronde %.2f",
             milieu[0], milieu[1], milieu[2]);

    titre("enveloppe de la hauteur : elle a la sienne, sans celle du filtre ; douce, la note monte moins");
    patch_t p = nu();
    p.p[P_FORME1] = FORME_SINUS;
    p.p[P_ENV_MOD] = 64 + 16;       // 12 demi-tons
    p.p[P_FS] = 0;                  // le filtre, lui, retombe tout de suite
    p.p[P_FD] = 0;
    jouer(&p, 57);
    ecouter(16384);
    double octave = raie(8192, 8192, hz(57 + 16 * 195 / 256.0)), note = raie(8192, 8192, hz(57));
    VERIFIER(octave > 20 * note, "la hauteur suit encore l'enveloppe du filtre (%.3f contre %.3f)", octave, note);
    p.p[P_VEL_HAUTEUR] = 127;
    synthe_init();
    synthe_patch(0, &p);
    synthe_note_on(0, 57, 1);
    ecouter(16384);
    note = raie(8192, 8192, hz(57));
    VERIFIER(note > 20 * raie(8192, 8192, hz(57 + 16 * 195 / 256.0)), "une note douce monte autant");
}

static void essai_velocites(void)
{
    titre("vélocité : celle du volume ne touche plus au filtre, celle du filtre ne touche pas au volume");
    int16_t b[BLOC * 2];
    for (int k = 0; k < 2; k++)
    {
        double n[2], aigu[2];
        for (int v = 0; v < 2; v++)
        {
            patch_t p = nu();
            p.p[P_COUPURE] = 60;
            p.p[k ? P_VEL_FILTRE : P_VELOCITE] = 127;
            synthe_init();
            synthe_patch(0, &p);
            synthe_note_on(0, 33, v ? 127 : 30);
            for (int i = 0; i < 100; i++)
                synthe_bloc(b);
            ecouter(16384);
            n[v] = raie(0, 16384, hz(33));
            aigu[v] = raie(0, 16384, 20 * hz(33));
        }
        double fort = db(n[1], n[0]), clair = db(aigu[1], aigu[0]) - fort;
        VERIFIER(k ? fabs(fort) < 2 && clair > 10 : fort > 6 && fabs(clair) < 1,
                 "%s : %+.1f dB de volume, %+.1f dB d'aigu", k ? "filtre" : "volume", fort, clair);
    }
}

// Les valeurs d'un LFO sur « n » blocs.
static int32_t lu[8192];
static void relever(int n, bool second)
{
    int16_t b[BLOC * 2];
    for (int i = 0; i < n; i++)
    {
        synthe_bloc(b);
        lu[i] = second ? S.pistes[0].lfo2 : S.pistes[0].lfo;
    }
}

static void essai_lfo(void)
{
    titre("LFO : chaque forme reste dans ses bornes et va de bas en haut ; la rampe monte, la pompe repart d'en bas");
    for (int second = 0; second < 2; second++)
        for (int f = 0; f < NB_LFO_FORMES; f++)
        {
            patch_t p = nu();
            p.p[second ? P_LFO2_FORME : P_LFO_FORME] = (uint8_t)f;
            p.p[second ? P_LFO2_VITESSE : P_LFO_VITESSE] = 90;
            p.p[second ? P_LFO2_HAUTEUR : P_LFO_HAUTEUR] = 20;
            jouer(&p, 45);
            relever(8000, second);
            int32_t mn = 1 << 20, mx = -(1 << 20), saut = 0;
            int montees = 0;
            for (int i = 1; i < 8000; i++)
            {
                mn = lu[i] < mn ? lu[i] : mn;
                mx = lu[i] > mx ? lu[i] : mx;
                saut = abs(lu[i] - lu[i - 1]) > saut ? abs(lu[i] - lu[i - 1]) : saut;
                montees += lu[i] >= lu[i - 1];
            }
            VERIFIER(mn >= -32768 && mx <= 32768 && mn < -27000 && mx > 27000, "LFO %d, forme %d : de %d à %d", second + 1, f,
                     mn, mx);
            if (f == LFO_DERIVE || f == LFO_SINUS || f == LFO_TRIANGLE)
                VERIFIER(saut < 3000, "LFO %d, forme %d : elle saute de %d", second + 1, f, saut);
            if (f == LFO_RAMPE || f == LFO_POMPE)
                VERIFIER(montees > 7800, "LFO %d, forme %d : elle ne monte que %d fois sur 8000", second + 1, f, montees);
            if (f == LFO_SCIE)
                VERIFIER(montees < 200, "la scie monte %d fois", montees);
        }

    titre("LFO : calé, il fait ses tours au tempo, tombe sur les pas, et ne dérive pas");
    static const double PAS[NB_LFO_TEMPOS] = { 0, 64, 32, 16, 8, 6, 4, 3, 8 / 3.0, 2, 4 / 3.0, 1, 2 / 3.0, 0.5 };
    for (int t = 1; t < NB_LFO_TEMPOS; t++)
    {
        VERIFIER(fabs(LFO_CYCLE / (double)LFO_TEMPOS[t] - PAS[t]) < 1e-9, "la division %d dure %f pas", t,
                 LFO_CYCLE / (double)LFO_TEMPOS[t]);
        patch_t p = nu();
        p.p[P_LFO_FORME] = LFO_RAMPE;
        p.p[P_LFO_TEMPO] = (uint8_t)t;
        p.p[P_LFO_HAUTEUR] = 1;
        jouer(&p, 45);
        // 132 à la noire : 3719,1 trames par pas, qui ne tombent jamais juste sur un bloc.
        const double pas = FE * 60 / 132 / 4;
        synthe_grain_tempo((int)pas);
        int16_t b[BLOC * 2];
        uint32_t k = 0;
        double pire = 0;
        for (int64_t trame = 0; trame < (int64_t)(pas * 70); trame += BLOC)
        {
            int64_t la = (int64_t)ceil(k * pas);
            if (la < trame + BLOC)
                synthe_lfo_pas(k++, (int)(la - trame));
            synthe_bloc(b);
            double tours = (trame + BLOC) / pas / PAS[t], voulu = tours - floor(tours);
            double entendu = S.pistes[0].lfo_phase / 4294967296.0, e = fabs(entendu - voulu);
            e = e > 0.5 ? 1 - e : e;
            pire = e > pire ? e : pire;
        }
        VERIFIER(pire < 0.003, "la division %d s'écarte de %.4f tour", t, pire);
    }

    titre("LFO : la pompe calée à la noire creuse le volume sur chaque temps");
    {
        patch_t p = nu();
        p.p[P_LFO_FORME] = LFO_POMPE;
        p.p[P_LFO_TEMPO] = 6;       // 1/4
        p.p[P_TREMOLO] = 127;
        jouer(&p, 57);
        const int pas = 4096;       // 120 à la noire, en blocs ronds
        synthe_grain_tempo(pas);
        for (int k = 0; k < 12; k++)
        {
            synthe_lfo_pas((uint32_t)k, 0);
            ecouter(pas);
            double n = rms(son, 0, 512), fin = rms(son, 2048, 4096);
            if (k % 4 == 0)
                VERIFIER(n < 0.35 * fin, "temps %d : %.3f au départ, %.3f ensuite", k / 4, n, fin);
            else if (k % 4 == 3)
                VERIFIER(n > 0.9 * fin, "avant le temps : %.3f puis %.3f", n, fin);
        }
    }

    titre("LFO : libre, il tourne sans les notes ; à la note, il repart avec elle ; en fondu, il entre peu à peu");
    for (int second = 0; second < 2; second++)
    {
        const int depart = second ? P_LFO2_DEPART : P_LFO_DEPART, haut = second ? P_LFO2_HAUTEUR : P_LFO_HAUTEUR;
        patch_t p = nu();
        p.p[second ? P_LFO2_FORME : P_LFO_FORME] = LFO_CARRE;
        p.p[second ? P_LFO2_VITESSE : P_LFO_VITESSE] = 60;
        p.p[haut] = 127;
        const uint32_t *phase = second ? &S.pistes[0].lfo2_phase : &S.pistes[0].lfo_phase;
        const uint32_t *un = second ? &S.pistes[0].c.lfo2_pas : &S.pistes[0].c.lfo_pas;
        jouer(&p, 45);
        relever(300, second);
        synthe_note_on(0, 52, 100);
        relever(1, second);
        VERIFIER(*phase == 301 * *un, "libre, la note l'a fait repartir");
        p.p[depart] = 1;
        jouer(&p, 45);
        relever(300, second);
        synthe_note_on(0, 52, 100);
        relever(1, second);
        VERIFIER(*phase == *un && lu[0] > 32000, "à la note : la phase à %u, la valeur à %d", *phase, lu[0]);
        p.p[depart] = 80;       // sur la course des enveloppes, 94 : 0,9 s
        jouer(&p, 45);
        relever(1200, second);
        int moitie = 0;
        while (moitie < 1200 && abs(lu[moitie]) < 16384)
            moitie++;
        VERIFIER(lu[0] < 400 && abs(lu[1100]) > 32000 && fabs(moitie * BLOC / (double)FREQ_ECH - 0.46) < 0.05,
                 "le fondu : %d au départ, à moitié au bout de %d blocs, puis %d", lu[0], moitie, lu[1100]);
        // Pendant le fondu, le volume part d'en haut, pas du milieu.
        p.p[haut] = 0;
        p.p[second ? P_LFO2_VOLUME : P_TREMOLO] = 127;
        p.p[second ? P_LFO2_FORME : P_LFO_FORME] = LFO_SCIE;
        jouer(&p, 45);
        relever(1, second);
        VERIFIER(S.pistes[0].m_volume > 32000, "le trémolo en fondu creuse déjà le volume : %d", S.pistes[0].m_volume);
    }

    titre("LFO : la quatrième case mène la largeur, l'indice de FM, ou le pano, selon le son");
    {
        patch_t p = nu();
        VERIFIER(patch_timbre(&p, false) == TIMBRE_PANO, "deux scies");
        p.p[P_FORME2] = FORME_CARRE;
        VERIFIER(patch_timbre(&p, false) == TIMBRE_LARGEUR && patch_timbre(&p, true) == TIMBRE_PANO, "un carré, un sample");
        p.p[P_MODE] = MODE_FM;
        VERIFIER(patch_timbre(&p, false) == TIMBRE_LARGEUR, "un carré qui module");
        p.p[P_FORME1] = FORME_CARRE;
        p.p[P_FORME2] = FORME_SINUS;
        VERIFIER(patch_timbre(&p, false) == TIMBRE_FM, "un sinus qui module");
        for (int second = 0; second < 2; second++)
        {
            p = nu();
            p.p[second ? P_LFO2_VITESSE : P_LFO_VITESSE] = 60;      // 0,85 Hz
            p.p[second ? P_LFO2_TIMBRE : P_LFO_LARGEUR] = 127;
            jouer(&p, 57);
            ecouter(49152);
            double g = 0, d = 0;
            for (int i = 0; i + 1024 <= 49152; i += 1024)
            {
                double e = db(rms(son, i, i + 1024), rms(son_d, i, i + 1024));
                g = e > g ? e : g;
                d = e < d ? e : d;
            }
            VERIFIER(g > 20 && d < -20, "LFO %d : le pano va de %.0f à %.0f dB", second + 1, g, d);
            synthe_param(0, second ? P_LFO2_TIMBRE : P_LFO_LARGEUR, 0);
            ecouter(8192);
            VERIFIER(fabs(db(rms(son, 4096, 8192), rms(son_d, 4096, 8192))) < 0.1, "rendu à zéro, le pano ne revient pas");
            p.p[P_MODE] = MODE_FM;
            p.p[P_FORME2] = FORME_SINUS;
            jouer(&p, 57);
            ecouter(49152);
            double mn = 1, mx = 0;
            for (int i = 0; i + 4096 <= 49152; i += 4096)
            {
                double r = raie(i, 4096, hz(57));
                mn = r < mn ? r : mn;
                mx = r > mx ? r : mx;
            }
            VERIFIER(mx > 2 * mn, "LFO %d : l'indice ne bouge pas (%.3f à %.3f)", second + 1, mn, mx);
        }
    }
}

static void essai_filtres(void)
{
    titre("filtre : à 24 dB, il coupe deux fois plus ; la résonance garde sa pointe ; le creux ôte la coupure seule");
    double octaves[2][2];
    for (int f = 0; f < 2; f++)
    {
        patch_t p = nu();
        p.p[P_FILTRE] = f ? FILTRE_BAS_24 : FILTRE_BAS;
        p.p[P_COUPURE] = 60;        // la note 72,9 : 551 Hz
        p.p[P_RESO] = 40;
        p.p[P_VOLUME] = 127;
        jouer(&p, 45);              // une scie à 110 Hz : une raie partout
        ecouter(49152);
        const double fo = hz(45);
        for (int k = 0; k < 2; k++)
            octaves[f][k] = db(raie(16384, 32768, 32 * fo) * 32, raie(16384, 32768, (k ? 16 : 1) * fo) * (k ? 16 : 1));
    }
    // De 16 à 32 fois la fondamentale, une octave ; et tout ce que le filtre ôte à la 32e.
    VERIFIER(fabs(octaves[0][1] + 12) < 2 && fabs(octaves[1][1] + 24) < 3, "une octave : %.1f dB, et %.1f à 24 dB",
             octaves[0][1], octaves[1][1]);
    VERIFIER(octaves[1][0] < 1.7 * octaves[0][0], "la 32e raie : %.1f dB, et %.1f à 24 dB", octaves[0][0], octaves[1][0]);
    double pointe[2];
    for (int f = 0; f < 2; f++)
    {
        patch_t p = nu();
        p.p[P_FILTRE] = f ? FILTRE_BAS_24 : FILTRE_BAS;
        p.p[P_COUPURE] = 57;
        p.p[P_RESO] = 110;
        p.p[P_FORME1] = FORME_SINUS;
        p.p[P_VOLUME] = 40;
        jouer(&p, 70);
        ecouter(16384);
        double la = rms(son, 8192, 16384);
        p.p[P_COUPURE] = 127;
        jouer(&p, 70);
        ecouter(16384);
        pointe[f] = db(la, rms(son, 8192, 16384));
    }
    VERIFIER(pointe[0] > 8 && fabs(pointe[0] - pointe[1]) < 3, "la pointe : %.1f dB, et %.1f à 24 dB", pointe[0], pointe[1]);
    patch_t p = nu();
    p.p[P_FILTRE] = FILTRE_CREUX;
    p.p[P_FORME1] = FORME_SINUS;
    p.p[P_RESO] = 60;
    double n[3];
    static const int NOTES[3] = { 40, 70, 100 };
    p.p[P_COUPURE] = 57;            // la note 70,3
    for (int i = 0; i < 3; i++)
    {
        jouer(&p, NOTES[i]);
        ecouter(16384);
        n[i] = rms(son, 8192, 16384);
    }
    VERIFIER(db(n[1], n[0]) < -25 && fabs(db(n[2], n[0])) < 1.5, "le creux : %.1f dB à la coupure, %.1f au-dessus",
             db(n[1], n[0]), db(n[2], n[0]));

    titre("filtre : passer de l'un à l'autre sous une note tenue ne claque pas plus qu'avant");
    p = nu();
    p.p[P_COUPURE] = 60;
    jouer(&p, 45);
    for (int k = 0; k < 40; k++)
    {
        synthe_param(0, P_FILTRE, k % 5);
        ecouter(2048);
        double crete = 0;
        for (int i = 0; i < 2048; i++)
            crete = fabs(son[i]) > crete ? fabs(son[i]) : crete;
        VERIFIER(crete < 0.95, "filtre %d : une crête à %.2f", k % 5, crete);
    }
}

static void essai_timbre(void)
{
    titre("sub : un carré ou un sinus, une ou deux octaves dessous");
    for (int s = 0; s < NB_SUBS; s++)
    {
        patch_t p = nu();
        p.p[P_FORME1] = p.p[P_FORME2] = FORME_SINUS;
        p.p[P_SUB] = 127;
        p.p[P_SUB_SORTE] = (uint8_t)s;
        jouer(&p, 69);
        ecouter(32768);
        double un = raie(16384, 16384, hz(57)), deux = raie(16384, 16384, hz(45)), trois = raie(16384, 16384, 3 * hz(s < 2 ? 57 : 45));
        double la = s < 2 ? un : deux;
        VERIFIER(la > 0.1 && (s < 2 ? deux : un) < la / 100, "sub %d : %.3f à une octave, %.3f à deux", s, un, deux);
        VERIFIER(s & 1 ? trois < la / 100 : trois > la / 5, "sub %d : son troisième harmonique à %.4f", s, trois);
    }

    titre("saturations : au plus bas presque rien, au plus haut chacune sa couleur ; jamais au-delà du plein");
    double h3[NB_SATURS];
    for (int s = 0; s < NB_SATURS; s++)
    {
        patch_t p = nu();
        p.p[P_FORME1] = FORME_SINUS;
        p.p[P_SATUR_SORTE] = (uint8_t)s;
        double sans = niveau(p, P_SATURATION, 0), peu = niveau(p, P_SATURATION, 1);
        VERIFIER(fabs(db(peu, sans)) < 1, "saturation %d, au premier cran : %+.2f dB", s, db(peu, sans));
        p.p[P_SATURATION] = 90;
        jouer(&p, 45);
        ecouter(32768);
        double crete = 0;
        for (int i = 8192; i < 32768; i++)
            crete = fabs(son[i]) > crete ? fabs(son[i]) : crete;
        h3[s] = raie(16384, 16384, 3 * hz(45)) / raie(16384, 16384, hz(45));
        VERIFIER(crete < 0.9, "saturation %d : une crête à %.2f", s, crete);
    }
    VERIFIER(h3[SATUR_PLI] > 0.6 && h3[SATUR_DURE] > 0.2 && h3[SATUR_DOUCE] > 0.2 && h3[SATUR_DOUCE] < 0.5,
             "le troisième harmonique : %.2f, %.2f, %.2f", h3[0], h3[1], h3[2]);

    titre("lo-fi : de plus en plus de marches, sans composante continue ni saut de niveau");
    patch_t p = nu();
    p.p[P_FORME1] = FORME_SINUS;
    double sans = niveau(p, P_LOFI, 0), avant = 0;
    for (int v = 1; v <= 127; v += 14)
    {
        double n = niveau(p, P_LOFI, v), moyenne = 0, reste = 0;
        for (int i = 4096; i < 12288; i++)
            moyenne += son[i] / 8192;
        const double f = hz(45), c = raie(4096, 8192, f);
        reste = sqrt(fmax(0, n * n - c * c / 2)) / n;
        VERIFIER(fabs(db(n, sans)) < 1.5, "lo-fi %d : %+.2f dB", v, db(n, sans));
        VERIFIER(fabs(moyenne) < 0.01, "lo-fi %d : une composante continue de %.3f", v, moyenne);
        if (v > 60)
            VERIFIER(reste > avant * 0.9, "lo-fi %d : %.3f de reste, après %.3f", v, reste, avant);
        avant = reste;
    }
    VERIFIER(avant > 0.05, "le lo-fi à fond ne s'entend pas : %.3f", avant);

    titre("claque : le bruit suit l'enveloppe du filtre, et s'en va avec elle");
    p = nu();
    p.p[P_FORME1] = p.p[P_FORME2] = FORME_SINUS;
    p.p[P_BRUIT] = 127;
    p.p[P_BRUIT_ENV] = 127;
    p.p[P_FD] = 50;
    p.p[P_FS] = 0;
    jouer(&p, 24);
    ecouter(32768);
    double coup = 0, fin = 0;
    for (int k = 0; k < 40; k++)            // entre 5 et 9 kHz, loin du sinus
    {
        coup += raie(0, 512, 5000 + k * 100);
        fin += raie(16384, 512, 5000 + k * 100);
    }
    VERIFIER(coup > 30 * fin, "le bruit : %.4f à l'attaque, %.4f après", coup, fin);

    titre("dérive : chaque note un peu à côté, jamais de plus de 30 centièmes, la même suite à chaque fois");
    p = nu();
    p.p[P_DERIVE] = 127;
    int32_t suite[2][40], mn = 1000, mx = -1000;
    for (int tour = 0; tour < 2; tour++)
    {
        synthe_init();
        synthe_patch(0, &p);
        int16_t b[BLOC * 2];
        for (int i = 0; i < 40; i++)
        {
            synthe_note_on(0, 40 + i, 100);
            const voix_t *v = NULL;
            for (int k = 0; k < VOIX_MAX; k++)
                if (S.voix[k].etat == VOIX_TENUE && S.voix[k].note == 40 + i)
                    v = &S.voix[k];
            suite[tour][i] = v ? v->ecart : 9999;
            mn = suite[tour][i] < mn ? suite[tour][i] : mn;
            mx = suite[tour][i] > mx ? suite[tour][i] : mx;
            synthe_note_off(0, 40 + i);
            synthe_bloc(b);
        }
    }
    VERIFIER(mn >= -77 && mx <= 77 && mx - mn > 80, "la dérive va de %d à %d", mn, mx);
    VERIFIER(!memcmp(suite[0], suite[1], sizeof(suite[0])), "la dérive n'est pas la même deux fois de suite");

    titre("départ des ondes : calées, toutes les notes ont la même attaque");
    p = nu();
    p.p[P_DESACCORD] = 57;
    p.p[P_MIX] = 64;
    p.p[P_PHASE] = 1;
    p.p[P_AR] = 0;
    double premiere[1024];
    synthe_init();
    synthe_echo(8000, 0, 0);
    synthe_patch(0, &p);
    for (int i = 0; i < 5; i++)
    {
        synthe_note_on(0, 45, 100);
        ecouter(1024);
        double e = 0;
        for (int k = 0; k < 1024; k++)
            e = i && fabs(son[k] - premiere[k]) > e ? fabs(son[k] - premiere[k]) : e;
        if (!i)
            memcpy(premiere, son, sizeof(premiere));
        VERIFIER(e < 0.002, "la note %d s'écarte de la première de %.3f", i + 1, e);
        synthe_note_off(0, 45);
        ecouter(8192);
    }
}

static void essai_textes(void)
{
    titre("textes : chaque valeur de chaque réglage tient dans sa case (11 octets), et n'est pas vide");
    synthe_init();
    for (int id = 0; id < NB_PARAMS; id++)
        for (int v = 0; v <= PARAMS[id].max; v++)
        {
            char t[64];
            memset(t, 0, sizeof(t));
            synthe_texte_valeur(id, v, t);
            VERIFIER(t[0] && strlen(t) <= 11, "%s à %d : « %s »", PARAMS[id].nom, v, t);
        }
    char t[24];
    synthe_texte_valeur(P_LFO_DEPART, 0, t);
    VERIFIER(!strcmp(t, "Libre"), "départ 0 : %s", t);
    synthe_texte_valeur(P_LFO_DEPART, 1, t);
    VERIFIER(!strcmp(t, "Note"), "départ 1 : %s", t);
    synthe_texte_valeur(P_LFO_TEMPO, 6, t);
    VERIFIER(!strcmp(t, "1/4"), "tempo 6 : %s", t);
    synthe_texte_valeur(P_AT, 0, t);
    VERIFIER(!strcmp(t, "Non"), "tenue 0 : %s", t);
}

int main(void)
{
    essai_courses();
    essai_comme_avant();
    essai_enveloppes();
    essai_velocites();
    essai_lfo();
    essai_filtres();
    essai_timbre();
    essai_textes();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs != 0;
}
