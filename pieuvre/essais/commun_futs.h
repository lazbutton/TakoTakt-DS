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
static double futs_aurora(double u) { const double i = floor(u * 55 + 0.001); return fmin(1, 0.1 + i / 9) * (0.72 + 0.28 * sin(i * 1.7) * sin(i * 0.31)); }        // une valeur par colonne, comme la maquette
static double futs_kick(double u) { const double i = u * 55; return fmin(1, i / 9 + 0.35) * exp(-fmax(0, i - 9) / 11); }
static double futs_plat(double u) { return 0.5 + 0.5 * u; }
static void futs_carte(void)
{
    static const fson_table_t TABLE = { .cycle = 256, .nb_cycles = 98 };
    faux_carte(true);
    futs_poser(&(futs_son_t){ "Aurora", "aurora", futs_aurora, 100260, 65520, FSON_FREQ_BASSE, 4, 0, 0 });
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

// La page Son, ses états (planche.mjs). Ce qui s'écarte, à côté de chacun.
static void futs_etat_bas(const char *etat, const char *quoi, int x, int y, int l, int h) { char t[64]; snprintf(t, sizeof t, "%s-%s", etat, quoi); compare(t, etat, BAS, x, y, l, h, MOYEN_INTERFACE); }
static void futs_batterie(void)
{
    // le charley de la démo, la croix sur ECHO. En haut, TUNE dit ce que dit l'écran du bas (7.0K, la maquette +15), DECAY et LEVEL aussi ;
    // la note du fût est la sienne (F#1, la maquette E1)
    const char *e = "son-batterie"; demarrer(); futs_carte(); attendre(92); toucher(W_PISTE, 4); toucher(W_ONGLET, 2); toucher(W_FUT, FUT_CHARLEY); toucher(W_CHAMP, F_F_ECHO + FUT_CHARLEY); P.batterie.echo[FUT_CHARLEY] = 10; attendre(200); ecrans("futs", e); const uint8_t accord = P.batterie.son[FUT_CHARLEY][SON_ACCORD];
    futs_etat_bas(e, "bas", 0, 24, 256, 81); futs_etat_bas(e, "bas-2", 0, 119, 256, 39); futs_etat_bas(e, "bas-3", 124, 105, 64, 14); cadres(e);
    // (la goutte de la maquette est celle d'un accord de +15)
    P.batterie.son[FUT_CHARLEY][SON_ACCORD] = 104; attendre(4); compare("son-batterie-haut", e, HAUT, 0, 17, 256, 98, MOYEN_DESSIN); P.batterie.son[FUT_CHARLEY][SON_ACCORD] = accord; compare("son-batterie-haut-2", e, HAUT, 0, 145, 120, 30, MOYEN_INTERFACE);
}
static void futs_fut_sample(void)
{
    // (l'onde d'un fût a trente-huit colonnes dans la vue du miroir, la maquette cinquante-six ; ses modèles n'ont ni les mêmes noms ni le même ordre)
    const char *e = "son-fut-sample"; demarrer(); futs_carte(); toucher(W_ONGLET, 3); toucher(W_ONGLET, 0); attendre(92); toucher(W_PISTE, 4); toucher(W_ONGLET, 2); snprintf(P.samples_futs[0], FICHIER_MAX, "kick_808_laz"); P.batterie.echo[0] = 10; attendre(2); toucher(W_CHAMP, F_F_VOLUME); P.batterie.son[0][SON_VOLUME] = 127; attendre(200); ecrans("futs", e);
    compare("son-fut-sample-haut", e, HAUT, 0, 17, 256, 41, MOYEN_DESSIN); compare("son-fut-sample-haut-2", e, HAUT, 0, 98, 256, 46, MOYEN_DESSIN); compare("son-fut-sample-haut-3", e, HAUT, 0, 145, 256, 30, MOYEN_INTERFACE);
    futs_etat_bas(e, "bas", 0, 24, 256, 28); futs_etat_bas(e, "bas-2", 212, 52, 44, 27); futs_etat_bas(e, "bas-3", 0, 79, 190, 79); futs_etat_bas(e, "bas-4", 190, 79, 66, 26); futs_etat_bas(e, "bas-5", 190, 119, 66, 39); cadres(e);
}
static void futs_sample(void)
{
    const char *e = "son-sample"; demarrer(); futs_carte(); toucher(W_ONGLET, 3); toucher(W_ONGLET, 2); attendre(92); futs_piste(0, "aurora"); P.pistes[0].patch.p[P_DEMITONS] = 24; P.pistes[0].patch.p[P_DESACCORD] = 50; P.pistes[0].patch.p[P_MIX] = DEPART_BOUCLE; P.pistes[0].patch.p[P_UNISSON] = 0; toucher(W_CHAMP, F_BOUCLE); attendre(4); touche(KEY_LEFT); attendre(200); ecrans("futs", e);
    compare("son-sample-haut", e, HAUT, 0, 17, 256, 127, MOYEN_DESSIN); compare("son-sample-bande", e, HAUT, 0, 145, 256, 30, MOYEN_INTERFACE); futs_etat_bas(e, "bas", 0, 24, 256, 134); cadres(e);
}
static void futs_absent(void)
{
    const char *e = "son-sample-absent"; demarrer(); faux_carte(true); toucher(W_ONGLET, 3); toucher(W_ONGLET, 2); attendre(92); futs_piste(0, "Aurora"); P.pistes[0].patch.p[P_DEMITONS] = 24; P.pistes[0].patch.p[P_DESACCORD] = 50; P.pistes[0].patch.p[P_UNISSON] = 0; toucher(W_GROUPE, 0); attendre(300); ecrans("futs", e);
    compare("son-sample-absent-haut", e, HAUT, 0, 17, 256, 127, MOYEN_DESSIN); compare("son-sample-absent-bande", e, HAUT, 0, 145, 256, 30, MOYEN_INTERFACE); futs_etat_bas(e, "bas", 0, 24, 256, 28); futs_etat_bas(e, "bas-2", 0, 79, 256, 79); cadres(e);
}
// Un nuage : une DS le joue d'un trait, et le dit au pied
static void futs_nuage(void)
{
    const char *e = "son-nuage"; demarrer(); futs_carte(); futs_poser(&(futs_son_t){ "Drone", "drone", futs_aurora, 327280, 0, FSON_FREQ_BASSE, 1, 0, 0 }); toucher(W_ONGLET, 3); toucher(W_ONGLET, 2); attendre(92);
    futs_piste(0, "drone"); P.grains[0][0] = 1; P.pistes[0].patch.p[P_DEMITONS] = 24; P.pistes[0].patch.p[P_DESACCORD] = 50; P.pistes[0].patch.p[P_UNISSON] = 0; toucher(W_GROUPE, 0); attendre(8); ecrans("futs", e);
    compare("son-nuage-haut", e, HAUT, 0, 17, 256, 127, MOYEN_DESSIN); compare("son-nuage-bande", e, HAUT, 0, 145, 256, 47, MOYEN_INTERFACE); futs_etat_bas(e, "bas", 0, 79, 256, 79); cadres(e);        // (la croix du jeu est sur l'onglet)
}
// Ce que la maquette n'a pas, à regarder : chaque fût en lecture, un fût qui en coupe un autre, un sample trop lourd, un abîmé, une boucle
// atteinte par la tête, une table, un nom trop long.
static void futs_vu_a(const char *nom, const char *quoi) { char t[96]; ecrans(nom, quoi); snprintf(t, sizeof t, "%s, %s", nom, quoi); cadres(t); verifier(marge(HAUT, 0, 191), t); }
static void futs_vivant(const char *nom)
{
    char t[64]; toucher(W_ONGLET, 2); toucher(W_PISTE, 4);
    for (int f = 0; f < NB_FUTS; f++)
    {
        if (f) toucher(W_FUT, f);
        attendre(200); snprintf(t, sizeof t, "fut-%d-arret", f); futs_vu_a(nom, t); touche(KEY_START);
        for (int k = 0; k < 4; k++) { attendre(k ? 9 : 150); snprintf(t, sizeof t, "fut-%d-joue-%d", f, k); futs_vu_a(nom, t); }
        touche(KEY_START);
    }
}
static void futs_autres(void)
{
    demarrer(); futs_carte(); attendre(92); toucher(W_ONGLET, 2); toucher(W_PISTE, 4); P.etouffe[0] = P.etouffe[2] = 1; seq_appliquer(); toucher(W_FUT, 2); touche(KEY_START); attendre(150); futs_vu_a("futs", "etouffe");
    image(KEY_L, false, 0, 0); { int x, y; ui_essai_centre(W_FUT, 2, &x, &y); image(KEY_L, true, x, y); image(KEY_L, false, 0, 0); } image(0, false, 0, 0); attendre(3); futs_vu_a("futs", "attend"); touche(KEY_START); toucher(W_FUT, 2);
    toucher(W_FUT, 1); toucher(W_FUT, 1); attendre(200); futs_vu_a("futs", "coupe"); toucher(W_FUT, 1);
    // trop lourd : à côté des 654 Ko d'Aurora, deux mégaoctets ; abîmé : un octet de l'onde
    demarrer(); futs_carte(); futs_octets[futs_n - 200] ^= 4; faux_son("abime", futs_octets, futs_n); futs_poser(&(futs_son_t){ "Ma tres longue prise", "ma_tres_longue_prise", futs_plat, SAMPLES_OCTETS_MAX / 2 - 100000, 0, FSON_FREQ_BASSE, 1, 0, 0 });
    toucher(W_ONGLET, 3); toucher(W_ONGLET, 2); attendre(92); futs_piste(0, "aurora"); futs_piste(1, "ma_tres_longue_prise"); futs_piste(2, "abime"); futs_piste(3, "tables"); P.grains[3][0] = 2;
    attendre(400); futs_vu_a("futs", "tete"); touche(KEY_START); attendre(150); futs_vu_a("futs", "tete-joue"); touche(KEY_START); toucher(W_PISTE, 1); attendre(400); futs_vu_a("futs", "lourd"); toucher(W_PISTE, 2); attendre(200); futs_vu_a("futs", "abime"); toucher(W_PISTE, 3); attendre(200); futs_vu_a("futs", "table"); touche(KEY_START); attendre(200); futs_vu_a("futs", "table-joue"); touche(KEY_START);
    snprintf(P.samples_futs[1], FICHIER_MAX, "ma_tres_longue_prise"); snprintf(P.samples_futs[2], FICHIER_MAX, "kick_808_laz"); attendre(2); toucher(W_PISTE, 4); toucher(W_FUT, 1); toucher(W_CHAMP, F_F_VOLUME + 1); attendre(400); futs_vu_a("futs", "fut-lourd"); toucher(W_CHAMP, F_SON); attendre(200); futs_vu_a("futs", "fut-lourd-timbre");
    toucher(W_FUT, 2); attendre(200); touche(KEY_START); attendre(150); futs_vu_a("futs", "fut-sample-joue"); touche(KEY_START);
    demarrer(); futs_carte(); futs_poser(&(futs_son_t){ "Ma tres longue prise", "ma_tres_longue_prise", futs_plat, 60000, 30000, FSON_FREQ_BASSE, 1, 0, 0 }); toucher(W_ONGLET, 3); toucher(W_ONGLET, 2); attendre(92); futs_piste(0, "ma_tres_longue_prise"); attendre(200); futs_vu_a("futs", "nom-long");
}
static void essai_futs(void)
{
    futs_place_du_pas(); futs_batterie(); futs_fut_sample(); futs_sample(); futs_absent(); futs_nuage(); futs_autres();
    demarrer(); attendre(92); futs_vivant("futs-demo");
    static uint8_t octets[sizeof(projet_t) + 64]; FILE *F = fopen("../../morceaux/red_blue.sds", "rb"); const size_t n = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
    demarrer(); if (!n || !projet_relire(octets, n, &P)) { verifier(false, "red_blue.sds ne se lit pas"); return; }
    seq_init(&P); attendre(92); futs_vivant("futs-red-blue");
}
