// Les faits que montrent les maquettes : la démo telle que le cœur la joue,
// chaque préréglage mesuré (attaque, durée, brillance), la forme des fûts.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "accords.h"
#include "batterie.h"
#include "projet.h"
#include "sequenceur.h"
#include "synthe_interne.h"
#include "synthe.h"

static projet_t P;
#define FFT 4096
static void fft(double *re, double *im, int n)
{
    for (int i = 1, j = 0; i < n; i++)
    {
        int b = n >> 1;
        for (; j & b; b >>= 1) j ^= b;
        j ^= b;
        if (i < j) { double t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (int l = 2; l <= n; l <<= 1)
        for (int i = 0; i < n; i += l)
            for (int k = 0; k < l / 2; k++)
            {
                double a = -2 * M_PI * k / l, c = cos(a), s = sin(a);
                double xr = re[i+k+l/2] * c - im[i+k+l/2] * s, xi = re[i+k+l/2] * s + im[i+k+l/2] * c;
                re[i+k+l/2] = re[i+k] - xr; im[i+k+l/2] = im[i+k] - xi;
                re[i+k] += xr; im[i+k] += xi;
            }
}
static void texte(const char *s) { putchar('"'); for (; *s; s++) { if (*s == '"') putchar('\\'); putchar(*s); } putchar('"'); }

int main(void)
{
    synthe_init();
    projet_defaut(&P);
    seq_init(&P);
    printf("{\n\"accords\": [");
    for (int i = 0; i < P.nb_accords; i++)
    {
        char nom[24]; accord_nom(&P.accords[i], nom);
        uint8_t n[NOTES_ACCORD_MAX]; int c = accord_notes(&P.accords[i], n);
        printf("%s{\"nom\": ", i ? ", " : ""); texte(nom);
        printf(", \"duree\": %d, \"notes\": [", P.accords[i].duree);
        for (int k = 0; k < c; k++) printf("%s%d", k ? ", " : "", n[k]);
        printf("]}");
    }
    printf("],\n\"pistes\": [");
    for (int p = 0; p < NB_PISTES; p++)
    {
        const piste_t *pi = &P.pistes[p];
        printf("%s{\"longueur\": %d, \"octave\": %d, \"patch\": [", p ? ",\n" : "", pi->longueur, pi->octave);
        for (int k = 0; k < NB_PARAMS; k++) printf("%s%d", k ? ", " : "", pi->patch.p[k]);
        printf("], \"pas\": [");
        int rang = 0, acc = -1, premier = 1;
        for (int i = 0; i < 64; i++)
        {
            int a = 0, d = 0;
            while (a < P.nb_accords - 1 && d + P.accords[a].duree * 4 <= i) d += P.accords[a++].duree * 4;
            if (a != acc) { rang = 0; acc = a; }
            const pas_t *s = &pi->pas[i % pi->longueur];
            if (!s->on) continue;
            uint8_t n[NOTES_ACCORD_MAX];
            int c = seq_notes_du_pas(p, i % pi->longueur, &P.accords[a], rang++, n);
            printf("%s{\"i\": %d, \"vel\": %d, \"duree\": %d, \"notes\": [", premier ? "" : ", ", i, s->vel, s->duree);
            premier = 0;
            for (int k = 0; k < c; k++) printf("%s%d", k ? ", " : "", n[k]);
            printf("]}");
        }
        printf("]}");
    }
    printf("],\n\"batterie\": [");
    for (int f = 0; f < NB_FUTS; f++)
    {
        printf("%s{\"modele\": %d, \"son\": [", f ? ",\n" : "", P.batterie.modele[f]);
        for (int k = 0; k < NB_SONS_FUT; k++) printf("%s%d", k ? ", " : "", P.batterie.son[f][k]);
        printf("], \"echo\": %d, \"pas\": [", P.batterie.echo[f]);
        int premier = 1;
        for (int i = 0; i < P.batterie.longueur; i++)
            if (P.batterie.pas[f][i].on)
                printf("%s[%d, %d, %d]", premier ? "" : ", ", i, P.batterie.pas[f][i].vel, P.batterie.pas[f][i].prob), premier = 0;
        printf("]}");
    }
    printf("],\n\"scenes\": [");
    for (int i = 0; i < P.nb_scenes; i++)
    { printf("%s{\"nom\": ", i ? ", " : ""); texte(P.scenes[i].nom); printf(", \"cycle\": %d, \"jouent\": %d}", P.scenes[i].cycle, P.scenes[i].jouent); }
    printf("],\n\"echo\": [%d, %d, %d], \"volume\": %d,\n", P.echo_temps, P.echo_retour, P.echo_niveau, P.volume);

    // Chaque préréglage : une note tenue une seconde
    printf("\"prereglages\": [\n");
    int basses = prereglage_nomme("Basse ronde"), claviers = prereglage_nomme("Pluck");
    const int tenue = FREQ_ECH / BLOC * BLOC, total = (int)(FREQ_ECH * 7 / BLOC) * BLOC;
    int16_t *son = malloc((size_t)total * 4);
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        synthe_init();
        synthe_echo(TRAMES_MS(375), 0, 0);
        synthe_patch(0, &PREREGLAGES[i].patch);
        int note = i >= basses && i < claviers ? 36 : 60;
        synthe_note_on(0, note, 100);
        for (int t = 0; t < total; t += BLOC)
        {
            if (t == tenue) synthe_note_off(0, note);
            synthe_bloc(son + t * 2);
        }
        const int F = 256; int nf = total / F; double *e = calloc(nf, sizeof(double)), max = 0;
        for (int k = 0; k < nf; k++)
        {
            for (int t = 0; t < F; t++) { double g = son[(k*F+t)*2], d = son[(k*F+t)*2+1]; e[k] += g*g + d*d; }
            e[k] = sqrt(e[k] / F / 2); if (e[k] > max) max = e[k];
        }
        int att = 0; while (att < nf && e[att] < 0.7 * max) att++;
        int fin = nf - 1; while (fin > 0 && e[fin] < 0.0316 * max) fin--;
        static double re[FFT], im[FFT], pu[FFT/2]; memset(pu, 0, sizeof(pu));
        int dernier = fin * F; if (dernier > tenue) dernier = tenue; if (dernier < FFT) dernier = FFT;
        for (int d = 0; d + FFT <= dernier + FFT / 2; d += FFT / 2)
        {
            for (int t = 0; t < FFT; t++) { re[t] = (son[(d+t)*2] + son[(d+t)*2+1]) / 65536.0 * (0.5 - 0.5 * cos(2*M_PI*t/FFT)); im[t] = 0; }
            fft(re, im, FFT);
            for (int k = 1; k < FFT/2; k++) pu[k] += re[k]*re[k] + im[k]*im[k];
        }
        double s = 0, sl = 0; for (int k = 1; k < FFT/2; k++) { double a = sqrt(pu[k]); s += a; sl += a * log2(k * (double)FREQ_ECH / FFT); }
        printf("%s{\"nom\": ", i ? ",\n" : ""); texte(PREREGLAGES[i].nom);
        printf(", \"attaque\": %.0f, \"duree\": %.0f, \"brillance\": %.0f, \"patch\": [", att * F * 1000.0 / FREQ_ECH, fin * F * 1000.0 / FREQ_ECH, pow(2, sl / s));
        for (int k = 0; k < NB_PARAMS; k++) printf("%s%d", k ? ", " : "", PREREGLAGES[i].patch.p[k]);
        // La forme : le niveau sur 2,2 s, en 44 colonnes de 50 ms
        printf("], \"forme\": [");
        for (int c = 0; c < 44; c++)
        {
            double h = 0;
            for (int k = c * nf / 140; k <= (c + 1) * nf / 140 && k < nf; k++) if (e[k] > h) h = e[k];
            printf("%s%.0f", c ? ", " : "", max > 0 ? 100 * h / max : 0);
        }
        printf("]}");
        free(e);
    }
    // Les fûts : la forme du son, en 240 colonnes (bas, haut)
    printf("],\n\"formes\": [");
    static int16_t dest[BATTERIE_MAX];
    int un = 1;
    for (int f = 0; f < NB_FUTS; f++) for (int m = 0; m < nb_modeles_fut(f); m++)
    {
        uint8_t reg[NB_SONS_FUT]; memcpy(reg, P.batterie.son[f], sizeof(reg));
        int n = batterie_calculer(f, m, reg, dest, NULL);
        printf("%s{\"fut\": %d, \"modele\": ", un ? "" : ",\n", f); un = 0; texte(NOMS_MODELES[f][m]);
        printf(", \"trames\": %d, \"freq\": %d, \"textes\": [", n, FREQ_ECH);
        for (int r = 0; r < NB_SONS_FUT; r++) { char b[24]; batterie_texte(f, m, r, reg[r], b); printf("%s", r ? ", " : ""); texte(b); }
        printf("], \"cols\": [");
        const int C = 300;
        for (int c = 0; c < C; c++)
        {
            int a = (int)((long)n * c / C), b = (int)((long)n * (c + 1) / C), lo = 32767, hi = -32768;
            for (int t = a; t < b; t++) { if (dest[t] < lo) lo = dest[t]; if (dest[t] > hi) hi = dest[t]; }
            printf("%s%d, %d", c ? ", " : "", lo / 33, hi / 33);
        }
        printf("]}");
    }
    // Le kick de la démo, une trame sur six : son onde elle-même
    printf("],\n\"kick\": [");
    {
        uint8_t reg[NB_SONS_FUT]; memcpy(reg, P.batterie.son[0], sizeof(reg));
        int n = batterie_calculer(0, P.batterie.modele[0], reg, dest, NULL);
        for (int t = 0; t < n; t += 6) printf("%s%d", t ? ", " : "", dest[t] / 33);
    }
    // La démo entière (4 mesures), en 720 colonnes
    printf("],\n\"onde\": [");
    projet_defaut(&P); synthe_init(); seq_init(&P); seq_lecture();
    int tr = (int)(FREQ_ECH * 60.0 / 124 * 16); tr = tr / BLOC * BLOC;
    int16_t *w = malloc((size_t)tr * 4);
    for (int t = 0; t < tr; t += BLOC) moteur_rendre(w + t * 2, BLOC);
    for (int c = 0; c < 720; c++)
    {
        int a = (int)((long)tr * c / 720), b = (int)((long)tr * (c + 1) / 720), h = 0;
        for (int t = a * 2; t < b * 2; t++) if (abs(w[t]) > h) h = abs(w[t]);
        printf("%s%d", c ? ", " : "", h / 33);
    }
    // Chaque piste seule (la batterie en 5e) : son spectre en 40 bandes de 40 Hz à 16 kHz (dB sous la plus
    // forte), sa forme en 400 colonnes, sa crête (dB) et son niveau au pas 3.1.2
    printf("],\n\"seules\": [");
    for (int p = 0; p < 5; p++)
    {
        projet_defaut(&P);
        projet_faire_jouer(&P, p < NB_PISTES ? 1 << p : 0xF0);
        synthe_init(); seq_init(&P); seq_lecture();
        for (int t = 0; t < tr; t += BLOC) moteur_rendre(w + t * 2, BLOC);
        static double re[FFT], im[FFT], b[40]; memset(b, 0, sizeof(b));
        for (int d = 0; d + FFT <= tr; d += FFT / 2)
        {
            for (int t = 0; t < FFT; t++) { re[t] = (w[(d+t)*2] + w[(d+t)*2+1]) / 65536.0 * (0.5 - 0.5 * cos(2*M_PI*t/FFT)); im[t] = 0; }
            fft(re, im, FFT);
            for (int k = 1; k < FFT/2; k++)
            {
                double f = k * (double)FREQ_ECH / FFT;
                int i = (int)(40 * log(f / 40) / log(400));
                if (f >= 40 && i < 40) b[i] += re[k]*re[k] + im[k]*im[k];
            }
        }
        double max = 0; for (int i = 0; i < 40; i++) if (b[i] > max) max = b[i];
        printf("%s{\"spectre\": [", p ? ",\n" : "");
        for (int i = 0; i < 40; i++) printf("%s%.1f", i ? ", " : "", 10 * log10(b[i] / max + 1e-9));
        printf("], \"onde\": [");
        int crete = 0, ici = 0;
        for (int c = 0; c < 400; c++)
        {
            int a = (int)((long)tr * c / 400), z = (int)((long)tr * (c + 1) / 400), h = 0;
            for (int t = a * 2; t < z * 2; t++) if (abs(w[t]) > h) h = abs(w[t]);
            if (h > crete) crete = h;
            if (c >= 203 && c <= 209 && h > ici) ici = h;
            printf("%s%d", c ? ", " : "", h / 33);
        }
        printf("], \"crete\": %.1f, \"ici\": %.1f}", 20 * log10(crete / 32768.0 + 1e-6), 20 * log10(ici / 32768.0 + 1e-6));
    }
    printf("]\n}\n");
    return 0;
}
