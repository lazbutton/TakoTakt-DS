// L'essai des dessins de la page Accords : les planches de references-accords.mjs redessinées en C, puis des états au hasard sous
// l'œil des vérificateurs du compilateur.  ./planche_accords [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/accords.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }

// Les sortes de la maquette (flute.js) et leurs demi-tons ; la fin du nom comme la page l'écrit.
static const struct { const char *grand, *reste; uint8_t iv[5], nb; } SORTES[] = {
    { "", "MAJ", { 0, 4, 7 }, 3 }, { "m", "", { 0, 3, 7 }, 3 }, { "", "7", { 0, 4, 7, 10 }, 4 }, { "", "MAJ7", { 0, 4, 7, 11 }, 4 }, { "m", "7", { 0, 3, 7, 10 }, 4 }, { "", "DIM", { 0, 3, 6 }, 3 },
    { "", "AUG", { 0, 4, 8 }, 3 }, { "", "SUS2", { 0, 2, 7 }, 3 }, { "", "SUS4", { 0, 5, 7 }, 3 }, { "", "6", { 0, 4, 7, 9 }, 4 }, { "", "ADD9", { 0, 4, 7, 14 }, 4 }, { "", "9", { 0, 4, 7, 10, 14 }, 5 } };
static const char *const NOTES[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
static uint32_t tuyaux(int fond, int sorte, int inv) { uint32_t m = 0; for (int i = 0; i < SORTES[sorte].nb; i++) m |= 1u << (fond + SORTES[sorte].iv[i] + (i < inv ? 12 : 0)); return m; }
// La flûte d'une planche : v, ce qu'on règle, le temps (en pas) ; les coups de references-accords.mjs.
static flute_t flute_de(const int16_t v[4], int actif, double pas, int autre_fond, int autre_sorte, int autre_inv, bool muette)
{
    flute_t F = { .choisi = tuyaux(v[1], v[2], v[3]), .fond = NOTES[v[1]], .grand = SORTES[v[2]].grand, .reste = SORTES[v[2]].reste, .age = JAMAIS };
    F.joue = autre_fond < 0 ? F.choisi : tuyaux(autre_fond, autre_sorte, autre_inv); F.clairs = F.choisi;
    if (actif == 1) for (int k = 0; k < TUYAUX; k++) if (k % 12 != v[1]) F.clairs &= ~(1u << k);
    if (actif == 3 && v[3]) { F.clairs = 0; for (int k = TUYAUX - 1, n = v[3]; k >= 0 && n; k--) if (F.choisi >> k & 1) F.clairs |= 1u << k, n--; }
    if (!muette)
    {
        static const struct { int pas, force; } C[] = { { 0, 127 }, { 6, 76 }, { 10, 102 } };
        const int32_t m = (int32_t)(pas * 256) % PAS(16);
        for (int i = 0; i < N(C); i++) { const int32_t a = (m - PAS(C[i].pas) + PAS(16)) % PAS(16); if (a < F.age) F.age = a, F.force = (uint8_t)C[i].force; }
    }
    return F;
}
static void flute(void)
{
    static const struct { const char *nom; int16_t v[4]; int8_t actif; double pas; int af, as, ai; bool muette; } L[] = {
        { "flute-repos", { 1, 11, 3, 0 }, -1, 0, -1 }, { "flute-souffle", { 2, 6, 4, 1 }, -1, 7.5, -1 }, { "flute-racine", { 1, 11, 3, 0 }, 1, 2, -1 }, { "flute-sorte", { 3, 1, 10, 2 }, 2, 6, -1 }, { "flute-renverse", { 16, 4, 4, 2 }, 3, 11, -1 },
        { "flute-muette", { 1, 0, 0, 0 }, -1, 0, -1, 0, 0, true }, { "flute-autre", { 1, 11, 3, 0 }, -1, 17, 6, 1, 1 }, { "flute-loin", { 4, 11, 11, 3 }, -1, 3, -1 } };
    for (int i = 0; i < N(L); i++)
    {
        const flute_t F = flute_de(L[i].v, L[i].actif, L[i].pas, L[i].af, L[i].as, L[i].ai, L[i].muette);
        etat_t E = { .actif = L[i].actif, .piste = 0, .plus = &F }; memcpy(E.v, L[i].v, sizeof E.v); poser(dessin_flute, L[i].nom, &E);
    }
}
static void poteau(void)
{
    static const struct { const char *nom; poteau_t P; bool elle; } L[] = {
        { "poteau-repos", { "BMAJ7", "I", { { "E", "IV" }, { "F#", "V" }, { "G#m", "VI" } }, 3, -1, PAS(2) }, true }, { "poteau-vient", { "G#m7", "VI", { { "E", "IV" }, { "F#", "V" }, { "G#m", "VI" } }, 3, 1, PAS(4) } },
        { "poteau-bat", { "C#", "II", { { "F#", "V" }, { "A#DIM", "VII" }, { "B", "I" } }, 3, 2, PAS(5.5) } }, { "poteau-hors", { "A", "", { { "B", "I" }, { "E", "IV" }, { "F#", "V" } }, 3, 0, PAS(2) }, true } };
    for (int i = 0; i < N(L); i++) { const etat_t E = { .actif = -1, .piste = 0, .cachette = L[i].elle ? 255 : 0, .plus = &L[i].P }; poser(dessin_poteau, L[i].nom, &E); }
}

// N'importe quel état : rien ne sort de la place du dessin, et deux fois le même font la même image.
static void hasards(int tours)
{
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    static const char *const RESTES[] = { "MAJ", "7", "MAJ7", "7B5", "DIM7", "7SUS4", "ADD9", "" }, *const NOMS[] = { "C", "F#m", "BMAJ7", "G#m7B5", "A#DIM7", "C#mMAJ7/D#", "D#AUG" };
    for (int i = 0; i < tours; i++)
    {
        const bool quelle = au(0, 1);
        const flute_t F = { (uint32_t)au(0, 0x7fffff) * au(1, 200) & 0x7fffffff, (uint32_t)au(0, 0x7fffff) & 0x7fffffff, (uint32_t)au(0, 0x7fffff), NOTES[au(0, 11)], au(0, 1) ? "m" : "", RESTES[au(0, 7)], au(0, 1) ? "OCT 6" : NULL, au(0, 3) ? au(0, 4000) : JAMAIS, (uint8_t)au(0, 127) };
        poteau_t P = { NOMS[au(0, 6)], au(0, 3) ? "VII" : "", { { 0 } }, (uint8_t)au(0, 4), (int8_t)au(-1, 3), au(0, 3) ? au(0, PAS(64)) : -1 };
        for (int k = 0; k < FLECHES; k++) P.suites[k].nom = NOMS[au(0, 6)], P.suites[k].degre = au(0, 4) ? "III" : "";
        const etat_t E = { .v = { (int16_t)au(1, 16), (int16_t)au(0, 11), 0, (int16_t)au(0, 3) }, .actif = (int8_t)au(-1, 3), .piste = 0, .cachette = au(0, 1) ? 255 : 0, .plus = quelle ? (const void *)&F : (const void *)&P };
        dessin_t *const d = quelle ? dessin_flute : dessin_poteau; const vue_t V = vue_dessin(HAUT, 4, 18);
        effacer(); d(&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) if ((x < 4 || x >= 252 || y < 18 || y >= 142) && ecran_image[HAUT][y][x]) dehors++;
        effacer(); d(&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état fait deux images");
}

int main(int argc, char **argv)
{
    memset(&M, 0, sizeof M); for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
    GRAINE = argc > 2 ? (uint32_t)atoi(argv[2]) : 1;
    flute(); poteau(); hasards(argc > 1 ? atoi(argv[1]) : 3000);
    return bilan();
}
