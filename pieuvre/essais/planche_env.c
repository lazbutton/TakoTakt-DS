// L'essai des dessins de Son › ENV, LFO et du phare (fiche P21) : les planches de references-env.mjs redessinées en C, puis des états
// au hasard sous l'œil des vérificateurs du compilateur.  ./planche_env [tours] [graine]
#include <math.h>
#include <stdlib.h>
#include "../source/dessins/env.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }
static void silence(void)
{
    memset(&M, 0, sizeof M);
    for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
    for (int i = 0; i < 3; i++) M.coup[i].age = M.coup[i].dans = JAMAIS;
}

static const char *const RANGEE[2][4] = { { "ATTACK", "DECAY", "SUSTAIN", "RELEASE" }, { "HOLD", "CURVE", "VEL", "AMOUNT" } };
static void montagnes(void)
{
    // `age` : celui de la note, en pas ; `longue` : quand elle se lâche. À l'arrêt : -1
    static const struct { const char *nom; enveloppe_t e; int8_t actif; uint8_t nb; enveloppe_t autres[2]; bool tout; const char *dits[4]; double age; int longue; } L[] = {
        { "repos", { 50, 70, 110, 60, 0, 0 }, -1, 0, { { 0 } }, false, { "50", "70", "110", "60" }, -1, 0 },
        { "attaque", { 100, 70, 110, 60, 0, 0 }, 0, 1, { { 40, 70, 80, 60, 0, 0 } }, false, { "100", "70", "110", "60" }, -1, 0 },
        { "nulle", { 0, 0, 0, 0, 0, 0 }, 1, 0, { { 0 } }, false, { "0", "0", "0", "0" }, -1, 0 },
        { "au-plus-long", { 127, 127, 64, 127, 127, 0 }, 2, 2, { { 0, 100, 0, 0, 0, -64 }, { 90, 20, 127, 90, 60, 63 } }, false, { "127", "127", "64", "127" }, -1, 0 },
        { "ronde", { 60, 90, 70, 90, 74, 63 }, 1, 0, { { 0 } }, true, { "127", "+63", "40", "52" }, -1, 0 },
        { "creuse", { 60, 90, 70, 90, 0, -64 }, 1, 0, { { 0 } }, true, { "OFF", "-64", "0", "+24" }, -1, 0 },
        { "plein", { 20, 90, 127, 30, 0, 0 }, 3, 0, { { 0 } }, false, { "20", "90", "127", "30" }, -1, 0 },
        { "percussion", { 0, 80, 0, 80, 0, -30 }, -1, 0, { { 0 } }, false, { "0", "80", "0", "80" }, -1, 0 },
        { "joue-monte", { 90, 70, 100, 60, 0, 0 }, -1, 0, { { 0 } }, false, { "90", "70", "100", "60" }, 0.8, 6 },
        { "joue-tenue", { 30, 80, 100, 60, 80, 0 }, -1, 0, { { 0 } }, false, { "30", "80", "100", "60" }, 2, 6 },
        { "joue-plat", { 50, 60, 90, 80, 0, 0 }, 2, 0, { { 0 } }, false, { "50", "60", "90", "80" }, 3, 4 },
        { "joue-retombe", { 30, 60, 90, 110, 0, 0 }, 3, 0, { { 0 } }, false, { "30", "60", "90", "110" }, 0.4, 6 } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); montagnes_t Q = { .ici = L[i].e, .autres = { L[i].autres[0], L[i].autres[1] }, .nb = L[i].nb, .tout = L[i].tout, .arret = L[i].age < 0, .tempo = 1400, .lachee = -1 };
        for (int k = 0; k < 4; k++) Q.noms[k] = RANGEE[L[i].tout][k];
        if (L[i].age >= 0) M.note[0] = (note_jouee_t){ .age = (int32_t)(L[i].age * 256 + 0.5), .longueur = (uint8_t)L[i].longue, .tenue = L[i].age < L[i].longue };
        etat_t E = { .actif = L[i].actif, .piste = 0, .plus = &Q }; memcpy(E.dits, L[i].dits, sizeof E.dits);
        char nom[48]; snprintf(nom, sizeof nom, "env-montagnes-%s", L[i].nom); poser(dessin_montagnes, nom, &E);
    }
}

// Une onde de la maquette : la phase d'après la place dans le morceau, les tirages de `hasard`
static onde_lfo_t onde_de(int forme, double rang, int dose, double place)
{
    const double p = place * pow(2, rang - 7);
    onde_lfo_t O = { .forme = (uint8_t)forme, .rang = (int16_t)(rang * 256), .dose = (uint8_t)dose, .fondu = 256, .phase = (int32_t)(p * 65536 + 0.5) };
    for (int k = 0; k < TIRAGES; k++) O.tirages[k] = (int16_t)(hasard((int)floor(p) - 1 + k, 5) / 2 - 16384);
    return O;
}
static void bateaux(void)
{
    static const struct { const char *nom; int forme; double rang; int dose; int8_t actif; uint8_t lfo; const char *vers, *forme_dite, *vitesse; double place; int autre[3]; } L[] = {
        { "sinus", ONDE_SINUS, 6, 22, -1, 1, "PITCH", "SINE", "3.8 HZ", 1.1, { -1 } }, { "triangle", ONDE_TRI, 5, 70, 0, 1, "FILTER", "TRI", "1/4", 1.1, { -1 } },
        { "carre", ONDE_CARRE, 6.5, 50, 1, 2, "WIDTH", "SQUARE", "6.0 HZ", 3.3, { -1 } }, { "scie", ONDE_SCIE, 4, 100, 2, 2, "VOLUME", "SAW", "1/2", 1.1, { ONDE_TRI, 7, 40 } },
        { "rampe", ONDE_RAMPE, 7, 60, 3, 1, "FM", "RAMP", "1/16", 5.7, { -1 } }, { "hasard", ONDE_HASARD, 7, 60, -1, 1, "PAN", "RANDOM", "1/16", 4.25, { -1 } },
        { "derive", ONDE_DERIVE, 6, 70, 0, 2, "PITCH", "DRIFT", "1/8", 7, { -1 } }, { "pompe", ONDE_POMPE, 5, 100, 2, 1, "VOLUME", "PUMP", "1/4", 2.5, { ONDE_DERIVE, 8, 30 } },
        { "rien", ONDE_SINUS, 3, 0, -1, 2, "NOTHING", "TRI", "0.1 HZ", 1.1, { -1 } }, { "lent", ONDE_SINUS, 0, 100, 1, 1, "FILTER", "SINE", "4 BARS", 60, { -1 } },
        { "vite", ONDE_TRI, 8, 100, 1, 1, "FILTER", "TRI", "1/32", 1.1, { ONDE_SINUS, 7, 60 } } };
    static const uint8_t DOSES[101] = { [22] = 22, [70] = 70, [50] = 50, [100] = 127, [60] = 60, [40] = 40, [30] = 30 };      // 100 dans la maquette : 127
    for (int i = 0; i < N(L); i++)
    {
        silence(); bateau_t Q = { .ici = onde_de(L[i].forme, L[i].rang, DOSES[L[i].dose], L[i].place), .deux = L[i].autre[0] >= 0, .numero = L[i].lfo, .vers = L[i].vers };
        if (Q.deux) Q.autre = onde_de(L[i].autre[0], L[i].autre[1], DOSES[L[i].autre[2]], L[i].place);
        M.position = (uint32_t)(L[i].place * 256 + 0.5); char dose[8]; nombre(dose, L[i].dose, false);
        const etat_t E = { .actif = L[i].actif, .piste = 0, .plus = &Q, .dits = { L[i].forme_dite, L[i].vitesse, dose } };
        char nom[48]; snprintf(nom, sizeof nom, "env-bateau-%s", L[i].nom); poser(dessin_bateau, nom, &E);
    }
}
static void phares(void)
{
    static const struct { const char *nom; int16_t v[4]; int8_t actif; const char *piste, *dit; double place; int force; } L[] = {
        { "repos", { 0, 64, 60, 60 }, -1, "BASS", 0, 16.7, 172 }, { "gauche", { -64, 92, 0, 58 }, 0, "ARP", "L64", 16.7, 172 }, { "droite", { 40, 127, 127, 127 }, 2, "MELODY", "127", 16.7, 172 },
        { "face", { 0, 127, 90, 40 }, 1, "CHORDS", "127", 16.7, 172 }, { "rien", { 0, 0, 0, 0 }, 3, "ARP", "0", 16.7, 172 }, { "joue", { 20, 40, 100, 80 }, -1, "BASS", 0, 18.9, 243 }, { "etroit", { -20, 6, 80, 100 }, 1, "BASS", "6", 16.7, 172 } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); M.position = (uint32_t)(L[i].place * 256); M.niveau[1] = (uint8_t)L[i].force;
        etat_t E = { .actif = L[i].actif, .piste = 1, .nom = L[i].piste }; memcpy(E.v, L[i].v, sizeof E.v); if (L[i].actif >= 0) E.dits[L[i].actif] = L[i].dit;
        char nom[48]; snprintf(nom, sizeof nom, "env-phare-%s", L[i].nom); poser(dessin_phare, nom, &E);
    }
}

// La vitesse d'un LFO dite en rang : 1/16 (un tour par pas) est le septième
static void rangs(void)
{
    verifier(rang_lfo(65536) == 7 * 256 && rang_lfo(131072) == 8 * 256 && rang_lfo(65536 / 128) == 0 && rang_lfo(65536 / 8) == 4 * 256, "les rangs");
    int faux = 0; for (int p = 1; p < 200000; p = p * 11 / 10 + 1) faux += abs(rang_lfo((uint32_t)p) - (int)borne((int)(256 * (7 + log2(p / 65536.0))), 0, 2048)) > 3; verifier(!faux, "un rang s'écarte");
}

// N'importe quel état, à n'importe quel instant : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la
// même image.
static enveloppe_t une_enveloppe(void) { return (enveloppe_t){ (uint8_t)au(0, 127), (uint8_t)au(0, 127), (uint8_t)au(0, 127), (uint8_t)au(0, 127), (uint8_t)(au(0, 1) ? au(0, 127) : 0), (int8_t)(au(0, 2) ? au(-64, 63) : 0) }; }
static onde_lfo_t une_onde(void)
{
    onde_lfo_t O = { .forme = (uint8_t)au(0, 7), .rang = (int16_t)au(0, 2048), .dose = (uint8_t)au(0, 127), .fondu = (uint16_t)(au(0, 1) ? 256 : au(0, 256)), .phase = au(0, (1 << 20) - 1) };
    for (int k = 0; k < TIRAGES; k++) O.tirages[k] = (int16_t)au(-16384, 16384);
    return O;
}
static void hasards(int tours)
{
    static dessin_t *const TOUS[3] = { dessin_montagnes, dessin_bateau, dessin_phare };
    static const char *const MOTS[6] = { "", "A", "OFF", "10S", "+24", "20.0 HZ" };
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 3; silence();
        for (int k = 0; k < 4; k++) M.note[k] = (note_jouee_t){ .age = au(0, 3) ? au(0, 25000) : JAMAIS, .force = (uint8_t)au(1, 127), .longueur = (uint8_t)au(1, 64), .tenue = au(0, 1) };
        for (int k = 0; k < 5; k++) M.niveau[k] = (uint8_t)au(0, 255);
        M.position = (uint32_t)au(0, 1 << 20);
        montagnes_t A = { .ici = une_enveloppe(), .autres = { une_enveloppe(), une_enveloppe() }, .nb = (uint8_t)au(0, 2), .tout = au(0, 1), .arret = au(0, 1), .tempo = (uint16_t)au(400, 2400), .lachee = au(0, 1) ? -1 : au(0, 25000) };
        for (int k = 0; k < 4; k++) A.noms[k] = RANGEE[A.tout][k];
        const bateau_t B = { .ici = une_onde(), .autre = une_onde(), .deux = au(0, 1), .arret = au(0, 1), .numero = (uint8_t)au(1, 2), .vers = MOTS[au(0, 5)] };
        const phare_t C = { .arret = au(0, 1) };
        const etat_t E = { .v = { (int16_t)au(-64, 63), (int16_t)au(0, 127), (int16_t)au(0, 127), (int16_t)au(0, 127) }, .dits = { MOTS[au(0, 5)], MOTS[au(0, 5)], MOTS[au(0, 5)], MOTS[au(0, 5)] }, .actif = (int8_t)au(-1, 3), .piste = (int8_t)au(0, 3),
                           .nom = "MELODY", .plus = d == 0 ? (const void *)&A : d == 1 ? (const void *)&B : (const void *)&C };
        const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); TOUS[d](&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        effacer(); TOUS[d](&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    montagnes(); bateaux(); phares(); rangs(); hasards(argc > 1 ? atoi(argv[1]) : 3000); return bilan();
}
