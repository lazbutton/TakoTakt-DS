// TakoTakt Lab, essais : les neuf vues de l'écran du haut (fiche L13), chacune
// devant un signal connu, lues sur l'écran, pixel par pixel.
//
// Un signal connu : le moteur calcule ses blocs comme d'habitude (labo_bloc),
// et l'essai écrit le sien par-dessus dans l'anneau de l'écoute. Les notes,
// elles, passent par le synthé. À chaque image, l'écran dessiné par morceaux
// est comparé à un dessin complet.
//
//   ./vues            les essais
//   ./vues cout       ce que chaque vue redessine (zones, pixels), en plus

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "faux_ds.h"
#include "faux_micro.h"
#include "modele/phrase.h"
#include "moteur/effets.h"
#include "moteur/mouvement.h"
#include "moteur/rendu_sample.h"
#include "ui/vues/fourier.h"
#include "ui/vues/mesure.h"
#include "ui/vues/portrait.h"
#include "ui/vues/prise.h"

extern const int16_t SPECTRE_TAN[VUE_COLONNES + 1];
int champ_largeur(void);
const char *portrait_texte(int k);

// Le banc du signal

typedef void (*signal_t)(double t, double *g, double *d);   // t en trames, −1 à 1
static double temps;
static bool une_sur_deux;      // comme la DS, qui dessine un écran par image

// Une image : un soixantième de seconde du signal (NULL : le vrai son du Lab).
static void image(signal_t s)
{
    static int16_t bloc[2 * BLOC];
    static double reste;
    reste += 32728.5 / 60 / BLOC;
    for (; reste >= 1; reste -= 1)
    {
        labo_bloc(bloc);
        if (!s)
            continue;
        int fin;
        int16_t *e = (int16_t *)(uintptr_t)labo_ecoute(&fin);
        for (int i = 0; i < BLOC; i++, temps++)
        {
            double g, d;
            s(temps, &g, &d);
            int k = (fin - BLOC + i) & (ECOUTE_TRAMES - 1);
            e[2 * k] = (int16_t)lround(g * 32767);
            e[2 * k + 1] = (int16_t)lround(d * 32767);
        }
    }
    faux_entrees(0, false, 0, 0);
    ui_tache();
    static int numero;
    if (une_sur_deux && ++numero & 1)
        return;
    ui_dessiner(HAUT);
    dessin_envoyer();
    static uint16_t copie[HAUTEUR * LARGEUR];
    memcpy(copie, dessin_image(HAUT), sizeof(copie));
    zones_oublier(HAUT);
    ui_dessiner(HAUT);
    int ecart = -1;
    for (int i = 0; i < HAUTEUR * LARGEUR && ecart < 0; i++)
        ecart = copie[i] != dessin_image(HAUT)[i] ? i : -1;
    VERIFIER(ecart < 0, "la vue %s diffère d'un dessin complet, en %d, %d", haut_vue_nom(), ecart % LARGEUR, ecart / LARGEUR);
}

static void images(int n, signal_t s)
{
    for (int i = 0; i < n; i++)
        image(s);
}

static void ouvrir(const char *page, const char *vue)
{
    banc_demarrer();
    page_ouvrir(page);
    VERIFIER(haut_vue(vue) && !strcmp(haut_vue_nom(), vue), "la vue %s", vue);
    temps = 0;
}

// L'écran, compté depuis le coin du dessin de la vue.
static uint16_t px(int x, int y)
{
    return dessin_image(HAUT)[(VUE_DESSIN_Y + y) * LARGEUR + VUE_X + x];
}

// Le premier pixel de cette couleur dans une colonne, d'en haut ; −1.
static int premier(int x, uint16_t c)
{
    for (int y = 0; y < VUE_DESSIN_H; y++)
        if (px(x, y) == c)
            return y;
    return -1;
}

static int compter(int x, uint16_t c)
{
    int n = 0;
    for (int y = 0; y < VUE_DESSIN_H; y++)
        n += px(x, y) == c;
    return n;
}

static double F1, F2, F3, A1 = 0.25;
static double sin_de(double f, double t) { return sin(2 * M_PI * f * t / FREQ_ECH); }
static void silence(double t, double *g, double *d) { (void)t; *g = *d = 0; }
static void un_sinus(double t, double *g, double *d) { *g = *d = A1 * sin_de(F1, t); }
static void trois_sinus(double t, double *g, double *d)
{
    *g = *d = 0.1 * (sin_de(F1, t) + sin_de(F2, t) + sin_de(F3, t));
}

// Les outils

static void essai_entiers(void)
{
    banc_titre("les entiers : log2, 2^x, racine, la période et la fréquence d'une note");
    labo_init();
    double pire = 0;
    for (double v = 1; v < 1.8e19; v *= 1.0137)
    {
        uint64_t n = (uint64_t)v;
        double e = fabs(log2_q8(n) - 256 * log2((double)n));
        pire = e > pire ? e : pire;
    }
    VERIFIER(pire < 3, "log2_q8 : %.2f 256es au pire", pire);
    VERIFIER(log2_q8(0) == 0, "log2_q8(0)");
    pire = 0;
    for (int e = -12 * 256; e < 16 * 256; e++)
    {
        double juste = 65536 * pow(2, e / 256.0), f = fabs(exp2_q16(e) - juste) / juste;
        if (juste > 1000)
            pire = f > pire ? f : pire;
    }
    VERIFIER(pire < 0.004, "exp2_q16 : %.4f au pire", pire);
    VERIFIER(exp2_q16(16 * 256) == 0xFFFFFFFFu && exp2_q16(-30 * 256) == 0, "exp2_q16 : ses bords");
    for (uint64_t v = 0; v < 1000000; v += 997)
        VERIFIER(racine(v) == (uint32_t)floor(sqrt((double)v)), "racine(%u)", (unsigned)v);
    VERIFIER(racine(0xFFFFFFFFFFFFFFFFull) == 0xFFFFFFFFu, "la plus grande racine");
    for (int n = 12; n < 120; n++)
    {
        double f = 440 * pow(2, (n - 69) / 12.0);
        VERIFIER(abs(note_hertz(n) - (int)lround(f)) <= 1, "note %d : %d Hz", n, note_hertz(n));
        VERIFIER(fabs(note_periode(n) / 65536.0 - FREQ_ECH / f) < 0.01, "note %d : sa période", n);
    }
    for (int x = 0; x <= VUE_COLONNES; x++)
    {
        double f = 20 * pow(1000, x / 240.0);
        f = f > 0.499 * FREQ_ECH ? 0.499 * FREQ_ECH : f;
        // La courbe de TONE sans division, contre celle des effets.
        if (x == 0)
        {
            uint32_t h = 5;
            int pire_d = 0;
            for (int k = 0; k < 400; k++)
            {
                effets_reglages_t r = { 0 };
                r.tone.grave = (int8_t)(hasard_suivant(&h) % 25) - 12;
                r.tone.milieu = (int8_t)(hasard_suivant(&h) % 25) - 12;
                r.tone.aigu = (int8_t)(hasard_suivant(&h) % 25) - 12;
                r.tone.milieu_hz = (uint16_t)loi_milieu_hz((int)(hasard_suivant(&h) % 101));
                int16_t d10[VUE_COLONNES / 2 + 1];
                tone_courbe(d10, VUE_COLONNES / 2 + 1, 2, r.tone.grave, r.tone.milieu, r.tone.aigu, r.tone.milieu_hz);
                for (int i = 0; i <= 115; i++)      // au-delà de 16 kHz, l'axe s'arrête
                {
                    int e = abs(d10[i] - effets_tone_reponse(&r, (int)lround(20 * pow(1000, i * 2 / 240.0))));
                    pire_d = e > pire_d ? e : pire_d;
                }
            }
            VERIFIER(pire_d <= 4, "tone_courbe : %d dixièmes de dB au pire", pire_d);
        }
        VERIFIER(abs(SPECTRE_TAN[x] - (int)lround(256 * log2(tan(M_PI * f / FREQ_ECH)))) <= 1, "SPECTRE_TAN[%d]", x);
    }
}

static void essai_fourier(void)
{
    banc_titre("la transformée : contre une transformée en flottants, une raie par sinus");
    static int16_t x[FOURIER_POINTS];
    static int32_t t[FOURIER_POINTS];
    static uint16_t l[FOURIER_POINTS / 2 + 1];
    uint32_t h = 1;
    for (int essai = 0; essai < 6; essai++)
    {
        double k0 = 20.3 + 77.7 * essai, ampl = 16384;
        for (int i = 0; i < FOURIER_POINTS; i++)
            x[(300 + i) & (FOURIER_POINTS - 1)] = essai == 5 ? (int16_t)((int32_t)(hasard_suivant(&h) >> 16) - 32768)
                              : (int16_t)lround(ampl * sin(2 * M_PI * k0 * i / FOURIER_POINTS));
        fourier_preparer();
        fourier_charger(t, x, 300, FOURIER_POINTS - 1);     // d'où qu'on parte dans l'anneau
        fourier(t);
        fourier_niveaux(t, l, 0, FOURIER_POINTS / 2);
        double pire = 0, ailleurs = -999;
        for (int k = 1; k < FOURIER_POINTS / 2; k++)
        {
            double re = 0, im = 0;
            for (int i = 0; i < FOURIER_POINTS; i++)
            {
                double a = 2 * M_PI * i / FOURIER_POINTS;
                double w = 0.35875 - 0.48829 * cos(a) + 0.14128 * cos(2 * a) - 0.01168 * cos(3 * a);
                double v = x[(300 + i) & (FOURIER_POINTS - 1)] * w;
                re += v * cos(a * k);
                im += v * sin(a * k);
            }
            double juste = 10 * log10(re * re + im * im + 1e-9), lu = l[k] * 10 * log10(2) / 256 - 20 * log10(8192 / 512.0);
            if (juste > 60)     // 80 dB sous un sinus plein
                pire = fabs(lu - juste) > pire ? fabs(lu - juste) : pire;
            if (essai < 5 && fabs(k - k0) > 5)
                ailleurs = lu > ailleurs ? lu : ailleurs;
        }
        VERIFIER(pire < 1.0, "essai %d : %.2f dB d'écart au pire", essai, pire);
        if (essai < 5)
            VERIFIER(ailleurs < 20 * log10(ampl * FOURIER_POINTS * 0.35875 / 2) - 70, "sinus %.1f : %.1f dB ailleurs", k0, ailleurs);
    }
}

// spectre

static int colonne_de(double f) { return (int)lround(240 * log(f / 20) / log(1000)); }

// Les raies sur la dernière ligne, sous la courbe.
static int raies(int *x, int max)
{
    int n = 0;
    for (int i = 0; i < VUE_COLONNES; i++)
        if (px(i, 87) == K_TEXTE || px(i, 87) == K_SECOND)
        {
            if (n < max)
                x[n] = i;
            n++;
        }
    return n;
}

static int hauteur_raie(int x)
{
    // La courbe peut la couper : le plus haut pixel de sa couleur.
    uint16_t c = px(x, 87);
    return VUE_DESSIN_H - premier(x, c);
}

static void essai_spectre(void)
{
    banc_titre("spectre : un sinus fait une raie, à sa place et à sa hauteur ; trois en font trois ; le silence, aucune");
    static const double FREQS[] = { 55, 82.4, 110, 220, 440, 1000, 1900, 2100, 3520, 5000, 9000, 14000 };
    ouvrir("synth_filter", "spectre");
    images(12, silence);
    int x[64];
    VERIFIER(raies(x, 64) == 0, "du silence : %d raies", raies(x, 64));
    for (unsigned i = 0; i < sizeof(FREQS) / sizeof(FREQS[0]); i++)
        for (int a = 0; a < 3; a++)
        {
            F1 = FREQS[i];
            A1 = 0.4 / pow(10, a);
            images(28, un_sinus);
            int n = raies(x, 64);
            VERIFIER(n == 1 && abs(x[0] - colonne_de(F1)) <= 1, "%.0f Hz à %.3f : %d raies, la première en %d (%d attendue)",
                     F1, A1, n, n ? x[0] : -1, colonne_de(F1));
            int h = (int)lround(84 + 1.25 * 20 * log10(A1 / 0.5));
            VERIFIER(n && abs(hauteur_raie(x[0]) - h) <= 2, "%.0f Hz à %.3f : %d lignes au lieu de %d", F1, A1,
                     n ? hauteur_raie(x[0]) : -1, h);
        }
    // Un accord de La mineur : trois raies à 42 et 68 Hz l'une de l'autre.
    F1 = 220;
    F2 = 261.63;
    F3 = 329.63;
    images(28, trois_sinus);
    int n = raies(x, 64);
    VERIFIER(n == 3 && abs(x[0] - colonne_de(F1)) <= 1 && abs(x[1] - colonne_de(F2)) <= 1 && abs(x[2] - colonne_de(F3)) <= 1,
             "La, Do, Mi : %d raies", n);
    // Les partiels de la note la plus grave sont les plus clairs.
    phrase_essai(true);
    F1 = 369.99;    // l'octave du Fa dièse tenu (54), la note la plus grave de l'accord d'essai
    images(28, trois_sinus);
    int xo = colonne_de(369.99), xd = colonne_de(261.63);
    bool clair = false, gris = false;
    for (int d = -1; d <= 1; d++)
    {
        clair |= px(xo + d, 87) == K_TEXTE;
        gris |= px(xd + d, 87) == K_SECOND;
    }
    VERIFIER(clair && gris, "le Fa dièse 370 d'un Fa dièse tenu est clair (%d), le Do gris (%d)", clair, gris);
    phrase_essai(false);

    banc_titre("spectre : la courbe est celle du filtre et de TONE");
    static const int16_t CAS[][8] =
    {
        // type, coupure, réso, TONE, LOW, MID, HIGH, MID AT
        { 0, 60, 20, 0, 0, 0, 0, 0 }, { 0, 90, 110, 0, 0, 0, 0, 0 }, { 1, 70, 60, 0, 0, 0, 0, 0 }, { 2, 80, 40, 0, 0, 0, 0, 0 },
        { 0, 127, 0, 0, 0, 0, 0, 0 }, { 0, 0, 127, 0, 0, 0, 0, 0 }, { 2, 127, 127, 0, 0, 0, 0, 0 }, { 0, 127, 0, 1, 6, -6, 9, 47 },
        { 0, 60, 20, 1, 2, -3, 4, 47 },
    };
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        const int16_t *c = CAS[i];
        son_regler(P_FILTRE, c[0]);
        son_regler(P_COUPURE, c[1]);
        son_regler(P_RESO, c[2]);
        son_regler(R_TONE_ON, c[3]);
        son_regler(R_TONE_LOW, c[4]);
        son_regler(R_TONE_MID, c[5]);
        son_regler(R_TONE_HIGH, c[6]);
        son_regler(R_TONE_MID_AT, c[7]);
        images(24, silence);
        effets_reglages_t r;
        memset(&r, 0, sizeof(r));
        r.tone.marche = 1;
        r.tone.grave = (int8_t)c[4];
        r.tone.milieu = (int8_t)c[5];
        r.tone.aigu = (int8_t)c[6];
        r.tone.milieu_hz = (uint16_t)loi_milieu_hz(c[7]);
        double fc = 440 * pow(2, (20 + c[1] * 112 / 127.0 - 69) / 12), k = 2 - c[2] * (2 - 0.08) / 127;
        fc = fc > 0.45 * FREQ_ECH ? 0.45 * FREQ_ECH : fc;
        double pire = 0;
        for (int q = 0; q < VUE_COLONNES; q++)
        {
            double f = 20 * pow(1000, q / 240.0), t = tan(M_PI * fmin(f, 0.499 * FREQ_ECH) / FREQ_ECH) / tan(M_PI * fc / FREQ_ECH);
            double p = pow(t, 2 * c[0]) / ((1 - t * t) * (1 - t * t) + k * k * t * t);
            double db = 10 * log10(p) + (c[3] ? effets_tone_reponse(&r, (int)f) / 10.0 : 0);
            double y = fmin(86, fmax(2, 30 - 1.25 * db)), e = 999;
            for (int l = 0; l < VUE_DESSIN_H; l++)
                if (px(q, l) == K_BLANC)
                    e = fmin(e, fabs(l - y));
            pire = e > pire ? e : pire;
        }
        VERIFIER(pire <= 2, "la courbe du cas %u : %.1f lignes d'écart au pire", i, pire);
    }

    banc_titre("spectre : la courbe dit ce que le filtre du synthé fait au son");
    for (int cas = 0; cas < 3; cas++)
    {
        static const int16_t C[3][3] = { { 0, 64, 90 }, { 1, 64, 60 }, { 2, 64, 90 } };
        double pire = 0;
        for (int note = 36; note <= 96; note += 5)
        {
            double e[2] = { 0, 0 };
            for (int ouvert = 0; ouvert < 2; ouvert++)
            {
                labo_init();
                son_t s;
                son_init(&s);
                son_ecrire(&s, P_FORME1, FORME_SINUS);
                son_ecrire(&s, P_MIX, 0);
                son_ecrire(&s, P_FILTRE, ouvert ? 0 : C[cas][0]);
                son_ecrire(&s, P_COUPURE, ouvert ? 127 : C[cas][1]);
                son_ecrire(&s, P_RESO, ouvert ? 0 : C[cas][2]);
                son_ecrire(&s, P_ENV_FILTRE, 64);
                son_ecrire(&s, P_SUIVI, 0);
                son_ecrire(&s, P_VELOCITE, 0);
                son_ecrire(&s, P_VOLUME, 60);
                son_ecrire(&s, P_AA, 0);
                son_ecrire(&s, P_AS, 127);
                son_charger(&s, "essai");
                labo_note_on(note, 100);
                static int16_t b[2 * BLOC];
                for (int i = 0; i < 1500; i++)
                {
                    labo_bloc(b);
                    for (int k = 0; i >= 500 && k < BLOC; k++)
                        e[ouvert] += (double)b[2 * k] * b[2 * k];
                }
            }
            double fc = 440 * pow(2, (20 + C[cas][1] * 112 / 127.0 - 69) / 12), k = 2 - C[cas][2] * (2 - 0.08) / 127;
            double t = tan(M_PI * note_hertz(note) / FREQ_ECH) / tan(M_PI * fc / FREQ_ECH);
            double attendu = 10 * log10(pow(t, 2 * C[cas][0]) / ((1 - t * t) * (1 - t * t) + k * k * t * t));
            double lu = 10 * log10(e[0] / e[1]);
            if (attendu > -40)
                pire = fmax(pire, fabs(lu - attendu));
        }
        VERIFIER(pire < 1.5, "filtre %d : le synthé et la courbe diffèrent de %.1f dB", cas, pire);
    }
}

// onde

static double onde_note;
static int onde_genre;
static void onde_jouee(double t, double *g, double *d)
{
    double f = 440 * pow(2, (onde_note - 69) / 12) / FREQ_ECH, p = fmod(t * f, 1), v;
    switch (onde_genre)
    {
        case 0: v = sin(2 * M_PI * p); break;
        case 1: v = 2 * p - 1; break;
        case 2: v = 0.5 * sin(2 * M_PI * p) + 0.5 * (fmod(t * f / 2, 1) < 0.5 ? 1 : -1); break;     // un sub
        default: v = sin(4 * M_PI * p) + 0.3 * sin(6 * M_PI * p); break;    // presque pas de fondamentale
    }
    *g = *d = 0.3 * v;
}

static void lire_onde(uint8_t y[VUE_COLONNES])
{
    for (int x = 0; x < VUE_COLONNES; x++)
    {
        int h = premier(x, K_BLANC);
        y[x] = (uint8_t)(h < 0 ? 0 : h + compter(x, K_BLANC) / 2);
    }
}

static void essai_onde(void)
{
    banc_titre("onde : deux périodes de la note la plus grave, qui ne bougent pas");
    for (int note = 24; note <= 100; note += 4)
        for (onde_genre = 0; onde_genre < 3; onde_genre++)
        {
            ouvrir("synth_osc", "onde");
            onde_note = note;
            labo_note_on(note + 7, 100);
            labo_note_on(note, 100);
            images(24, onde_jouee);
            uint8_t a[VUE_COLONNES], b[VUE_COLONNES];
            lire_onde(a);
            double pire = 0;
            for (int i = 0; i < 5; i++)
            {
                images(4, onde_jouee);
                lire_onde(b);
                double bouge = 0;
                for (int x = 0; x < VUE_COLONNES; x++)
                    bouge += abs(a[x] - b[x]);
                pire = fmax(pire, bouge / VUE_COLONNES);
            }
            VERIFIER(pire < 4, "note %d, onde %d : elle bouge de %.1f lignes en moyenne", note, onde_genre, pire);
            if (onde_genre == 0)
            {
                // Un sinus : il monte par le milieu à gauche, au centre et à droite.
                double e = 0;
                for (int x = 0; x < VUE_COLONNES; x++)
                    e = fmax(e, fabs(a[x] - (44 - 37 * sin(4 * M_PI * x / 240))));
                VERIFIER(e <= 4, "note %d : %.1f lignes d'écart au sinus", note, e);
            }
        }
    // Du plus grave au plus aigu, et sans fondamentale : rien ne casse.
    onde_genre = 3;
    for (int note = 0; note < 128; note += 9)
    {
        ouvrir("synth_osc", "onde");
        onde_note = note;
        labo_note_on(note, 100);
        images(24, onde_jouee);
        VERIFIER(premier(120, K_BLANC) >= 0, "note %d : pas d'onde", note);
    }

    banc_titre("onde : le son au repos ressemble à celui qu'on entend");
    static const char *const SONS[] = { "Pad chaud", "Sub", "Basse ronde", "Lead carré", "Orgue", "Basse sync", "Pad octave", "Basse FM" };
    // Tel quel, puis le filtre fermé sur sa fondamentale, résonant : passe-bas, passe-haut.
    for (unsigned i = 0; i < 3 * sizeof(SONS) / sizeof(SONS[0]); i++)
    {
        ouvrir("synth_osc", "onde");
        son_t s;
        son_usine(&s, prereglage_nomme(SONS[i / 3]));
        if (i % 3)
        {
            son_ecrire(&s, P_FILTRE, i % 3 == 1 ? FILTRE_BAS : FILTRE_HAUT);
            son_ecrire(&s, P_COUPURE, 58);
            son_ecrire(&s, P_RESO, 70);
            son_ecrire(&s, P_ENV_FILTRE, 64);
        }
        // Sans ce que le repos ne montre pas : l'écart des phases de deux
        // oscillateurs, le désaccord, le LFO, la vélocité.
        if (son_lire(&s, P_MODE) == MODE_MIX)
            son_ecrire(&s, P_MIX, i / 3 & 1 ? 0 : 127);
        son_ecrire(&s, P_DESACCORD, 50);
        son_ecrire(&s, P_UNISSON, 0);
        son_ecrire(&s, P_LFO_HAUTEUR, 0);
        son_ecrire(&s, P_LFO_FILTRE, 0);
        son_ecrire(&s, P_LFO_LARGEUR, 0);
        son_ecrire(&s, P_VELOCITE, 0);
        son_charger(&s, "essai");
        images(8, NULL);
        VERIFIER(premier(60, K_SECOND) >= 0 && premier(60, K_BLANC) < 0, "%s au repos : en gris", SONS[i / 3]);
        double repos[VUE_COLONNES], joue[VUE_COLONNES];
        for (int x = 0; x < VUE_COLONNES; x++)
            repos[x] = 44 - (premier(x, K_SECOND) + (compter(x, K_SECOND) - 1) / 2.0);
        labo_note_on(57, 100);
        images(240, NULL);
        // (une octave du dessous à peine là : l'une peut s'y caler et pas l'autre,
        // à une période près)
        double ab = 0, aa = 0, bb = 0, autre = 0;
        for (int x = 0; x < VUE_COLONNES; x++)
        {
            joue[x] = 44 - (premier(x, K_BLANC) + (compter(x, K_BLANC) - 1) / 2.0);
            ab += repos[x] * joue[x];
            autre += repos[(x + VUE_COLONNES / 2) % VUE_COLONNES] * joue[x];
            aa += repos[x] * repos[x];
            bb += joue[x] * joue[x];
        }
        double r = fmax(ab, autre) / sqrt(aa * bb + 1e-9);
        VERIFIER(r > 0.93, "%s (filtre %d) : au repos et joué se ressemblent à %.2f", SONS[i / 3], i % 3, r);
    }
}

// champ

static void a_gauche(double t, double *g, double *d) { *g = 0.3 * sin_de(300, t); *d = 0; }
static void a_droite(double t, double *g, double *d) { *d = 0.3 * sin_de(300, t); *g = 0; }
static void opposes(double t, double *g, double *d) { *g = 0.3 * sin_de(300, t); *d = -*g; }
static void penche(double t, double *g, double *d) { *g = 0.3 * sin_de(300, t); *d = *g / 2; }
static double bruit(void) { return rand() / (RAND_MAX / 2.0) - 1; }
static void deux_bruits(double t, double *g, double *d) { (void)t; *g = 0.3 * bruit(); *d = 0.3 * bruit(); }
static void demi_large(double t, double *g, double *d)
{
    (void)t;
    double m = 0.3 * bruit(), c = 0.15 * bruit();
    *g = m + c;
    *d = m - c;
}

static void essai_champ(void)
{
    static const struct
    {
        const char *nom;
        signal_t s;
        double pente;           // colonnes par ligne ; 99 : à plat ; −99 : un nuage
        int bas, haut;          // WIDTH, en %
    } CAS[] =
    {
        { "mono", un_sinus, 0, 0, 1 }, { "à gauche", a_gauche, 1, 0, 1 }, { "à droite", a_droite, -1, 0, 1 },
        { "à gauche, à moitié", penche, 1 / 3.0, 0, 1 }, { "opposées", opposes, 99, 100, 100 },
        { "deux bruits", deux_bruits, -99, 88, 100 }, { "un bruit à demi large", demi_large, -99, 42, 58 },
    };
    banc_titre("champ : un son mono est un trait droit, un côté seul sa diagonale, deux sons un nuage");
    F1 = 300;
    A1 = 0.3;
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        ouvrir("synth_mix", "champ");
        images(40, CAS[i].s);
        int n = 0, hors = 0, gauche = 0, hauts = 0;
        for (int y = 0; y < VUE_DESSIN_H; y++)
            for (int x = 0; x < VUE_COLONNES; x++)
                if (px(x, y) == K_BLANC)
                {
                    n++;
                    gauche += x < 90;
                    hauts += y < 10;
                    double dx = x - 120, dy = 44 - y;
                    hors += CAS[i].pente == 99 ? fabs(dy) > 1 : (CAS[i].pente > -99 && fabs(dx - CAS[i].pente * dy) > 1);
                }
        VERIFIER(n > 20 && hors == 0, "%s : %d points, %d hors du trait", CAS[i].nom, n, hors);
        VERIFIER(champ_largeur() >= CAS[i].bas && champ_largeur() <= CAS[i].haut, "%s : WIDTH %d %%", CAS[i].nom, champ_largeur());
        if (CAS[i].pente == 0)
            VERIFIER(hauts > 0, "%s : le trait ne monte pas jusqu'en haut", CAS[i].nom);
        if (i == 5)
            VERIFIER(gauche > 5, "deux bruits : un nuage large");
    }
    images(20, silence);
    int n = 0;
    for (int x = 0; x < VUE_COLONNES; x++)
        n += compter(x, K_BLANC);
    VERIFIER(n == 0 && champ_largeur() < 0, "le silence : %d points, WIDTH %d", n, champ_largeur());
}

// niveau

static double debut_note, fin_note;
static void une_note(double t, double *g, double *d)
{
    double v = t >= debut_note && t < fin_note ? A1 * sin_de(200, t) : 0;
    *g = v;
    *d = v / 2;
}

static void essai_niveau(void)
{
    banc_titre("niveau : une note de crête connue, à sa hauteur et à sa durée");
    ouvrir("synth_env", "niveau");
    images(1, silence);
    VERIFIER(premier(0, K_BLANC) >= 0 && px(124, 0) == K_SECOND, "au repos : l'enveloppe, la note lâchée à 1,6 s");
    A1 = 0.25;
    debut_note = 10000;
    fin_note = debut_note + 32728;
    images(150, une_note);
    int faux = 0;
    for (int x = 2; x < 76; x++)
        faux += abs(premier(x, K_BLANC) - (86 - 32)) > 1;
    VERIFIER(faux == 0, "une seconde à 0,25 : %d colonnes pas à 32 lignes (%d)", faux, 86 - premier(40, K_BLANC));
    VERIFIER((premier(95, K_BLANC) < 0 || premier(95, K_BLANC) >= 85) && premier(120, K_BLANC) < 0, "puis plus rien (%d)", premier(82, K_BLANC));
    // Une autre note repart de la gauche ; la crête compte, pas le côté.
    A1 = 1.0;
    debut_note = temps + 3000;
    fin_note = debut_note + 200000;
    images(60, une_note);
    VERIFIER(abs(premier(30, K_BLANC) - 6) <= 1, "au plein : %d lignes", 86 - premier(30, K_BLANC));
    VERIFIER(premier(75, K_BLANC) < 0, "la plume n'est pas encore à 75");
    images(140, une_note);
    int vides = 0;
    for (int x = 0; x < VUE_COLONNES; x++)
        vides += premier(x, K_BLANC) < 0;
    VERIFIER(vides > 0 && vides <= 8, "au-delà de trois secondes : la plume revient, %d colonnes gommées", vides);

    banc_titre("niveau : l'enveloppe au repos est celle du synthé, la note lâchée marquée où elle l'est");
    ouvrir("synth_env", "niveau");
    images(8, NULL);
    int repos[VUE_COLONNES], sommet = 0;
    for (int x = 0; x < VUE_COLONNES; x++)
        repos[x] = premier(x, K_BLANC) < 0 ? 0 : 86 - premier(x, K_BLANC);
    for (int x = 1; x < 60; x++)
        sommet = repos[x] > repos[sommet] ? x : sommet;
    VERIFIER(abs(sommet - 331 * 78 / 1000) <= 1 && repos[sommet] >= 79, "l'attaque de 331 ms finit en %d, à %d", sommet, repos[sommet]);
    VERIFIER(abs(repos[110] - 80 * 100 / 127) <= 1, "le maintien : %d", repos[110]);
    labo_note_on(57, 100);
    images(96, NULL);           // 1,6 s
    labo_note_off(57);
    images(80, NULL);
    double ab = 0, aa = 0, bb = 0;
    int marque = -1;
    for (int x = 0; x < VUE_COLONNES; x++)
    {
        int h = premier(x, K_BLANC) < 0 ? 0 : 86 - premier(x, K_BLANC);
        ab += h * repos[x];
        aa += h * h;
        bb += repos[x] * repos[x];
        if (px(x, 0) == K_SECOND)
            marque = x;
    }
    VERIFIER(ab / sqrt(aa * bb + 1e-9) > 0.97, "l'enveloppe jouée ressemble à celle du repos à %.3f", ab / sqrt(aa * bb + 1e-9));
    VERIFIER(abs(marque - 125) <= 2, "lâchée en %d", marque);
    // Un réglage tourné en silence : l'enveloppe revient.
    images(120, NULL);
    son_regler(P_AA, 0);
    images(8, NULL);
    VERIFIER(86 - premier(1, K_BLANC) >= 75, "une attaque de 1 ms : %d lignes en 1", 86 - premier(1, K_BLANC));

    // SPACE : sa queue après la note lâchée, plus longue avec DECAY, et rien avant.
    ouvrir("push_space", "niveau");
    images(8, NULL);
    int h[3][VUE_COLONNES];
    for (int k = 0; k < 3; k++)
    {
        if (k)
        {
            son_regler(R_SPACE_ON, 1);
            son_regler(R_SPACE_DECAY, k == 1 ? 30 : 64);
            images(8, NULL);
        }
        for (int x = 0; x < VUE_COLONNES; x++)
            h[k][x] = premier(x, K_BLANC) < 0 ? 0 : 86 - premier(x, K_BLANC);
    }
    VERIFIER(!memcmp(h[0], h[1], 124 * sizeof(int)) && !memcmp(h[0], h[2], 124 * sizeof(int)), "SPACE change la note tenue");
    VERIFIER(h[0][200] == 0 && h[2][200] >= 2 && h[1][170] >= h[0][170] && h[2][170] >= 4 && h[2][200] > h[1][200], "la queue à 200 : %d, %d, %d",
             h[0][200], h[1][200], h[2][200]);
}

// mouvement

static int point_x(void)        // la colonne du point : la seule où la courbe a 5 pixels et plus de blanc de large
{
    // Un rond de 5 : ses neuf pixels du milieu, et ses quatre bouts (au bord
    // du dessin, ce qui en reste).
#define BLANC(x, y) ((x) < 0 || (x) >= VUE_COLONNES || px(x, y) == K_BLANC)
    for (int x = 0; x < VUE_COLONNES; x++)
        for (int y = 2; y < VUE_DESSIN_H - 2; y++)
        {
            bool plein = BLANC(x - 2, y) && BLANC(x + 2, y) && BLANC(x, y - 2) && BLANC(x, y + 2);
            for (int k = 0; k < 9 && plein; k++)
                plein = BLANC(x + k % 3 - 1, y + k / 3 - 1);
            if (plein)
                return x;
        }
    return -1;
}

static void essai_mouvement(void)
{
    banc_titre("mouvement : le point est sur le LFO qu'on entend, forme par forme");
    for (int forme = 0; forme < 5; forme++)
    {
        ouvrir("synth_lfo", "mouvement");
        son_regler(P_LFO_FORME, forme);
        son_regler(P_LFO_FILTRE, 127);
        son_regler(P_LFO_VITESSE, 40);
        son_regler(P_LFO_HAUTEUR, 20);
        images(8, NULL);
        double pire = 0;
        int vus = 0, avant = -1, retours = 0;
        for (int i = 0; i < 300; i++)
        {
            images(1, NULL);
            int x = point_x();
            if (x < 0)
                continue;
            retours += x < avant - 100;
            // Le point se pose toutes les quatre images : à la pose, il est au LFO.
            if (x != avant && avant >= 0)
            {
                double y = 44 - S.pistes[0].lfo * 42.0 / 32768, e = 999;
                // (un saut du carré, du hasard ou de la scie : à une colonne près)
                for (int d = -1; d <= 1; d++)
                    for (int l = 0; l < VUE_DESSIN_H && x + d >= 0 && x + d < VUE_COLONNES; l++)
                        if (px(x + d, l) == K_BLANC)
                            e = fmin(e, fabs(l - y));
                pire = fmax(pire, e);
                vus++;
            }
            avant = x;
        }
        VERIFIER(vus > 40 && pire <= 2.5, "forme %d : le point à %.1f lignes du LFO au pire (%d vus)", forme, pire, vus);
        VERIFIER(retours == 1, "forme %d : cinq secondes, %d retours à gauche", forme, retours);
    }
    ouvrir("synth_lfo", "mouvement");
    son_regler(P_LFO_FILTRE, 0);
    images(8, NULL);
    VERIFIER(premier(100, K_MARQUE) >= 0, "un LFO qui ne mène rien : en gris");

    banc_titre("mouvement : MOTION, ses deux courbes et la place dans la boucle");
    ouvrir("push_motion", "mouvement");
    images(8, NULL);
    VERIFIER(premier(60, K_MARQUE) >= 0 && point_x() < 0, "éteint : en gris, sans point");
    son_regler(R_MOTION_ON, 1);
    son_regler(R_MOTION_1_DEPTH, 100);
    son_regler(R_MOTION_2_DEPTH, 25);
    images(8, NULL);
    double pire = 0, pire2 = 0;
    mouvement_t m = { .allure = (uint8_t)son_valeur(R_MOTION_1_SHAPE), .tours = (uint8_t)son_valeur(R_MOTION_1_TURNS) };
    mouvement_t m2 = { .allure = (uint8_t)son_valeur(R_MOTION_2_SHAPE), .tours = (uint8_t)son_valeur(R_MOTION_2_TURNS) };
    int px_ = point_x();
    for (int x = 0; x < VUE_COLONNES; x++)
    {
        double y = 44 - mouvement_valeur(&m, x * 4091 / 240, 4091) * 42.0 / 32768, e = 999;
        for (int l = 0; l < VUE_DESSIN_H; l++)
            if (px(x, l) == K_BLANC)
                e = fmin(e, fabs(l - y));
        pire = fmax(pire, e);
        if (x % 6 < 3 && abs(x - px_) > 3)
        {
            y = 44 - mouvement_valeur(&m2, x * 4091 / 240, 4091) * 21.0 / 32768;
            e = 999;
            for (int l = 0; l < VUE_DESSIN_H; l++)
                if (px(x, l) == K_SECOND || px(x, l) == K_BLANC)
                    e = fmin(e, fabs(l - y));
            pire2 = fmax(pire2, e);
        }
    }
    VERIFIER(pire <= 1.5 && pire2 <= 2, "les courbes : %.1f et %.1f lignes d'écart", pire, pire2);
    for (int i = 0; i < 40; i++)
    {
        images(4, NULL);
        int place = mouvement_place() * 240 / 4091, x = point_x();
        VERIFIER(abs(x - place) <= 5 || abs(x - place) >= 234, "le point en %d, la boucle en %d", x, place);
    }
    son_regler(R_MOTION_1_DEPTH, 0);
    images(8, NULL);
    VERIFIER(premier(20, K_SECOND) >= 0, "le premier à zéro : reste le second");
}

// portrait

static void essai_portrait(void)
{
    static const struct
    {
        const char *son, *titre, *ondes, *filtre, *jeu;
    } CAS[] =
    {
        { "Pad chaud", "PADS · FACTORY", "Saw + Saw, +8 c", "Low 552 Hz", "Poly, 1 voice a note" },
        { "Pad octave", "PADS · FACTORY", "Saw + Sine, +12 st, +2 c", NULL, "Poly, 1 voice a note" },
        { "Basse sync", "BASS · FACTORY", "Saw + Saw, +7 st, sync", NULL, NULL },
        { "Pluck", "KEYS · FACTORY", NULL, NULL, NULL }, { "Lead carré", "LEADS · FACTORY", NULL, NULL, NULL },
        { "Cloche vache", "PERC · FACTORY", "Square + Square, +7 st, –20 c", NULL, NULL },
        { "Clave", "PERC · FACTORY", "Sine + Sine, +12 st, FM", NULL, NULL }, { "Verre", "BELLS · FACTORY", NULL, NULL, NULL },
        { "Oiseau", "FX · FACTORY", "Sine", NULL, NULL },
    };
    banc_titre("portrait : la famille et les trois lignes de chaque sorte de son");
    ouvrir("sound_library", "portrait");
    for (unsigned i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        son_t s;
        int p = prereglage_nomme(CAS[i].son);
        VERIFIER(!strcmp(PREREGLAGES[p].nom, CAS[i].son), "%s n'est plus un son d'usine", CAS[i].son);
        son_usine(&s, p);
        son_charger(&s, "essai");
        images(5, NULL);
        const char *attendus[4] = { CAS[i].titre, CAS[i].ondes, CAS[i].filtre, CAS[i].jeu };
        for (int k = 0; k < 4; k++)
            VERIFIER(!attendus[k] || !strcmp(portrait_texte(k), attendus[k]), "%s : « %s » au lieu de « %s »", CAS[i].son,
                     portrait_texte(k), attendus[k]);
        int blancs = 0;
        for (int x = 0; x < VUE_COLONNES; x++)
            blancs += compter(x, K_BLANC) > 0;
        VERIFIER(blancs == VUE_COLONNES, "%s : l'onde sur %d colonnes", CAS[i].son, blancs);
    }
    // Aucun son d'usine ne déborde de sa ligne ni ne tombe hors d'une famille.
    for (int p = 0; p < NB_PREREGLAGES; p++)
    {
        son_t s;
        son_usine(&s, p);
        son_charger(&s, "essai");
        images(2, NULL);
        VERIFIER(strstr(portrait_texte(0), "FACTORY") != NULL, "%s : « %s »", s.nom, portrait_texte(0));
        for (int k = 1; k <= 3; k++)
            VERIFIER(k_largeur(F_PETITE, portrait_texte(k)) <= 190, "%s : « %s » est trop long", s.nom, portrait_texte(k));
    }
    son_nommer("Aurora");
    images(2, NULL);
    VERIFIER(!strcmp(portrait_texte(0), "YOUR SOUND"), "renommé : « %s »", portrait_texte(0));
    // Une page parle à sa place, tant qu'elle est là.
    page_ouvrir("sound_card");
    portrait_dire("PADS · CARD", (const char *const[3]){ "FORM", "FROM", NULL },
                  (const char *const[3]){ "Patch, 40 settings", "Brume", "rien" });
    images(3, NULL);
    VERIFIER(!strcmp(portrait_texte(0), "PADS · CARD") && !strcmp(portrait_texte(1), "Patch, 40 settings")
             && !*portrait_texte(3), "dit par la page : « %s »", portrait_texte(0));
    page_ouvrir("sound_new");
    images(3, NULL);
    VERIFIER(!strcmp(portrait_texte(0), "YOUR SOUND"), "la page partie : « %s »", portrait_texte(0));
}

// zones

static double touche_maquette(int note)
{
    // touches_piano d'outils/maquettes_labo.py : le milieu de la touche.
    int blanches = 0;
    for (int n = 24; n < note; n++)
        blanches += !(0x54A >> (n % 12) & 1);
    double pas = 240 / 36.0;
    if (0x54A >> (note % 12) & 1)
        return (blanches - 1) * pas + pas * 0.68 + pas * 0.32;
    return blanches * pas + pas / 2;
}

static void essai_zones(void)
{
    banc_titre("zones : une boîte par zone, chacune reliée à sa touche, pour toute étendue");
    ouvrir("export_sample", "zones");
    images(4, NULL);
    // La planche : de C1 à B4 en quatre, G1 à G4.
    static const int G[4] = { 43, 55, 67, 79 };
    for (int i = 0; i < 4; i++)
    {
        VERIFIER(rendu_note_zone(son(), i) == G[i], "la zone %d : %d", i, rendu_note_zone(son(), i));
        int x = (int)touche_maquette(G[i]);
        VERIFIER(px(x, 50) == K_BLANC || px(x + 1, 50) == K_BLANC || px(x - 1, 50) == K_BLANC, "le trait de la zone %d vers %d", i, x);
        int a = (int)lround(46.67 * (i + 1));
        VERIFIER(px(a, 20) == K_BLANC || px(a - 1, 20) == K_BLANC || px(a + 1, 20) == K_BLANC, "le bord de la boîte %d", i);
    }
    for (int bas = 24; bas <= 84; bas += 7)
        for (int haut = bas; haut <= 84; haut += 5)
            for (int z = 0; z < 6; z++)
            {
                son_regler(R_EXPORT_LOW, 24);
                son_regler(R_EXPORT_HIGH, haut);
                son_regler(R_EXPORT_LOW, bas);
                son_regler(R_EXPORT_ZONES, z);
                images(1, NULL);
                // Rien ne déborde sur le clavier, et chaque zone a son trait.
                for (int i = 0; i < loi_zones(z); i++)
                {
                    int x = (int)touche_maquette(rendu_note_zone(son(), i));
                    VERIFIER(px(x, 50) == K_BLANC || px(x < 239 ? x + 1 : x, 50) == K_BLANC || px(x ? x - 1 : x, 50) == K_BLANC,
                             "de %d à %d, %d zones : pas de trait pour la zone %d", bas, haut, loi_zones(z), i);
                }
                for (int x = 0; x < VUE_COLONNES; x++)
                    VERIFIER(px(x, 60) != K_BLANC, "de %d à %d, %d zones : du blanc sur le clavier", bas, haut, loi_zones(z));
            }
}

// rendu

static int hauteur_trait(int i, uint16_t c) { return compter(2 * i, c); }

static void essai_rendu(void)
{
    banc_titre("rendu : l'avancée de la zone, la place de la tête, puis le sample lu trait par trait");
    ouvrir("export_sample", "rendu");
    son_regler(R_SPACE_ON, 1);
    images(5, NULL);
    VERIFIER(hauteur_trait(60, K_MARQUE) > 10, "avant : l'enveloppe attendue, en gris");
    // Une seconde de tête et quatre de boucle : un cinquième.
    VERIFIER(px(48, 0) == K_BLANC && px(48, 1) == K_BLANC && px(48, 2) != K_BLANC && px(239, 0) == K_BLANC, "la tête finit en 48");
    VERIFIER(rendu_commencer(son()), "le rendu commence");
    for (int i = 0; i < 20000 && rendu()->etat == RENDU_EN_COURS; i++)
    {
        rendu_avancer();
        images(1, NULL);
        const rendu_t *r = rendu();
        if (r->etat != RENDU_EN_COURS)
            break;
#ifndef RENDU_BARRES
        // Sans la vraie onde du rendu (rendu_barres, L22), la vue avance d'après
        // l'enveloppe attendue (l'écran se refait toutes les quatre images :
        // huit traits de retard). Avec elle, c'est l'essai « rendu » qui garde
        // que les barres se remplissent de gauche à droite.
        int faits = 0, attendus = (r->pour_mille * r->nb_zones - r->zone * 1000) * 120 / 1000;
        for (int k = 0; k < 120; k++)
            faits += compter(2 * k, K_TEXTE) > 0;
        if (attendus > 10)
            VERIFIER(attendus - faits >= -1 && attendus - faits <= 11, "à %d pour mille : %d traits au lieu de %d", r->pour_mille, faits, attendus);
#endif
    }
    VERIFIER(rendu()->etat == RENDU_FINI && rendu_sample(), "le rendu finit");
    images(40, NULL);
    // Chaque trait est la crête de sa part de la zone du milieu, la plus haute
    // à 36 lignes.
    const sample_t *smp = rendu_sample();
    const sample_zone_t *z = &smp->zones[(smp->nb_zones - 1) / 2];
    int cretes[120], haute = 1, faux = 0;
    uint32_t n = z->tete + z->boucle;
    for (uint32_t k = 0; k < 120; k++)
    {
        cretes[k] = 0;
        for (uint32_t i = (uint32_t)((uint64_t)n * k / 120) * smp->canaux; i < (uint32_t)((uint64_t)n * (k + 1) / 120) * smp->canaux; i++)
            cretes[k] = abs(z->ech[i]) > cretes[k] ? abs(z->ech[i]) : cretes[k];
        haute = cretes[k] > haute ? cretes[k] : haute;
    }
    for (int k = 5; k < 100; k++)       // (hors des noms HEAD et LOOP, du trait de la tête)
        if (2 * k < 44 || 2 * k > 84)
            faux += abs(hauteur_trait(k, K_TEXTE) - (2 * (1 + cretes[k] * 35 / haute) + 1)) > 4;
    VERIFIER(faux == 0, "le sample fini : %d traits pas à leur hauteur", faux);
    rendu_oublier();
    son_regler(R_SPACE_ON, 0);
    images(5, NULL);
    VERIFIER(hauteur_trait(60, K_MARQUE) > 10 && px(239, 0) != K_BLANC, "un patch : ni tête ni boucle");
}

// prise

static int16_t pcm[PRISE_TRAMES_MAX];

static void essai_prise(void)
{
    banc_titre("prise : le micro qui écoute, qui enregistre ; la prise coupée ; celle qui écrête");
    faux_graine(3);
    for (int fort = 0; fort < 2; fort++)
    {
        ouvrir("record", "prise");
        faux_micro_son(fort ? FAUX_FORT : FAUX_VOIX);
        labo_muet(true);
        VERIFIER(micro_ouvrir(), "le micro s'ouvre");
        images(140, NULL);      // la page record avance le micro dans sa tâche
        banc_capture(fort ? "Record-Ready-fort-vue" : "Record-Ready-vue");
        int hautes = 0;
        for (int i = 0; i < 120; i++)
            hautes += compter(2 * i, K_TEXTE) > 20;
        VERIFIER(hautes == 0, "le micro écoute du souffle : %d traits hauts", hautes);
        micro_prendre(pcm, 4 * PRISE_FREQ, DEPART_TENU);
        images(84, NULL);
        // 1,4 s sur 4 : la tête à 84, rien après elle.
        int tete = -1, apres = 0;
        for (int x = 0; x < VUE_COLONNES; x++)
            if (compter(x, K_BLANC) == VUE_DESSIN_H)
                tete = x;
        for (int x = tete + 1; x < VUE_COLONNES; x++)
            apres += compter(x, K_TEXTE);
        VERIFIER(abs(tete - 82) <= 4 && apres == 0, "l'enregistrement : la tête en %d, %d pixels après", tete, apres);
        VERIFIER(compter(2 * 25, K_TEXTE) > 20, "la voix à 0,8 s : %d lignes", compter(50, K_TEXTE));
        banc_capture(fort ? "Record-Recording-fort-vue" : "Record-Recording-vue");
        images(76, NULL);
        micro_arreter();
        micro_fermer();
        labo_muet(false);
        uint32_t nb = micro_capture()->nb;
        images(5, NULL);
        VERIFIER(compter(50, K_TEXTE) > 20, "arrêtée, pas encore traitée : elle reste à l'écran");
        static prise_t p;
        prise_traiter(&p, pcm, nb, DEPART_TENU);
        vue_prise_montrer(pcm, nb, &p);
        images(24, NULL);
        // Coupé en gris, gardé en clair ; un trait de part et d'autre du bord.
        int faux = 0, marques = 0, bonnes = 0;
        for (int i = 0; i < 120; i++)
        {
            uint32_t a = nb * (uint32_t)i / 120, b = nb * (uint32_t)(i + 1) / 120;
            bool dedans = a >= p.debut && b <= p.fin, dehors = b <= p.debut || a >= p.fin;
            faux += dedans && compter(2 * i, K_TEXTE) == 0;
            faux += dehors && compter(2 * i, K_TEXTE) > 0;
            bool marque = px(2 * i, 0) == K_BLANC && px(2 * i + 1, 87) == K_BLANC;
            marques += marque;
            bonnes += marque == (prise_ecretees(&p, a, b) > 0);
        }
        VERIFIER(faux == 0, "la prise : %d traits de la mauvaise teinte", faux);
        VERIFIER(bonnes == 120 && (marques > 0) == (fort == 1), "l'écrêtage : %d marques, %d justes", marques, bonnes);
        banc_capture(fort ? "Record-Too-Loud-vue" : "Record-Take-vue");
        if (fort)
            continue;

        banc_titre("prise : la source du son : START, END, la boucle, la tête de lecture");
        banc_prise((int)(nb * 100 / PRISE_FREQ));
        // (pas la page REC : elle donne elle-même sa prise à la vue)
        page_ouvrir("synth_mix");
        haut_vue("prise");
        vue_prise_montrer(pcm, nb, &p);
        int cs = (int)(nb * 100 / PRISE_FREQ);
        son_regler(R_REC_START, cs * 13 / 100);
        son_regler(R_REC_END, cs * 86 / 100);
        son_regler(R_REC_LOOP, REC_LOOP_ON);
        son_regler(R_REC_LOOP_AT, cs * 47 / 100);
        vue_prise_tete((int32_t)(nb * 62 / 100));
        images(24, NULL);
        VERIFIER(abs(premier(113, K_BLANC)) <= 2 || abs(premier(112, K_BLANC)) <= 2 || abs(premier(111, K_BLANC)) <= 2, "LOOP AT vers 112");
        VERIFIER(premier(206, K_BLANC) == 0 || premier(205, K_BLANC) == 0 || premier(204, K_BLANC) == 0, "END vers 206");
        VERIFIER(compter(148, K_BLANC) == VUE_DESSIN_H || compter(149, K_BLANC) == VUE_DESSIN_H, "la tête de lecture vers 148");
        VERIFIER(compter(10, K_TEXTE) == 0 && compter(100, K_TEXTE) > 0 && compter(230, K_TEXTE) == 0, "gris, clair, gris");
        banc_capture("Synth-Rec-vue");
        // À l'envers, la boucle va de START à LOOP AT.
        son_regler(R_REC_REVERSE, 1);
        images(8, NULL);
        bool start = false, end = false;
        for (int x = 30; x <= 32; x++)
            start |= px(x, 0) == K_BLANC;
        for (int x = 204; x <= 206; x++)
            end |= px(x, 0) == K_BLANC;
        VERIFIER(start && !end, "à l'envers : le bout de la boucle à START (%d), plus à END (%d)", start, end);
        page_ouvrir("sound_library");
        images(8, NULL);
        VERIFIER(!strcmp(portrait_texte(0), "A TAKE · DS MICROPHONE") && compter(60, K_TEXTE) > 0, "son portrait : ses traits");
        vue_prise_montrer(NULL, 0, NULL);
        page_ouvrir("synth_mix");
        haut_vue("prise");
        images(8, NULL);
        VERIFIER(compter(100, K_TEXTE) == 0, "plus de prise : rien");
    }
    // Une prise plus courte que ses traits, et une vide.
    for (uint32_t nb = 0; nb < 300; nb += 37)
    {
        ouvrir("record", "prise");
        micro_fermer();         // la page record l'ouvre : ouvert, la vue montrerait l'écoute
        vue_prise_montrer(pcm, nb, NULL);
        images(24, NULL);
    }
    vue_prise_montrer(NULL, 0, NULL);
}

// Tout, avec de vrais sons : les invariants, et les captures des planches

static void essai_ensemble(void)
{
    static const char *const VUES[] = { "onde", "spectre", "niveau", "mouvement", "champ", "portrait", "zones", "rendu", "prise" };
    banc_titre("chaque vue devant chaque sorte de son, un réglage au hasard à chaque image");
    uint32_t h = 7;
    for (unsigned v = 0; v < sizeof(VUES) / sizeof(VUES[0]); v++)
    {
        ouvrir("synth_osc", VUES[v]);
        for (int i = 0; i < 1000; i++)
        {
            une_sur_deux = i >= 500;
            uint32_t r = hasard_suivant(&h);
            if (i % 50 == 0)
            {
                son_t s;
                son_usine(&s, (int)(r % (unsigned)NB_PREREGLAGES));
                son_charger(&s, "essai");
                labo_note_on(12 + (int)(r >> 8 & 63), 100);
            }
            if (i % 50 == 30)
                labo_relacher();
            int id = (int)(r >> 16) % R_MICRO_LENGTH, min = son_min(son(), id), max = son_max(son(), id);
            son_regler(id, min + (int)(hasard_suivant(&h) % (unsigned)(max - min + 1)));
            image(NULL);
        }
        une_sur_deux = false;
        labo_silence();
    }

    banc_titre("les captures des planches, un accord tenu");
    static const struct
    {
        const char *planche, *page;
        int16_t r[3][2];
    } P[] =
    {
        { "Main", "sound_library", { { -1, 0 }, { -1, 0 }, { -1, 0 } } },
        { "Synth-Osc", "synth_osc", { { -1, 0 }, { -1, 0 }, { -1, 0 } } },
        { "Synth-Filter", "synth_filter", { { -1, 0 }, { -1, 0 }, { -1, 0 } } },
        { "Synth-Env", "synth_env", { { -1, 0 }, { -1, 0 }, { -1, 0 } } },
        { "Synth-Lfo", "synth_lfo", { { -1, 0 }, { -1, 0 }, { -1, 0 } } },
        { "Push-Motion", "push_motion", { { R_MOTION_ON, 1 }, { -1, 0 }, { -1, 0 } } },
        { "Synth-Mix", "synth_mix", { { P_UNISSON, 1 }, { P_ECART, 40 }, { P_STEREO, 90 } } },
        { "Push-Stack", "push_stack", { { R_STACK_ON, 1 }, { R_STACK_VOICES, 5 }, { -1, 0 } } },
        { "Push-Tone", "push_tone", { { R_TONE_ON, 1 }, { R_TONE_LOW, 2 }, { R_TONE_MID, -3 } } },
        { "Export-Settings", "export_sample", { { R_SPACE_ON, 1 }, { -1, 0 }, { -1, 0 } } },
    };
    for (unsigned i = 0; i < sizeof(P) / sizeof(P[0]); i++)
    {
        banc_demarrer();
        page_ouvrir(P[i].page);
        for (int k = 0; k < 3; k++)
            if (P[i].r[k][0] >= 0)
                son_regler(P[i].r[k][0], P[i].r[k][1]);
        phrase_essai(true);
        for (int k = 0; k < 96; k++)
            banc_image(KEY_Y, false, 0, 0);
        phrase_essai(false);
        if (!strcmp(P[i].page, "synth_env"))
            banc_attendre(75);
        char nom[64];
        snprintf(nom, sizeof(nom), "%s-vue", P[i].planche);
        banc_capture(nom);
    }
    ouvrir("export_sample", "rendu");
    son_regler(R_SPACE_ON, 1);
    rendu_commencer(son());
    for (int i = 0; i < 104; i++)
    {
        rendu_avancer();
        image(NULL);
    }
    banc_capture("Export-Render-vue");
    rendu_oublier();
}

// Ce que chaque vue redessine

static int zones_vues;
static void compter_zone(void) { zones_vues++; }

static void cout(void)
{
    static const struct
    {
        const char *vue, *page;
    } V[] = { { "onde", "synth_osc" }, { "spectre", "synth_filter" }, { "niveau", "synth_env" }, { "mouvement", "push_motion" },
              { "champ", "push_stack" }, { "portrait", "sound_library" }, { "zones", "export_sample" }, { "rendu", "export_save" },
              { "prise", "record" } };
    printf("\nPar seconde (60 images, l'écran du haut une sur deux), un accord tenu :\n");
    printf("  %-10s %8s %8s %10s\n", "vue", "dessins", "zones", "lignes env.");
    for (unsigned i = 0; i < sizeof(V) / sizeof(V[0]); i++)
    {
        banc_demarrer();
        page_ouvrir(V[i].page);
        haut_vue(V[i].vue);
        son_regler(R_MOTION_ON, !strcmp(V[i].vue, "mouvement"));
        for (int k = 0; k < 3; k++)
            labo_note_on(57 + k * 4, 100);
        static int16_t s[2 * 600];
        static uint16_t copie[HAUTEUR * LARGEUR];
        int dessins = 0, zones = 0, lignes = 0;
        for (int k = 0; k < 360; k++)
        {
            labo_rendre(s, 546);
            ui_tache();
            if (k & 1)
                continue;
            // Le niveau et la vue seuls : la zone du niveau est ôtée du compte.
            zones_vues = 0;
            dessin_pause = compter_zone;
            memcpy(copie, dessin_image(HAUT), sizeof(copie));
            ui_dessiner(HAUT);
            dessin_pause = NULL;
            dessin_envoyer();
            if (k < 120)
                continue;
            int y0 = 999, y1 = -1;
            for (int y = VUE_Y; y < VUE_Y + VUE_H; y++)
                if (memcmp(copie + y * LARGEUR, dessin_image(HAUT) + y * LARGEUR, LARGEUR * 2))
                {
                    y0 = y < y0 ? y : y0;
                    y1 = y;
                }
            zones += zones_vues - (memcmp(copie + 183 * LARGEUR, dessin_image(HAUT) + 183 * LARGEUR, LARGEUR * 2) != 0);
            dessins += y1 >= 0;
            lignes += y1 >= 0 ? y1 - y0 + 1 : 0;
        }
        printf("  %-10s %8d %8d %10d\n", V[i].vue, dessins / 4, zones / 4, lignes / 4);
    }
}

int main(int argc, char **argv)
{
    essai_entiers();
    essai_fourier();
    essai_spectre();
    essai_onde();
    essai_champ();
    essai_niveau();
    essai_mouvement();
    essai_portrait();
    essai_zones();
    essai_rendu();
    essai_prise();
    essai_ensemble();
    if (argc > 1 && !strcmp(argv[1], "cout"))
        cout();
    return banc_bilan("vues");
}
