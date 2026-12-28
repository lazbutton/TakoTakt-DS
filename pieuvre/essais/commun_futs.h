// Son : la batterie, les samples, le nuage ; la place d'un pas, contre la maquette. Fiche P23. Inclus par commun.c, dont il prend les
// outils ; seul : ./commun futs
//
// Les sons de la maquette (morceau.js : AURORA, DRONE, KICK 808 LAZ), écrits comme par le Lab sur la fausse carte, avec son onde à elle ;
// une table d'ondes ; un fichier abîmé, un trop lourd. À côté, ce que le jeu a et que la maquette n'a pas : captures/futs-….png, à regarder.
#include <math.h>
#include "../../source/coeur/fichier_son.h"
#include "../../source/coeur/projet.h"
#include "../../source/ds/samples.h"

static uint8_t *futs_octets;
static uint32_t futs_n;
static bool futs_ecrire(void *ctx, const void *octets, uint32_t n) { (void)ctx; futs_octets = realloc(futs_octets, futs_n + n); memcpy(futs_octets + futs_n, octets, n); futs_n += n; return true; }

// Un .son d'une ou quatre zones, dont la crête suit `forme` (0 à 1, du début, 0, à la fin, 1) ; `boucle` : la part du son qui tourne
typedef struct { const char *nom, *fichier; double (*forme)(double); uint32_t trames, boucle; int frequence, zones; const uint8_t *grain; const fson_table_t *table; } futs_son_t;
static void futs_poser(const futs_son_t *s)
{
    int16_t *ech = malloc(s->trames * sizeof(int16_t)); const uint32_t periode = 16;
    for (uint32_t i = 0; i < s->trames; i++) ech[i] = (int16_t)((i % periode < periode / 2 ? 24000 : -24000) * s->forme((double)i / s->trames));
    fson_sample_t S = { .frequence = (uint16_t)s->frequence, .canaux = 1, .nb_zones = (uint8_t)s->zones };
    fson_son_t F = { .nom = s->nom, .patch = &PREREGLAGES[0].patch, .sample = &S, .grain = s->grain, .table = s->table };
    for (int z = 0; z < s->zones; z++)
    {   // (la zone du Do du milieu est la deuxième ; les trois autres complètent les 654 Ko de la maquette)
        const uint32_t n = s->zones == 1 || z == 1 ? s->trames : (327280 - s->trames) / 3, b = s->boucle * (uint64_t)n / s->trames;
        S.zones[z] = (fson_zone_t){ .racine = (uint8_t)(s->zones == 1 ? 60 : 43 + 12 * z), .derniere = (uint8_t)(z == s->zones - 1 ? 127 : 48 + 12 * z), .tete = n - b, .boucle = b }; F.zones[z] = ech;
    }
    futs_n = 0; char t[64]; snprintf(t, sizeof t, "%s ne s'écrit pas", s->nom); verifier(fson_ecrire(&F, futs_ecrire, NULL) == FSON_OK, t); faux_son(s->fichier, futs_octets, futs_n); free(ech);
}
static double futs_aurora(double u) { const double i = u * 55; return fmin(1, 0.1 + i / 9) * (0.72 + 0.28 * sin(floor(i) * 1.7) * sin(floor(i) * 0.31)); }
static double futs_kick(double u) { const double i = u * 55; return fmin(1, i / 9 + 0.35) * exp(-fmax(0, i - 9) / 11); }
static double futs_plat(double u) { return 0.5 + 0.5 * u; }
static void futs_carte(void)
{
    static const fson_table_t TABLE = { .cycle = 256, .nb_cycles = 98 };
    faux_carte(true);
    futs_poser(&(futs_son_t){ "Aurora", "aurora", futs_aurora, 98760, 65520, FSON_FREQ_BASSE, 4, 0, 0 });
    futs_poser(&(futs_son_t){ "Kick 808 Laz", "kick_808_laz", futs_kick, 16364, 0, FSON_FREQ_HAUTE, 1, 0, 0 });
    futs_poser(&(futs_son_t){ "Tables", "tables", futs_plat, 98 * 256, 0, FSON_FREQ_HAUTE, 1, 0, &TABLE });
}
// La piste choisie joue ce fichier de la carte (ou un nom qui n'y est pas)
static void futs_piste(int piste, const char *fichier) { memset(P.samples[piste], 0, FICHIER_MAX); snprintf(P.samples[piste], FICHIER_MAX, "%s", fichier); attendre(2); }

// La place d'un pas : la cinquième case, et le curseur sur le trait du pas
static void futs_place_du_pas(void)
{
    demarrer(); futs_carte(); toucher(W_ONGLET, 3); toucher(W_ONGLET, 0); attendre(92); futs_piste(0, "tables"); P.grains[0][0] = 2;          // G_LECTURE : LECTURE_TABLE
    P.pistes[0].pas[4].on = 1; piste_pas(0, 4); P.places[0][4] = 44; toucher(W_CHAMP, F_SEQUENCE); attendre(200);
    haut_pas("pas-place"); ecrans("futs", "place");
    compare("pas-place-grille", "pas-place", BAS, 0, 26, 129, 62, MOYEN_INTERFACE); compare("pas-place-grille-2", "pas-place", BAS, 160, 26, 96, 62, MOYEN_INTERFACE); compare("pas-place-ligne", "pas-place", BAS, 0, 88, 256, 25, MOYEN_INTERFACE);
    // (NOTE des accords n'a pas de jauge ; une DS lit la place d’une table, qu’elle nomme CYCLE ; sa jauge part du bout, celle de la maquette du milieu, et son cadre tombe au demi-pixel)
    compare("pas-place-cases", "pas-place", BAS, 54, 113, 148, 45, MOYEN_INTERFACE); compare("pas-place-case", "pas-place", BAS, 208, 126, 40, 24, MOYEN_INTERFACE); cadres("la place d'un pas");
    for (int i = 0; i < 16; i++) P.places[0][i] = (uint8_t)(1 + i * 127 / 15); attendre(4); ecrans("futs", "places");
}

static void essai_futs(void)
{
    futs_place_du_pas();
}
