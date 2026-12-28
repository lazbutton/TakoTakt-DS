// L'essai des dessins de la page Pas : les planches de references-pas.mjs redessinées en C, puis des motifs au hasard sous l'œil des
// vérificateurs du compilateur.  ./pas [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/pas.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }
static void silence(void) { memset(&M, 0, sizeof M); for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS; }

static void tulipes(void)
{
    static const coup_pas_t T[] = { { 0, 0, 114, 2, 100 }, { 3, 0, 70, 1, 100 }, { 4, 0, 100, 1, 100 }, { 6, 0, 95, 1, 60 }, { 8, 0, 110, 3, 100 }, { 13, 0, 20, 1, 0 } };
    static const struct { const char *nom; int16_t v[4]; int8_t actif; int32_t place; uint8_t mesure, mesures; } L[] = {
        { "tulipes-repos", { 9, 110, 3, 100 }, -1, -1, 1, 1 }, { "tulipes-chance", { 7, 95, 1, 60 }, 3, PAS(6.6), 1, 2 }, { "tulipes-joue", { 1, 114, 2, 100 }, 1, PAS(19.2), 2, 4 }, { "tulipes-vide", { 12, 60, 1, 100 }, 2, PAS(8.3), 1, 1 } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); M.note[0].age = PAS(0.6);          // le pas 7, qui a six chances sur dix, a joué
        const motif_pas_t Q = { .place = L[i].place, .longueur = (uint8_t)(16 * L[i].mesures), .mesure = L[i].mesure, .mesures = L[i].mesures, .nb = N(T), .coups = T };
        etat_t E = { .actif = L[i].actif, .piste = 0, .cachette = i ? 0 : 255, .plus = &Q }; memcpy(E.v, L[i].v, sizeof E.v); poser(dessin_tulipes, L[i].nom, &E);
    }
}
static void oiseaux(void)
{
    static const coup_pas_t A[] = { { 0, 94, 100, 1, 100 }, { 2, 90, 60, 3, 100 }, { 5, 88, 25, 1, 100 }, { 6, 93, 127, 2, 100 }, { 9, 92, 80, 1, 100 }, { 12, 85, 90, 4, 100 }, { 15, 95, 45, 1, 100 } }, B[] = { { 0, 47, 100, 2, 100 }, { 4, 78, 100, 1, 100 }, { 10, 60, 60, 1, 100 } };
    static const struct { const char *nom; const coup_pas_t *q; uint8_t nb; int16_t v[4]; const char *note; int8_t actif; int32_t place; uint8_t mesure, mesures; } L[] = {
        { "oiseaux-repos", A, N(A), { 7, 93, 2, 127 }, "A5", -1, -1, 1, 1 }, { "oiseaux-joue", A, N(A), { 13, 85, 4, 90 }, "C#5", 2, PAS(25.4), 2, 4 }, { "oiseaux-note", A, N(A), { 10, 92, 1, 80 }, "G#5", 1, PAS(2.5), 1, 1 },
        { "oiseaux-loin", B, N(B), { 5, 78, 1, 100 }, "F#4", -1, -1, 1, 1 }, { "oiseaux-vide", B, N(B), { 8, 47, 1, 100 }, "B1", 3, PAS(10.3), 1, 1 } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); const motif_pas_t Q = { .place = L[i].place, .longueur = (uint8_t)(16 * L[i].mesures), .mesure = L[i].mesure, .mesures = L[i].mesures, .gamme = 0xd5a, .nb = L[i].nb, .coups = L[i].q };
        etat_t E = { .dits = { 0, L[i].note }, .actif = L[i].actif, .piste = 3, .cachette = i == 3 ? 255 : 0, .plus = &Q }; memcpy(E.v, L[i].v, sizeof E.v); poser(dessin_oiseaux, L[i].nom, &E);
    }
}
static void grenouille(void)
{
    static const struct { const char *nom; int8_t ordre, etendue, actif, notes; int32_t place; } L[] = { { "grenouille-repos", 0, 2, -1, 4, PAS(3.5) }, { "grenouille-bas", 1, 3, 0, 3, PAS(6.2) }, { "grenouille-retour", 2, 2, 1, 5, PAS(13.9) }, { "grenouille-hasard", 3, 3, -1, 5, PAS(3.5) }, { "grenouille-trois", 0, 1, -1, 3, PAS(4.1) } };
    for (int i = 0; i < N(L); i++)
    {
        const int nb = L[i].notes * L[i].etendue, k = L[i].place / 256, u = L[i].place & 255; sauts_pas_t S = { .notes = (uint8_t)L[i].notes, .nb = (uint8_t)nb, .depuis = u, .dans = 256 - u };
        for (int j = 0; j < 4; j++) S.suite[j] = (int8_t)arpege_rang(L[i].ordre, nb, k + j);
        etat_t E = { .v = { L[i].ordre, L[i].etendue }, .actif = L[i].actif, .piste = 2, .plus = &S }; poser(dessin_grenouille, L[i].nom, &E);
    }
}
static void vague(void)
{
    static const eau_pas_t EAU = { .nom = "", .force = { { [0] = 127, [4] = 127, [8] = 127, [12] = 127 }, { [4] = 99, [7] = 42, [12] = 127 }, { [2] = 99, [3] = 28, [6] = 99, [10] = 99, [13] = 42, [14] = 99 } }, .frappes = { { [12] = 2 }, { [7] = 3 }, { [6] = 2, [14] = 3 } } };
    static const char *const FUTS[3] = { "KICK", "SNARE", "HAT" };
    static const struct { const char *nom; int16_t v[4]; int8_t actif; int32_t place; uint8_t mesure, mesures; } L[] = { { "vague-repos", { 5, 1, 100, 1 }, -1, -1, 1, 1 }, { "vague-joue", { 13, 0, 127, 2 }, 3, PAS(21.4), 2, 4 }, { "vague-vide", { 10, 2, 60, 1 }, 2, PAS(15.5), 1, 1 }, { "vague-faible", { 8, 1, 42, 3 }, -1, PAS(7), 1, 1 } };
    for (int i = 0; i < N(L); i++)
    {
        eau_pas_t Q = EAU; Q.place = L[i].place; Q.mesure = L[i].mesure; Q.mesures = L[i].mesures; Q.longueur = (uint8_t)(16 * Q.mesures); Q.nom = FUTS[L[i].v[1]];
        etat_t E = { .actif = L[i].actif, .piste = 4, .plus = &Q }; memcpy(E.v, L[i].v, sizeof E.v); poser(dessin_vague, L[i].nom, &E);
    }
}
static void escargot(void)
{
    static const coup_pas_t C[] = { { 0, 0, 127, 2, 100 }, { 3, 0, 76, 1, 100 }, { 6, 0, 100, 2, 100 }, { 8, 0, 127, 2, 100 }, { 11, 0, 90, 1, 100 }, { 14, 0, 115, 2, 100 }, { 17, 0, 60, 1, 100 }, { 20, 0, 100, 4, 100 }, { 31, 0, 127, 1, 100 }, { 40, 0, 90, 3, 100 }, { 63, 0, 100, 1, 100 } };
    static const struct { const char *nom; int16_t v[4]; int8_t actif; int32_t place; bool elle; } L[] = { { "escargot-repos", { 16, 0, 51, 0 }, -1, -1, true }, { "escargot-monte", { 48, 0, 58, 2 }, 3, PAS(13.3) }, { "escargot-long", { 64, 0, 75, -3 }, 0, PAS(20.8) }, { "escargot-court", { 4, 0, 50, 1 }, 2, PAS(2.2) }, { "escargot-cache", { 32, 0, 50, -2 }, -1, -1, true } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); const motif_pas_t Q = { .place = L[i].place, .longueur = (uint8_t)L[i].v[0], .nb = N(C), .coups = C };
        etat_t E = { .actif = L[i].actif, .piste = 1, .cachette = L[i].elle ? 255 : 0, .plus = &Q }; memcpy(E.v, L[i].v, sizeof E.v); poser(dessin_escargot, L[i].nom, &E);
    }
}

// N'importe quel motif, n'importe où : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[5] = { dessin_tulipes, dessin_oiseaux, dessin_grenouille, dessin_vague, dessin_escargot }; static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 5, mesures = au(1, 4), mesure = au(1, mesures), longs = au(0, 3) ? 16 * mesures : au(16 * mesures - 15, 16 * mesures); coup_pas_t C[64]; int nb = 0, plein = au(0, 10);
        for (int p = 0; p < (d == 4 ? longs : 16); p++) if (au(0, 10) < plein) C[nb++] = (coup_pas_t){ (uint8_t)p, (uint8_t)au(0, 127), (uint8_t)au(1, 127), (uint8_t)au(1, 16), (uint8_t)(au(0, 1) ? 100 : au(0, 100)) };
        const int32_t place = au(0, 4) ? au(0, longs * 256 - 1) : -1; for (int k = 0; k < 4; k++) M.note[k] = (note_jouee_t){ .age = au(0, 3) ? au(0, 4000) : JAMAIS, .force = 100 };
        const motif_pas_t Q = { place, (uint8_t)longs, (uint8_t)mesure, (uint8_t)mesures, au(0, 5) == 0, (uint16_t)(au(0, 3) ? 0xd5a : au(1, 4095)), (uint8_t)nb, C };
        eau_pas_t A = { place, (uint8_t)longs, (uint8_t)mesure, (uint8_t)mesures, (uint8_t)au(0, 7), "SNARE", { { 0 } }, { { 0 } } }; for (int f = 0; f < 3; f++) for (int s = 0; s < 16; s++) if (au(0, 10) < plein) { A.force[f][s] = (uint8_t)au(1, 127); A.frappes[f][s] = (uint8_t)au(0, 4); }
        sauts_pas_t S = { (uint8_t)au(0, 6), (uint8_t)au(0, 18), { (int8_t)au(0, 18), (int8_t)au(-1, 18), (int8_t)au(-1, 18), (int8_t)au(-1, 18) }, au(0, 3) ? au(0, 900) : JAMAIS, au(0, 3) ? au(0, 900) : JAMAIS };
        etat_t E = { .actif = (int8_t)au(-1, 3), .piste = (int8_t)(d == 0 ? 0 : d == 2 ? 2 : au(0, 1) ? 1 : 3), .cachette = au(0, 1) ? 255 : 0, .plus = d == 2 ? (const void *)&S : d == 3 ? (const void *)&A : &Q };
        const int16_t v[5][4] = { { (int16_t)au(1, 16), (int16_t)au(1, 127), (int16_t)au(1, 16), (int16_t)au(0, 100) }, { (int16_t)au(1, 16), (int16_t)au(0, 127), (int16_t)au(1, 16), (int16_t)au(1, 127) }, { (int16_t)au(0, 3), (int16_t)au(1, 3) }, { (int16_t)au(1, 16), (int16_t)au(0, 2), (int16_t)au(1, 127), (int16_t)au(1, 3) }, { (int16_t)longs, 0, (int16_t)au(50, 75), (int16_t)au(-3, 3) } }; memcpy(E.v, v[d], sizeof E.v);
        const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); TOUS[d](&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        effacer(); TOUS[d](&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    tulipes(); oiseaux(); grenouille(); vague(); escargot(); hasards(argc > 1 ? atoi(argv[1]) : 1500); return bilan();
}
