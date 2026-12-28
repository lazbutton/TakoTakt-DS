// L'essai des dessins de Son › OSC, MORE (fiche P20) : les planches de references-son.mjs redessinées en C, puis des états au hasard sous
// l'œil des vérificateurs du compilateur.  ./planche_son [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/son.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }
static const char *const ONDES[5] = { "SAW", "SQUARE", "TRI", "SINE", "NOISE" }, *const JEUX[3] = { "POLY", "MONO", "LEGATO" }, *const SORTES[3] = { "SOFT", "HARD", "FOLD" };
#define RIEN (-1)

static void balances(void)
{
    static const struct { const char *nom; int16_t v[4]; uint8_t mix, large; int8_t actif; int32_t place; bool elle; const char *noms[4], *dits[4]; } L[] = {
        { "repos", { 0, 1, 12, 8 }, 44, 0, -1, RIEN, true, { 0 }, { 0 } }, { "osc1", { 0, 1, 0, 0 }, 0, 0, 0, RIEN, false, { 0 }, { 0 } }, { "osc2", { 3, 4, 7, 0 }, 127, 0, 1, RIEN, true, { 0 }, { 0 } }, { "semi", { 2, 2, -24, 0 }, 64, 0, 2, RIEN, false, { 0 }, { 0 } },
        { "grave", { 1, 3, -12, -50 }, 100, 0, 3, PAS(21.3), false, { 0 }, { 0 } }, { "aigu", { 1, 1, 24, 50 }, 30, 127, -1, PAS(7), false, { 0 }, { 0 } }, { "dents", { 0, 0, 19, 37 }, 80, 0, 1, PAS(100.6), false, { 0 }, { 0 } },
        { "mix", { 2, 1, 0, 0 }, 90, 60, 0, RIEN, false, { "MIX", "WIDTH", "GLIDE", "MODE" }, { "90", "60", "OFF", "POLY" } }, { "largeur", { 2, 1, 0, 0 }, 64, 100, 1, RIEN, true, { "MIX", "WIDTH", "GLIDE", "MODE" }, { "64", "100", "120", "LEGATO" } } };
    for (int i = 0; i < N(L); i++)
    {
        son_t S = { .place = L[i].place, .mix = L[i].mix, .large = L[i].large, .rangee = L[i].noms[0] != 0 }; memcpy(S.noms, L[i].noms, sizeof S.noms);
        etat_t E = { .actif = L[i].actif, .piste = 0, .cachette = L[i].elle ? 255 : 0, .plus = &S }; memcpy(E.v, L[i].v, sizeof E.v); memcpy(E.dits, L[i].dits, sizeof E.dits);
        char s[8], d[8]; if (!E.dits[0]) { E.dits[0] = ONDES[E.v[0]]; E.dits[1] = ONDES[E.v[1]]; E.dits[2] = nombre(s, E.v[2], true); E.dits[3] = nombre(d, E.v[3], true); }
        char nom[48]; snprintf(nom, sizeof nom, "son-balance-%s", L[i].nom); poser(dessin_balance, nom, &E);
    }
}
static const coup_pas_t MOTIF[4] = { { 0, 78, 121, 3, 100 }, { 4, 71, 64, 2, 100 }, { 7, 74, 102, 4, 100 }, { 12, 68, 127, 3, 100 } };
static void patineurs(void)
{
    static const struct { const char *nom; int16_t mode, ms; const char *dit; int8_t actif; int32_t place; } L[] = {
        { "repos", 2, 480, "40", 1, RIEN }, { "sans", 2, 0, "OFF", 1, RIEN }, { "mono", 1, 240, "20", 0, PAS(10.5) }, { "accord", 0, 600, "60", -1, PAS(13.2) }, { "long", 1, 1524, "2.0S", 1, PAS(4.3) }, { "note", 2, 720, "80", 0, PAS(12.4) } };
    for (int i = 0; i < N(L); i++)
    {
        const son_t S = { .place = L[i].place, .notes = MOTIF, .nb = 4, .longueur = 16, .accord = true }; const etat_t E = { .v = { L[i].mode, L[i].ms }, .dits = { JEUX[L[i].mode], L[i].dit }, .actif = L[i].actif, .piste = 3, .plus = &S };
        char nom[48]; snprintf(nom, sizeof nom, "son-patineur-%s", L[i].nom); poser(dessin_patineur, nom, &E);
    }
}
static void spirographes(void)
{
    static const struct { const char *nom; int16_t v[4]; int8_t actif; int32_t place; } L[] = {
        { "repos", { 1, 4, 30, 60 }, -1, RIEN }, { "scie", { 0, 3, 50, 0 }, 2, PAS(11) }, { "triangle", { 2, 4, 50, 100 }, 3, PAS(21.5) }, { "sinus", { 3, 4, 20, 30 }, 1, PAS(3.2) }, { "bruit", { 4, 2, 10, 0 }, -1, PAS(14) }, { "seule", { 3, 1, 20, 0 }, 1, RIEN } };
    for (int i = 0; i < N(L); i++)
    {
        const son_t S = { .place = L[i].place }; etat_t E = { .dits = { ONDES[L[i].v[0]] }, .actif = L[i].actif, .piste = 0, .plus = &S }; memcpy(E.v, L[i].v, sizeof E.v);
        char nom[48]; snprintf(nom, sizeof nom, "son-spirographe-%s", L[i].nom); poser(dessin_spirographe, nom, &E);
    }
}
static int bits(int dose) { return dose ? (8 * 127 - 7 * dose + 63) / 127 : 16; }
static void collines(void)
{
    static const struct { const char *nom; int16_t dose, force; } L[] = { { "repos", 74, -1 }, { "ronde", 0, -1 }, { "peu", 12, -1 }, { "tiers", 40, -1 }, { "toute", 127, -1 }, { "muette", 74, 0 } };
    for (int i = 0; i < N(L); i++)
    {
        const int d = L[i].dose; const son_t S = { .place = L[i].force < 0 ? RIEN : 0 }; M.niveau[2] = (uint8_t)maxi(0, L[i].force);
        const etat_t E = { .v = { (int16_t)bits(d), (int16_t)(d ? 3360 / (14 + d) : 480), 0, (int16_t)d }, .actif = 0, .piste = 2, .plus = &S }; char nom[48]; snprintf(nom, sizeof nom, "son-colline-%s", L[i].nom); poser(dessin_colline, nom, &E);
    }
}
static void ampoules(void)
{
    static const struct { const char *nom; int16_t sorte, dose; int8_t actif; int16_t force; } L[] = { { "repos", 2, 80, 0, -1 }, { "douce", 0, 127, 0, -1 }, { "dure", 1, 60, 0, 128 }, { "eteinte", 0, 0, 0, 0 }, { "libre", 1, 127, -1, 255 } };
    for (int i = 0; i < N(L); i++)
    {
        const son_t S = { .place = L[i].force < 0 ? RIEN : 0 }; M.niveau[1] = (uint8_t)maxi(0, L[i].force);
        const etat_t E = { .v = { L[i].sorte, L[i].dose }, .dits = { SORTES[L[i].sorte] }, .actif = L[i].actif, .piste = 1, .plus = &S }; char nom[48]; snprintf(nom, sizeof nom, "son-ampoule-%s", L[i].nom); poser(dessin_ampoule, nom, &E);
    }
}

// N'importe quel état, à n'importe quel instant : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la
// même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[5] = { dessin_balance, dessin_patineur, dessin_spirographe, dessin_colline, dessin_ampoule };
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 5; coup_pas_t notes[16]; int nb = 0; const int longueur = au(1, 64);
        for (int p = 0; p < longueur && nb < 16; p++) if (au(0, 3) == 0) notes[nb++] = (coup_pas_t){ .p = (uint8_t)p, .n = (uint8_t)au(12, 127), .l = (uint8_t)au(1, 16), .f = (uint8_t)au(1, 127) };
        for (int k = 0; k < 5; k++) M.niveau[k] = (uint8_t)au(0, 255);
        const son_t S = { .place = au(0, 3) ? d == 1 ? au(0, longueur * 256 - 1) : au(0, 1 << 22) : -1, .mix = (uint8_t)au(0, 127), .large = (uint8_t)au(0, 127), .rangee = au(0, 1), .notes = notes, .nb = (uint8_t)nb, .longueur = (uint8_t)longueur, .accord = au(0, 1) };
        const int16_t v[5][4] = { { (int16_t)au(0, 4), (int16_t)au(0, 4), (int16_t)au(-24, 24), (int16_t)au(-50, 50) }, { (int16_t)au(0, 2), (int16_t)(au(0, 127) * 12) }, { (int16_t)au(0, 4), (int16_t)au(1, 4), (int16_t)au(0, 50), (int16_t)au(0, 127) },
            { (int16_t)au(1, 16), (int16_t)au(24, 480), 0, (int16_t)au(0, 127) }, { (int16_t)au(0, 2), (int16_t)au(0, 127) } };
        etat_t E = { .actif = (int8_t)au(-1, 3), .piste = (int8_t)au(0, 3), .cachette = (uint8_t)(au(0, 1) * 255), .plus = &S }; memcpy(E.v, v[d], sizeof E.v);
        const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); TOUS[d](&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        effacer(); TOUS[d](&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
    balances(); patineurs(); spirographes(); collines(); ampoules(); hasards(argc > 1 ? atoi(argv[1]) : 2000); return bilan();
}
