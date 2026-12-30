// TakoTakt DS : la réserve, des sons de batterie que la ROM n'a pas encore, à choisir à l'oreille.
//
// Des recettes de la fabrique (source/coeur/fabrique.h), rangées hors de la ROM : un son choisi se recopie à la fin de ceux de son
// fût (fabrique_recettes.h, NOMS_MODELES) et quitte la réserve.
//
//   ./reserve                 les mêmes essais que ceux de la fabrique ; et aucun ne ressemble à un autre, d'ici ou de la ROM
//   ./reserve voir            leurs mesures
//   ./reserve ecrire <dossier>    les sons de la ROM et ceux de la réserve : une bande par fût (WAV) et sons.json, pour la page de choix
//   ./reserve morceaux <dossier>  les sons de batterie que jouent les morceaux d'une carte (en JSON)

#define main fabrique_seule
#include "fabrique.c"
#undef main
#include <dirent.h>
#include "../source/coeur/projet.h"

typedef struct
{
    const char *nom, *ecran, *famille, *dit;
    fab_recette_t r;
} reserve_t;

#include "fabrique_reserve_kick.h"
#include "fabrique_reserve_caisse.h"
#include "fabrique_reserve_charley.h"

static const reserve_t *const RESERVE[NB_FUTS] = { RESERVE_KICK, RESERVE_CAISSE, RESERVE_CHARLEY };
static const int NB_RESERVE[NB_FUTS] = { FAB_NB(RESERVE_KICK), FAB_NB(RESERVE_CAISSE), FAB_NB(RESERVE_CHARLEY) };
#define RESERVE_MAX 128
#define TOUS_MAX (NB_MODELES_FUT + RESERVE_MAX)

static int16_t TANHS[258];
static mesure_t T[NB_FUTS][TOUS_MAX];       // ceux de la ROM, puis la réserve

static int recette_longueur(int f, const fab_recette_t *r, int declin)
{
    const double x = declin / 127.0, s = (f == 0 ? 0.08 * pow(10, x) : f == 1 ? 0.06 * pow(10, x) : 0.025 * pow(24, x)) * (double)r->duree;
    return (int)(fmin(fmax(s, 0.02), 0.8) * FREQ_ECH);
}

// Comme batterie_calculer : la même crête, la même fin ; rend sa longueur. « brut » : sa crête avant.
static int recette_calculer(int f, int i, const uint8_t son[NB_SONS_FUT], int16_t *dest, int *brut)
{
    const fab_recette_t *r = &RESERVE[f][i].r;
    const int n = recette_longueur(f, r, son[SON_DECLIN]);
    fabrique_t g;
    fab_commencer(&g, f, r, son[SON_ACCORD], son[SON_TIMBRE], n, 0x9E3779B9u ^ (uint32_t)(r->graine * 0x01000193 + f * 0x00A4D3C7), T_SINUS, TANHS, dest);
    while (!fab_avancer(&g, 1024))
        ;
    int crete = 1;
    for (int k = 0; k < n; k++)
        crete = abs(dest[k]) > crete ? abs(dest[k]) : crete;
    if (brut)
        *brut = crete;
    int64_t gain = ((int64_t)BATTERIE_CRETE << 16) / crete;
    gain = gain > 16 << 16 ? 16 << 16 : gain;
    for (int k = 0; k < n; k++)
    {
        int32_t v = (int32_t)((dest[k] * gain) >> 16);
        if (k >= n - 64)
            v = v * (n - k) / 64;
        dest[k] = (int16_t)(v < -32767 ? -32767 : v > 32767 ? 32767 : v);
    }
    return n;
}

static const char *nom_de(int f, int k)
{
    return k < nb_modeles_fut(f) ? NOMS_MODELES[f][k] : RESERVE[f][k - nb_modeles_fut(f)].nom;
}

static int voisin(int f, int k, double *d)
{
    int lui = -1;
    *d = 1e9;
    for (int j = 0; j < nb_modeles_fut(f) + NB_RESERVE[f]; j++)
        if (j != k)
        {
            const double e = ecart(&T[f][k], &T[f][j]);
            if (e < *d)
                *d = e, lui = j;
        }
    return lui;
}

static void reserve_voir(int f)
{
    printf("\n%-18s %4s %5s %5s %7s %6s  %3s %3s %3s %3s\n", FUTS_NOMS[f], "ms", "99 %", "crête", "centre", "énerg.", "grv", "bas", "méd", "aig");
    for (int i = 0; i < NB_RESERVE[f]; i++)
    {
        const mesure_t *x = &T[f][nb_modeles_fut(f) + i];
        double d;
        int brut;
        const int lui = voisin(f, nb_modeles_fut(f) + i, &d);
        recette_calculer(f, i, NEUFS[f], SON, &brut);
        printf("%-18s %4d %5.0f %5.1f %6.0fHz %5.1f  %3.0f %3.0f %3.0f %3.0f  %s (%.1f) ; brut %d\n", RESERVE[f][i].nom, x->n * 1000 / FREQ_ECH, x->ms20,
               x->pic_ms, x->centre, x->energie, x->parts[0], x->parts[1], x->parts[2], x->parts[3], nom_de(f, lui), d, brut);
    }
}

static void reserve_essayer(int f)
{
    static const uint8_t VAL[3] = { 0, 64, 127 };
    uint32_t h = 12345;
    for (int i = 0; i < NB_RESERVE[f]; i++)
    {
        const reserve_t *q = &RESERVE[f][i];
        const fab_recette_t *r = &q->r;
        int brut;
        recette_calculer(f, i, NEUFS[f], SON, &brut);
        VERIFIER(brut > 2600 && brut < 32767, "%s %s : brut %d", FUTS_NOMS[f], q->nom, brut);
        for (int k = 0; k < 27; k++)
        {
            const uint8_t son[NB_SONS_FUT] = { VAL[k / 9], VAL[k / 3 % 3], VAL[k % 3], 100 };
            const int n = recette_calculer(f, i, son, SON, NULL);
            int crete = 0;
            double debut = 0, fin = 0, continu = 0;
            for (int j = 0; j < n; j++)
            {
                crete = abs(SON[j]) > crete ? abs(SON[j]) : crete;
                continu += SON[j];
                if (j < n / 4)
                    debut += (double)SON[j] * SON[j];
                if (j >= n - n / 10)
                    fin += (double)SON[j] * SON[j];
            }
            VERIFIER(abs(crete - BATTERIE_CRETE) <= (r->couleur.envers ? 6000 : 2) && (r->couleur.envers || fin < debut / (r->couleur.porte > 0 ? 1.5 : r->couleur.echo > 0 ? 12 : 25)) && abs(SON[n - 1]) <= BATTERIE_CRETE / 64
                         && fabs(continu / n) < BATTERIE_CRETE * 0.15,
                     "%s %s %d/%d/%d : crête %d, fin/début %.4f, dernière %d, continu %.0f", FUTS_NOMS[f], q->nom, son[0], son[1], son[2], crete,
                     debut > 0 ? fin / debut : -1, SON[n - 1], continu / n);
        }
        mesure_t bas, haut;
        uint8_t son[NB_SONS_FUT];
        memcpy(son, NEUFS[f], sizeof(son));
        son[SON_ACCORD] = 20;
        mesurer(SON, recette_calculer(f, i, son, SON, NULL), &bas);
        son[SON_ACCORD] = 110;
        mesurer(SON, recette_calculer(f, i, son, SON, NULL), &haut);
        VERIFIER(haut.centre > bas.centre * 1.08, "%s %s : l'Accord mène de %.0f à %.0f Hz", FUTS_NOMS[f], q->nom, bas.centre, haut.centre);
        memcpy(son, NEUFS[f], sizeof(son));
        son[SON_TIMBRE] = 0;
        mesurer(SON, recette_calculer(f, i, son, SON, NULL), &bas);
        son[SON_TIMBRE] = 127;
        mesurer(SON, recette_calculer(f, i, son, SON, NULL), &haut);
        VERIFIER(ecart(&bas, &haut) > 1.5, "%s %s : le Timbre ne change que %.1f dB", FUTS_NOMS[f], q->nom, ecart(&bas, &haut));
        double d;
        const int lui = voisin(f, nb_modeles_fut(f) + i, &d);
        VERIFIER(d > 3.0, "%s %s et %s : %.1f dB d'écart", FUTS_NOMS[f], q->nom, nom_de(f, lui), d);
        for (int j = 0; j < nb_modeles_fut(f) + i; j++)
            VERIFIER(strcmp(nom_de(f, j), q->nom), "%s : deux sons nommés %s", FUTS_NOMS[f], q->nom);
        fabrique_t a, b;
        const int n = 9000;
        fab_commencer(&a, f, r, 70, 90, n, 77, T_SINUS, TANHS, SON);
        while (!fab_avancer(&a, 1 << 20))
            ;
        fab_commencer(&b, f, r, 70, 90, n, 77, T_SINUS, TANHS, AUTRE);
        while (!fab_avancer(&b, 1 + (int)(hasard_suivant(&h) % 700)))
            ;
        VERIFIER(!memcmp(SON, AUTRE, (size_t)n * 2), "%s %s : coupé, il diffère", FUTS_NOMS[f], q->nom);
    }
}

static void reserve_ecrire(const char *ou)
{
    static int16_t bande[TOUS_MAX * (BATTERIE_MAX + 400)];
    static const char *const DOSSIERS[NB_FUTS] = { "kick", "caisse", "charley" };
    char nom[512];
    snprintf(nom, sizeof(nom), "%s/sons.json", ou);
    FILE *j = fopen(nom, "w");
    if (!j)
    {
        printf("%s ne s'écrit pas\n", nom);
        return;
    }
    fprintf(j, "[");
    for (int f = 0; f < NB_FUTS; f++)
    {
        int de = 0;
        fprintf(j, "%s[", f ? "," : "");
        for (int k = 0; k < nb_modeles_fut(f) + NB_RESERVE[f]; k++)
        {
            const int n = k < nb_modeles_fut(f) ? batterie_calculer(f, k, NEUFS[f], bande + de, NULL) : recette_calculer(f, k - nb_modeles_fut(f), NEUFS[f], bande + de, NULL);
            double d;
            const int lui = voisin(f, k, &d);
            const reserve_t *q = k < nb_modeles_fut(f) ? NULL : &RESERVE[f][k - nb_modeles_fut(f)];
            fprintf(j, "%s{\"fr\":\"%s\",\"ecran\":\"%s\",\"famille\":\"%s\",\"dit\":\"%s\",\"de\":%d,\"l\":%d,\"voisin\":%d,\"ecart\":%.1f}", k ? ",\n" : "", nom_de(f, k),
                    q ? q->ecran : "", q ? q->famille : batterie_famille(f, k), q ? q->dit : "", de, n, lui, d);
            memset(bande + de + n, 0, 400 * 2);
            de += n + 400;
        }
        fprintf(j, "]");
        snprintf(nom, sizeof(nom), "%s/%s.wav", ou, DOSSIERS[f]);
        ecrire(nom, bande, de);
    }
    fprintf(j, "]\n");
    fclose(j);
}

static void reserve_morceaux(const char *ou)
{
    static uint8_t octets[1 << 20];
    static projet_t p;
    DIR *d = opendir(ou);
    int premier = 1;
    printf("[");
    for (struct dirent *e; d && (e = readdir(d));)
    {
        char nom[1024];
        if (!strstr(e->d_name, ".sds") || e->d_name[0] == '.')
            continue;
        snprintf(nom, sizeof(nom), "%s/%s", ou, e->d_name);
        FILE *f = fopen(nom, "rb");
        const size_t n = f ? fread(octets, 1, sizeof(octets), f) : 0;
        if (f)
            fclose(f);
        if (!projet_relire(octets, n, &p))
        {
            fprintf(stderr, "%s ne se relit pas\n", nom);
            continue;
        }
        printf("%s{\"nom\":\"%s\",\"sons\":[", premier ? "" : ",\n", p.nom);
        premier = 0;
        for (int k = 0; k < NB_FUTS; k++)
        {
            int joue = 0;
            for (int i = 0; i < p.batterie.longueur; i++)
                joue |= p.batterie.pas[k][i].on != 0;
            printf("%s%d", k ? "," : "", joue ? p.batterie.modele[k] : -1);
        }
        printf("],\"rangs\":[%d,%d,%d]}", p.batterie.modele[0], p.batterie.modele[1], p.batterie.modele[2]);     // joués ou non
    }
    printf("]\n");
    if (d)
        closedir(d);
}

int main(int argc, char **argv)
{
    synthe_init();
    for (int i = 0; i < 258; i++)
        TANHS[i] = (int16_t)(32767.0 * tanh(i / 64.0));
    if (argc > 2 && !strcmp(argv[1], "morceaux"))
        return reserve_morceaux(argv[2]), 0;
    const int seul = argc > 2 && strcmp(argv[1], "ecrire") ? atoi(argv[2]) : -1;       // un fût à la fois : trois à la fois
    for (int f = 0; f < NB_FUTS; f++)
        for (int k = 0; (seul < 0 || seul == f) && k < nb_modeles_fut(f) + NB_RESERVE[f]; k++)
            mesurer(SON, k < nb_modeles_fut(f) ? batterie_calculer(f, k, NEUFS[f], SON, NULL) : recette_calculer(f, k - nb_modeles_fut(f), NEUFS[f], SON, NULL), &T[f][k]);
    if (argc > 2 && !strcmp(argv[1], "ecrire"))
        return reserve_ecrire(argv[2]), 0;
    for (int f = 0; f < NB_FUTS; f++)
        if (seul < 0 || seul == f)
            argc > 1 && !strcmp(argv[1], "voir") ? reserve_voir(f) : reserve_essayer(f);
    if (argc < 2 || strcmp(argv[1], "voir"))
        printf("\n%d vérifications, %d échecs\n", faits, echecs);
    return echecs != 0;
}
