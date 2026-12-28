// L'essai des dessins de la fiche P22 (le ciel, le cactus, le piano) : les planches de references-sons.mjs redessinées en C, puis des
// états au hasard sous l'œil des vérificateurs du compilateur.  ./planche_sons [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/dessins.h"
#include "../source/dessins/piano.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }
static void silence(void) { memset(&M, 0, sizeof M); for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS; }

static void ciel(void)
{   // place : en pas ; la note de la piste est celle du morceau de démonstration à cet endroit (âge, force)
    static const struct { const char *nom, *son, *dit; int16_t figure, rang, combien; int32_t place, age; uint8_t force; bool elle; } L[] = {
        { "ciel-nappes", "Pad chaud", 0, 0, 0, 11, PAS(2.8), PAS(2.8), 114, true }, { "ciel-basses", "Sub glissé", 0, 1, 5, 11, PAS(7), PAS(1), 89, false },
        { "ciel-claviers", "Orgue", 0, 2, 11, 12, PAS(10), PAS(0), 102, true }, { "ciel-solos", "8 bits", 0, 3, 12, 13, PAS(12), PAS(2), 102, false },
        { "ciel-cloches", "Bol", 0, 4, 5, 6, PAS(17), PAS(1), 114, true }, { "ciel-percus", "Cloche vache", 0, 5, 7, 8, PAS(25), PAS(9), 114, true },
        { "ciel-bruits", "Pluie fine", 0, 6, 1, 4, PAS(33), PAS(1), 114, false }, { "ciel-carte", "AURORA", "CARD", 3, 0, 8, PAS(3), PAS(3), 114, true },
        { "ciel-textures", "Long ah", 0, 7, 3, 12, PAS(5), PAS(5), 114, true }, { "ciel-voix", "Voix", 0, 8, 2, 10, PAS(1), PAS(1), 114, true } };
    for (int i = 0; i < N(L); i++)
    {
        silence();
        M.position = (uint32_t)L[i].place;
        M.note[0].age = L[i].age;
        M.note[0].force = L[i].force;
        const etat_t E = { .v = { L[i].figure, L[i].rang, L[i].combien }, .dits = { L[i].dit }, .actif = -1, .piste = 0, .cachette = L[i].elle ? 255 : 0, .nom = L[i].son };
        poser(dessin_ciel, L[i].nom, &E);
    }
}
static void cactus(void)
{
    static const struct { const char *nom, *gros, *petit; int16_t joue; int32_t place; } L[] = {
        { "cactus-vide", "NO SOUND", "MAKE ONE IN THE LAB", 0, 0 }, { "cactus-absente", "NO CARD", "PUT IT BACK", 1, PAS(44) },
        { "cactus-boule", "NO SOUND", "MAKE ONE IN THE LAB", 1, PAS(70) }, { "cactus-bord", "NO SOUND", "MAKE ONE IN THE LAB", 1, PAS(60) } };
    for (int i = 0; i < N(L); i++)
    {
        silence();
        M.position = (uint32_t)L[i].place;
        const etat_t E = { .v = { L[i].joue }, .dits = { L[i].petit }, .actif = -1, .piste = -1, .nom = L[i].gros };
        poser(dessin_cactus, L[i].nom, &E);
    }
}
static void piano(void)
{
    static const struct { const char *nom; piano_t K; int32_t place, age; uint8_t force; } L[] = {
        { "piano-tenue", { 1, 1, { 50 } }, PAS(0.4667), PAS(0.4667), 114 }, { "piano-repos", { 2, 0, { 66, 69 } }, PAS(9), PAS(9), 51 },
        { "piano-accord", { 4, 15, { 57, 61, 64, 69 } }, PAS(0.3), PAS(0.3), 102 }, { "piano-noires", { 2, 3, { 61, 70 } }, PAS(5), PAS(5), 114 },
        { "piano-coup", { 2, 3, { 62, 65 } }, PAS(0), PAS(0), 127 } };
    for (int i = 0; i < N(L); i++)
    {
        silence();
        M.position = (uint32_t)L[i].place;
        M.note[0].age = L[i].age;
        M.note[0].force = L[i].force;
        const etat_t E = { .dits = { "CHORDS" }, .actif = -1, .piste = 0, .nom = "FLUTE", .plus = &L[i].K };
        poser(dessin_piano, L[i].nom, &E);
    }
}

// N'importe quel état : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[3] = { dessin_ciel, dessin_cactus, dessin_piano };
    static const char *const SIGNES[] = { "a", "Z", " ", "é", "É", "_", "@", "0", "7", "'", "-", "ç", "%", "j", "W", "m" };
    static uint8_t avant[192][256];
    int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 3;
        char nom[80] = "", dit[24] = "";
        const int longs = au(0, 23);
        for (int k = 0; k < longs && strlen(nom) < 40; k++)
            strcat(nom, SIGNES[au(0, N(SIGNES) - 1)]);
        for (int k = 0, m = au(0, 9); k < m && strlen(dit) < 18; k++)
            strcat(dit, SIGNES[au(0, N(SIGNES) - 1)]);
        piano_t K = { .nb = (uint8_t)au(0, PIANO_NOTES), .tenues = (uint8_t)au(0, 255) };
        for (int k = 0; k < PIANO_NOTES; k++)
            K.n[k] = (uint8_t)au(0, 127);
        silence();
        M.position = (uint32_t)au(0, 1 << 20) * (uint32_t)au(1, 4000);
        for (int k = 0; k < 4; k++)
            M.note[k] = (note_jouee_t){ .age = au(0, 1) ? au(0, PAS(20)) : JAMAIS, .note = (uint8_t)au(0, 127), .force = (uint8_t)au(0, 127) };
        const etat_t E = { .v = { (int16_t)au(-2, d == 0 ? 9 : 2), (int16_t)au(-1, 200), (int16_t)au(-1, 200), 0 }, .dits = { au(0, 1) ? dit : 0 }, .actif = -1,
                           .piste = (int8_t)au(-1, 4), .cachette = (uint8_t)au(0, 255), .nom = nom, .plus = &K };
        effacer();
        const vue_t V = vue_dessin(HAUT, 4, 18);
        TOUS[d](&V, &E, &M);
        memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++)
            for (int x = 0; x < 256; x++)
                dehors += (x < 4 || x > 251 || y < 18 || y > 141) && ecran_image[HAUT][y][x];
        effacer();
        TOUS[d](&V, &E, &M);
        autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "les dessins restent dans leur place");
    verifier(!autres, "le même état fait la même image");
}

int main(int argc, char **argv)
{
    GRAINE = argc > 2 ? (uint32_t)atoi(argv[2]) : 1;
    ciel();
    cactus();
    piano();
    hasards(argc > 1 ? atoi(argv[1]) : 600);
    return bilan();
}
