// L'essai des dessins de Son › batterie, samples, nuage (fiche P23) : les planches de references-futs.mjs redessinées en C, puis des états
// au hasard sous l'œil des vérificateurs du compilateur.  ./planche_futs [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/futs.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }
static void silence(void) { memset(&M, 0, sizeof M); for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS; for (int i = 0; i < 3; i++) M.coup[i].age = M.coup[i].dans = JAMAIS; }

static const char *const FUTS[3] = { "KICK", "SNARE", "HAT" };
// Les coups du morceau de la maquette (RYTHME de musique.js), à la place p : le dernier de chaque fût, et le suivant
static void rythme(int32_t p)
{
    static const char *const R[3] = { "9...9...9...9...", "....9.......9...", "..7...7...7...7." };
    for (int f = 0; f < 3; f++)
    {
        M.coup[f] = (coup_t){ .age = JAMAIS, .dans = JAMAIS };
        for (int s = 0; s < 16; s++)
        {
            if (R[f][s] == '.') continue;
            const int32_t age = (p - PAS(s) + PAS(16)) % PAS(16), dans = (PAS(s) - p + PAS(16)) % PAS(16); const uint8_t force = (uint8_t)((R[f][s] - '0') * 127 / 9 + (R[f][s] != '9'));
            if (age < M.coup[f].age) { M.coup[f].age = age; M.coup[f].force = force; }
            if (dans < M.coup[f].dans) { M.coup[f].dans = dans; M.coup[f].prochaine = force; }
        }
    }
}
static void gouttes(void)
{
    static const struct { const char *nom; int16_t v[4]; int8_t actif; uint8_t fut; int32_t p; } L[] = {
        { "kick", { 0, 50, 55, 40 }, -1, 0, -1 }, { "charley", { 15, 31, 9, 63 }, -1, 2, -1 }, { "caisse", { -6, 80, 40, 100 }, -1, 1, -1 }, { "decline", { 0, 50, 90, 40 }, 2, 0, -1 },
        { "timbre", { 10, 100, 70, 20 }, 1, 0, PAS(9) }, { "grave", { -24, 0, 0, 0 }, 0, 0, PAS(12.8) }, { "plein", { -24, 100, 100, 100 }, -1, 0, PAS(12.9) },
        { "coup", { 4, 62, 55, 70 }, -1, 0, PAS(8.15) }, { "tombe", { -10, 40, 30, 50 }, 3, 0, PAS(15.6) }, { "retombe", { 8, 25, 100, 80 }, -1, 0, PAS(14.5) } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); if (L[i].p >= 0) rythme(L[i].p);
        const fut_t F = { .fut = L[i].fut, .joue = L[i].p >= 0, .etouffe = JAMAIS };
        etat_t E = { .actif = L[i].actif, .piste = 4, .nom = FUTS[L[i].fut], .plus = &F }; memcpy(E.v, L[i].v, sizeof E.v);
        char nom[48]; snprintf(nom, sizeof nom, "futs-goutte-%s", L[i].nom); poser(dessin_goutte, nom, &E);
    }
}

static uint8_t CRETES[56];
static const char *const RANGEES[3][8] = { { "SAMPLE", "ZONES", "SEMI", "DETUNE", "AURORA", "4", "+7", "-12" }, { "START", "LOOP", "GLIDE", "MODE", "LOOP", "4.0S", "OFF", "POLY" }, { "VOLUME", "ECHO", "CHOKE", "SAMPLE", "127", "10", "OFF", "KICK" } };
static void ciseaux(void)
{
    for (int i = 0; i < 56; i++) CRETES[i] = (uint8_t)(14 * (i / 7.0 + 0.15 < 1 ? i / 7.0 + 0.15 : 1) * (0.62 + 0.38 * __builtin_sin(i * 1.3) * __builtin_sin(i * 0.37)) + 0.5);
    static const struct { const char *nom; int16_t v[3]; int8_t actif; uint8_t rangee; double lecture; } L[] = {
        { "entier", { 0, 100, 0 }, -1, 0, 3.4 / 9.5 }, { "boucle", { 34, 100, 0 }, 0, 1, -2 }, { "fut", { 0, 100, 0 }, 0, 2, 0.12 }, { "muet", { 0, 100, 0 }, 2, 2, -1 },
        { "fenetre", { 22, 71, 0 }, -1, 1, 0.8 }, { "envers", { 10, 90, 1 }, 3, 0, 0.4 }, { "serre", { 60, 68, 0 }, 1, 1, 0.5 }, { "fin", { 92, 100, 0 }, -1, 1, 0.2 } };
    for (int i = 0; i < N(L); i++)
    {
        // (la maquette compte la lecture d'une coupe à l'autre, le jeu dans le son entier ; à l'arrêt, au quatrième pas de la note)
        double lu = L[i].lecture; const double de = L[i].v[0], a = L[i].v[1]; if (lu < -1) lu = 3.4 / ((a - de) * 0.09 + 0.5);
        const ruban_t R = { .onde = CRETES, .nb = 56, .haut = 14, .lecture = (int16_t)(lu < 0 ? -1 : LU * (L[i].v[2] ? a + (de - a) * lu : de + (a - de) * lu) / 100 + 0.5), .noms = { RANGEES[L[i].rangee][0], RANGEES[L[i].rangee][1], RANGEES[L[i].rangee][2], RANGEES[L[i].rangee][3] } };
        etat_t E = { .v = { L[i].v[0], L[i].v[1], L[i].v[2] }, .actif = L[i].actif, .piste = 0, .plus = &R }; for (int k = 0; k < 4; k++) E.dits[k] = RANGEES[L[i].rangee][4 + k];
        silence(); char nom[48]; snprintf(nom, sizeof nom, "futs-ciseaux-%s", L[i].nom); poser(dessin_ciseaux, nom, &E);
    }
    // le jeu seul : la boucle atteinte par la tête ; à regarder (captures/futs-ciseaux-tete.png)
    const ruban_t R = { .onde = CRETES, .nb = 55, .haut = 14, .entier = true, .lecture = LU / 5, .noms = { "START", "LOOP", "GLIDE", "MODE" } };
    const etat_t E = { .v = { 34, 100 }, .dits = { "HEAD", "4.0", "OFF", "POLY" }, .actif = -1, .piste = 0, .plus = &R };
    effacer(); const vue_t V = vue_dessin(HAUT, 4, 18); dessin_ciseaux(&V, &E, &M); image_t I = image_ecran(&ecran_image[HAUT][0][0], 0); image_ecrire(&I, "captures/futs-ciseaux-tete.png"); free(I.o);
}

// N'importe quel état, à n'importe quel instant : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la
// même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[2] = { dessin_goutte, dessin_ciseaux }; static const char *const MOTS[6] = { "", "A", "GROUP 1", "Ma très longue prise de voix", "7.0K", "-12" };
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 2; silence();
        for (int k = 0; k < 3; k++) M.coup[k] = (coup_t){ .age = au(0, 3) ? au(0, 1200) : JAMAIS, .dans = au(0, 3) ? au(0, 1200) : JAMAIS, .force = (uint8_t)au(0, 127) };
        uint8_t onde[56]; for (int k = 0; k < 56; k++) onde[k] = (uint8_t)au(0, 14);
        const fut_t F = { .fut = (uint8_t)au(0, 2), .joue = au(0, 4) > 0, .etouffe = au(0, 2) ? JAMAIS : au(0, 800) };
        const ruban_t R = { .onde = onde, .nb = (uint8_t)(au(0, 2) ? 55 : au(1, 56)), .haut = 14, .entier = au(0, 1), .lecture = (int16_t)(au(0, 3) ? au(0, LU) : -1), .noms = { MOTS[au(0, 2)], MOTS[au(0, 2)], 0, MOTS[au(0, 2)] } };
        etat_t E = { .dits = { MOTS[au(0, 5)], MOTS[au(0, 5)], 0, MOTS[au(0, 5)] }, .actif = (int8_t)au(-1, 3), .piste = 4, .nom = au(0, 5) ? FUTS[au(0, 2)] : 0, .plus = d ? (const void *)&R : &F };
        const int de = au(0, 100); const int16_t v[2][4] = { { (int16_t)au(-24, 24), (int16_t)au(0, 100), (int16_t)au(0, 100), (int16_t)au(0, 100) }, { (int16_t)de, (int16_t)au(de, 100), (int16_t)au(0, 1) } }; memcpy(E.v, v[d], sizeof E.v);
        const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); TOUS[d](&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        effacer(); TOUS[d](&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    printf("GROUP 1 : %d points\n", largeur_texte(0, "GROUP 1"));
    gouttes(); ciseaux(); hasards(argc > 1 ? atoi(argv[1]) : 2000); return bilan();
}
