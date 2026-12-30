// TakoTakt DS : les sons de la fabrique (source/coeur/fabrique.h), mesurés sur le Mac.
//
//   ./fabrique              les essais : chacun sonne, s'éteint, obéit à ses trois réglages, et ne ressemble à aucun autre ;
//                           coupé en morceaux de n'importe quelle taille, le calcul rend le même son
//   ./fabrique voir         les mesures de chaque son, et celui qui lui ressemble le plus
//   ./fabrique ecouter      chaque son en WAV, dans fabrique-sons/<fût>/, et trois bandes qui les jouent à la suite
//
// Personne n'écoute ici : « deux sons se ressemblent » veut dire que leurs cartes (vingt bandes d'un demi-ton d'octave à
// l'aigu, neuf tranches de temps, en dB) sont proches. C'est ce que l'oreille compare, pas ce qu'elle préfère.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

#include "../source/coeur/batterie.h"
#include "../source/coeur/fabrique.h"
#include "../source/coeur/synthe.h"
#include "../source/coeur/synthe_interne.h"

static int faits, echecs;
#define VERIFIER(c, ...)                                                    \
    do {                                                                    \
        faits++;                                                            \
        if (!(c))                                                           \
        {                                                                   \
            echecs++;                                                       \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);                 \
            printf(__VA_ARGS__);                                            \
            printf("\n");                                                   \
        }                                                                   \
    } while (0)

static const char *const FUTS_NOMS[NB_FUTS] = { "Kick", "Caisse", "Charley" };
static const uint8_t NEUFS[NB_FUTS][NB_SONS_FUT] = { { 50, 70, 64, 110 }, { 64, 64, 80, 95 }, { 64, 40, 40, 80 } };

#define BANDES 20
#define TRANCHES 9
typedef struct
{
    int n;
    double ms20, pic_ms, centre, energie, parts[4];     // −20 dB ; la crête ; Hz ; dB ; sous 150, 800, 4 000 Hz, au-dessus
    double carte[BANDES][TRANCHES];                     // dB, le plus fort à 0
} mesure_t;

// L'énergie d'un morceau dans une bande : deux passe-bande à la suite.
static void bande_de(const int16_t *s, int n, double fc, double *sortie)
{
    const double w = 2 * M_PI * fc / FREQ_ECH, al = sin(w) / (2 * 2.8), a0 = 1 + al;
    const double b = al / a0, a1 = -2 * cos(w) / a0, a2 = (1 - al) / a0;
    double e[2][4] = { { 0 } };
    for (int i = 0; i < n; i++)
    {
        double x = s[i] / 32768.0;
        for (int k = 0; k < 2; k++)
        {
            const double y = b * (x - e[k][1]) - a1 * e[k][2] - a2 * e[k][3];
            e[k][1] = e[k][0];
            e[k][0] = x;
            e[k][3] = e[k][2];
            e[k][2] = y;
            x = y;
        }
        sortie[i] = x * x;
    }
}

static void mesurer(const int16_t *s, int n, mesure_t *m)
{
    static double e[BATTERIE_MAX];
    static const double BORDS[TRANCHES + 1] = { 0, 0.004, 0.010, 0.020, 0.040, 0.080, 0.150, 0.280, 0.480, 0.800 };
    memset(m, 0, sizeof(*m));
    m->n = n;
    double tout = 0, reste = 0;
    int crete = 0;
    for (int i = 0; i < n; i++)
    {
        tout += (double)s[i] * s[i];
        if (abs(s[i]) > crete)
        {
            crete = abs(s[i]);
            m->pic_ms = i * 1000.0 / FREQ_ECH;
        }
    }
    m->energie = 10 * log10(tout / FREQ_ECH / 32768.0 / 32768.0 + 1e-12);
    for (int i = 0; i < n; i++)
    {
        reste += (double)s[i] * s[i];
        if (reste > 0.99 * tout)
        {
            m->ms20 = i * 1000.0 / FREQ_ECH;
            break;
        }
    }
    double haut = -200, somme = 0, pese = 0;
    for (int b = 0; b < BANDES; b++)
    {
        const double fc = 40.0 * pow(2.0, b * 0.44);
        bande_de(s, n, fc, e);
        double de_bande = 0;
        for (int t = 0; t < TRANCHES; t++)
        {
            const int a = (int)(BORDS[t] * FREQ_ECH), z = (int)(BORDS[t + 1] * FREQ_ECH);
            double x = 0;
            for (int i = a; i < z && i < n; i++)
                x += e[i];
            de_bande += x;
            m->carte[b][t] = 10 * log10(x / (z - a) + 1e-9);
            haut = m->carte[b][t] > haut ? m->carte[b][t] : haut;
        }
        somme += de_bande * log(fc);
        pese += de_bande;
        m->parts[fc < 150 ? 0 : fc < 800 ? 1 : fc < 4000 ? 2 : 3] += de_bande;
    }
    m->centre = exp(somme / (pese + 1e-12));
    for (int k = 0; k < 4; k++)
        m->parts[k] *= 100 / (pese + 1e-12);
    for (int b = 0; b < BANDES; b++)
        for (int t = 0; t < TRANCHES; t++)
            m->carte[b][t] = fmax(m->carte[b][t] - haut, -45);
}

// L'écart moyen de deux cartes, en dB, là où l'un des deux s'entend.
static double ecart(const mesure_t *a, const mesure_t *b)
{
    double s = 0, p = 0;
    for (int i = 0; i < BANDES; i++)
        for (int t = 0; t < TRANCHES; t++)
        {
            const double x = a->carte[i][t], y = b->carte[i][t], w = pow(10, fmax(x, y) / 40);
            s += w * fabs(x - y);
            p += w;
        }
    return s / p;
}

static int16_t SON[BATTERIE_MAX], AUTRE[BATTERIE_MAX];
static mesure_t M[NB_FUTS][NB_MODELES_FUT];

static void tout_mesurer(void)
{
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = 0; m < nb_modeles_fut(f); m++)
            mesurer(SON, batterie_calculer(f, m, NEUFS[f], SON, NULL), &M[f][m]);
}

static int le_plus_proche(int f, int m, double *d)
{
    int lui = -1;
    *d = 1e9;
    for (int k = 0; k < nb_modeles_fut(f); k++)
        if (k != m && ecart(&M[f][m], &M[f][k]) < *d)
        {
            *d = ecart(&M[f][m], &M[f][k]);
            lui = k;
        }
    return lui;
}

static void voir(void)
{
    for (int f = 0; f < NB_FUTS; f++)
    {
        printf("\n%-12s %5s %5s %5s %7s %6s  %3s %3s %3s %3s  %s\n", FUTS_NOMS[f], "ms", "99 %", "crête", "centre", "énerg.", "grv", "bas",
               "méd", "aig", "le plus proche");
        for (int m = 0; m < nb_modeles_fut(f); m++)
        {
            const mesure_t *x = &M[f][m];
            double d;
            const int lui = le_plus_proche(f, m, &d);
            // Sa crête avant la mise au niveau : le plein d'une couche fait 8 192 ; trop basse, le son grésille.
            int brut = 0;
            if (fab_recette(f, m))
            {
                static int16_t tanhs[258];
                fabrique_t g;
                for (int i = 0; i < 258; i++)
                    tanhs[i] = (int16_t)(32767.0 * tanh(i / 64.0));
                fab_commencer(&g, f, fab_recette(f, m), NEUFS[f][0], NEUFS[f][2], x->n, 5, T_SINUS, tanhs, SON);
                while (!fab_avancer(&g, 4096))
                    ;
                for (int i = 0; i < x->n; i++)
                    brut = abs(SON[i]) > brut ? abs(SON[i]) : brut;
            }
            printf("%2d %-12s %4d %5.0f %5.1f %6.0fHz %5.1f  %3.0f %3.0f %3.0f %3.0f  %s (%.1f dB) ; brut %d\n", m, NOMS_MODELES[f][m], x->n * 1000 / FREQ_ECH,
                   x->ms20, x->pic_ms, x->centre, x->energie, x->parts[0], x->parts[1], x->parts[2], x->parts[3], NOMS_MODELES[f][lui], d, brut);
        }
    }
}

static void essayer(void)
{
    printf("\n— Les %d sons de la fabrique, aux réglages extrêmes : ils sonnent, culminent et s'éteignent sans clic\n",
           nb_modeles_fut(0) + nb_modeles_fut(1) + nb_modeles_fut(2) - 16);
    static const uint8_t VAL[3] = { 0, 64, 127 };
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = FAB_PREMIER[f]; m < nb_modeles_fut(f); m++)
        {
            const fab_recette_t *r = fab_recette(f, m);
            for (int k = 0; k < 27; k++)
            {
                const uint8_t son[NB_SONS_FUT] = { VAL[k / 9], VAL[k / 3 % 3], VAL[k % 3], 100 };
                const int n = batterie_calculer(f, m, son, SON, NULL);
                int crete = 0;
                double debut = 0, fin = 0, continu = 0;
                for (int i = 0; i < n; i++)
                {
                    crete = abs(SON[i]) > crete ? abs(SON[i]) : crete;
                    continu += SON[i];
                    if (i < n / 4)
                        debut += (double)SON[i] * SON[i];
                    if (i >= n - n / 10)
                        fin += (double)SON[i] * SON[i];
                }
                // Une porte le coupe : il est encore fort juste avant. Un écho s'éteint moins vite ; à l'envers, il finit au plus fort
                // (les dernières trames l'éteignent).
                VERIFIER(abs(crete - BATTERIE_CRETE) <= (r->couleur.envers ? 6000 : 2)
                             && (r->couleur.envers || fin < debut / (r->couleur.porte > 0 ? 1.5 : r->couleur.echo > 0 ? 12 : 25)) && abs(SON[n - 1]) <= BATTERIE_CRETE / 64
                             && fabs(continu / n) < BATTERIE_CRETE * 0.15,
                         "%s %s %d/%d/%d : crête %d, fin/début %.4f, dernière %d, continu %.0f", FUTS_NOMS[f], NOMS_MODELES[f][m], son[0], son[1],
                         son[2], crete, debut > 0 ? fin / debut : -1, SON[n - 1], continu / n);
            }
        }

    printf("\n— Chaque réglage se mesure : l'Accord monte, le Déclin allonge, le Timbre change le son\n");
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = FAB_PREMIER[f]; m < nb_modeles_fut(f); m++)
        {
            mesure_t bas, haut;
            uint8_t son[NB_SONS_FUT];
            memcpy(son, NEUFS[f], sizeof(son));
            son[SON_ACCORD] = 20;
            mesurer(SON, batterie_calculer(f, m, son, SON, NULL), &bas);
            son[SON_ACCORD] = 110;
            mesurer(SON, batterie_calculer(f, m, son, SON, NULL), &haut);
            VERIFIER(haut.centre > bas.centre * 1.08, "%s %s : l'Accord mène de %.0f à %.0f Hz", FUTS_NOMS[f], NOMS_MODELES[f][m], bas.centre, haut.centre);
            memcpy(son, NEUFS[f], sizeof(son));
            son[SON_TIMBRE] = 0;
            mesurer(SON, batterie_calculer(f, m, son, SON, NULL), &bas);
            son[SON_TIMBRE] = 127;
            mesurer(SON, batterie_calculer(f, m, son, SON, NULL), &haut);
            VERIFIER(ecart(&bas, &haut) > 1.5, "%s %s : le Timbre ne change que %.1f dB", FUTS_NOMS[f], NOMS_MODELES[f][m], ecart(&bas, &haut));
            int avant = 0;
            for (int d = 0; d < 128; d += 16)
            {
                const int ms = batterie_duree_ms(f, m, d);
                VERIFIER(ms >= avant, "%s %s : le Déclin raccourcit à %d", FUTS_NOMS[f], NOMS_MODELES[f][m], d);
                avant = ms;
            }
        }

    printf("\n— Aucun ne ressemble à un autre\n");
    double pire = 1e9;
    int pf = 0, pm = 0, pl = 0;
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = 0; m < nb_modeles_fut(f); m++)
        {
            double d;
            const int lui = le_plus_proche(f, m, &d);
            if (m >= FAB_PREMIER[f])
                VERIFIER(d > 2.5, "%s %s et %s : %.1f dB d'écart", FUTS_NOMS[f], NOMS_MODELES[f][m], NOMS_MODELES[f][lui], d);
            if (d < pire)
            {
                pire = d;
                pf = f;
                pm = m;
                pl = lui;
            }
        }
    printf("  les plus proches : %s %s et %s (%.1f dB)\n", FUTS_NOMS[pf], NOMS_MODELES[pf][pm], NOMS_MODELES[pf][pl], pire);

    printf("\n— Le calcul coupé en morceaux de toutes tailles rend le même son\n");
    static int16_t tanhs[258];
    for (int i = 0; i < 258; i++)
        tanhs[i] = (int16_t)(32767.0 * tanh(i / 64.0));
    uint32_t h = 12345;
    for (int f = 0; f < NB_FUTS; f++)
        for (int m = FAB_PREMIER[f]; m < nb_modeles_fut(f); m++)
        {
            fabrique_t a, b;
            const fab_recette_t *r = fab_recette(f, m);
            const int n = 9000;
            fab_commencer(&a, f, r, 70, 90, n, 77, T_SINUS, tanhs, SON);
            while (!fab_avancer(&a, 1 << 20))
                ;
            fab_commencer(&b, f, r, 70, 90, n, 77, T_SINUS, tanhs, AUTRE);
            while (!fab_avancer(&b, 1 + (int)(hasard_suivant(&h) % 700)))
                ;
            VERIFIER(!memcmp(SON, AUTRE, (size_t)n * 2), "%s %s : coupé, il diffère", FUTS_NOMS[f], NOMS_MODELES[f][m]);
        }

    printf("\n— Les familles se suivent, et leur tour revient au départ\n");
    for (int f = 0; f < NB_FUTS; f++)
    {
        int m = 0, tours = 0;
        do
        {
            const int suivant = batterie_famille_voisine(f, m, 1);
            VERIFIER(strcmp(batterie_famille(f, suivant), batterie_famille(f, m)) && batterie_famille_voisine(f, suivant, -1) == m,
                     "%s : de %d à %d", FUTS_NOMS[f], m, suivant);
            m = suivant;
        } while (m && ++tours < 20);
        VERIFIER(tours == (f == FUT_KICK ? 7 : 6), "%s : %d familles", FUTS_NOMS[f], tours + 1);
        // Ceux qui sont au choix : chacun son rang, et › les fait tous avant de revenir
        const int n = batterie_rang(f, nb_modeles_fut(f));
        int vus = 0;
        for (int r = 0, x = 0; r < n; r++, x = batterie_voisin(f, x, 1))
            vus += batterie_au_rang(f, r) == x && batterie_rang(f, x) == r && batterie_propose(f, x) && batterie_voisin(f, batterie_voisin(f, x, 1), -1) == x;
        VERIFIER(vus == n && batterie_voisin(f, batterie_au_rang(f, n - 1), 1) == 0 && batterie_au_rang(f, n) == -1 && batterie_au_rang(f, -1) == -1,
                 "%s : %d sons au choix sur %d", FUTS_NOMS[f], vus, n);
    }
}

// --- Écouter ------------------------------------------------------------------------------------------------------------------------

static void le32(uint8_t *p, uint32_t v)
{
    for (int i = 0; i < 4; i++)
        p[i] = (uint8_t)(v >> (8 * i));
}

static void ecrire(const char *nom, const int16_t *s, int n)
{
    uint8_t t[44] = "RIFF    WAVEfmt \x10\0\0\0\1\0\1\0";
    le32(t + 4, 36 + (uint32_t)n * 2);
    le32(t + 24, FREQ_ECH);
    le32(t + 28, FREQ_ECH * 2);
    le32(t + 32, 2 | 16 << 16);
    memcpy(t + 36, "data", 4);
    le32(t + 40, (uint32_t)n * 2);
    FILE *f = fopen(nom, "wb");
    if (!f)
    {
        printf("  %s ne s'écrit pas\n", nom);
        return;
    }
    fwrite(t, 1, 44, f);
    fwrite(s, 2, (size_t)n, f);
    fclose(f);
}

static void ecouter(void)
{
    static int16_t bande[NB_MODELES_FUT * (BATTERIE_MAX + FREQ_ECH / 4)];
    static const char *const DOSSIERS[NB_FUTS] = { "kick", "caisse", "charley" };
    char nom[128];
    mkdir("fabrique-sons", 0755);
    for (int f = 0; f < NB_FUTS; f++)
    {
        int k = 0;
        snprintf(nom, sizeof(nom), "fabrique-sons/%s", DOSSIERS[f]);
        mkdir(nom, 0755);
        memset(bande, 0, sizeof(bande));
        for (int m = 0; m < nb_modeles_fut(f); m++)
        {
            const int n = batterie_calculer(f, m, NEUFS[f], SON, NULL);
            snprintf(nom, sizeof(nom), "fabrique-sons/%s/%02d %s.wav", DOSSIERS[f], m + 1, NOMS_MODELES[f][m]);
            ecrire(nom, SON, n);
            memcpy(bande + k, SON, (size_t)n * 2);
            k += n + FREQ_ECH / 4;
        }
        snprintf(nom, sizeof(nom), "fabrique-sons/%s.wav", DOSSIERS[f]);
        ecrire(nom, bande, k);
    }
    printf("fabrique-sons/ : chaque son, et une bande par fût\n");
}

int main(int argc, char **argv)
{
    synthe_init();
    if (argc > 1 && !strcmp(argv[1], "ecouter"))
    {
        ecouter();
        return 0;
    }
    tout_mesurer();
    if (argc > 1 && !strcmp(argv[1], "voir"))
    {
        voir();
        return 0;
    }
    essayer();
    printf("\n%d vérifications, %d échecs\n", faits, echecs);
    return echecs != 0;
}
