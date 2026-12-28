// L'essai des dessins de Réglages › MIDI, Réseaux, Groupe : les planches de references-midi.mjs redessinées en C, puis des états au hasard
// sous l'œil des vérificateurs du compilateur.  ./planche_midi [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/reseaux.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }

static void ficelle(void)
{
    static const struct { const char *nom; int16_t lien; fil_t f; } L[] = { { "ficelle-seule", 0, { PAS(20), 0, "NO MAC" } }, { "ficelle-demi", 1, { 0, 0, "OPEN ATELIER" } }, { "ficelle-vibre", 2, { 0, 256, NULL } } };
    for (int i = 0; i < N(L); i++) { const etat_t E = { .v = { L[i].lien }, .actif = -1, .plus = &L[i].f }; poser(dessin_ficelle, L[i].nom, &E); }
}
static void coquillages(void)
{
    static const struct { const char *nom; bool elle; plage_t q; } L[] = {
        { "coquillages-choisi", true, { PAS(9), { { 3, true }, { 2, false }, { 1, true } }, 3, 1, -1, false, false, "STUDIO", "LOCKED" } }, { "coquillages-rejoint", false, { PAS(6.5), { { 1, false }, { 3, false }, { 2, true }, { 3, true } }, 4, -1, 1, false, false, "STUDIO", "JOINED" } },
        { "coquillages-cherche", false, { PAS(13), { { 3, true }, { 2, false }, { 1, true } }, 3, -1, -1, true, false, "WI-FI", "SEARCHING" } }, { "coquillages-monte", false, { PAS(4), { { 3, true }, { 2, false }, { 1, true } }, 3, -1, -1, true, false, "WI-FI", "SEARCHING" } },
        { "coquillages-eteint", true, { 0, { { 0 } }, 0, -1, -1, false, true, "WI-FI", "OFF" } }, { "coquillages-rien", true, { PAS(2), { { 0 } }, 0, -1, -1, false, false, "WI-FI", "NONE FOUND" } },
        { "coquillages-quatre", true, { PAS(3), { { 1, false }, { 2, true }, { 3, false }, { 1, true } }, 4, -1, -1, false, false, "WI-FI", "4 FOUND" } } };
    for (int i = 0; i < N(L); i++) { const etat_t E = { .actif = -1, .cachette = L[i].elle ? 255 : 0, .plus = &L[i].q }; poser(dessin_coquillages, L[i].nom, &E); }
}
static void canetons(void)
{
    static const struct { const char *nom; bool elle; file_t q; } L[] = {
        { "canetons-seul", true, { PAS(1), SEUL, 0, false, "ALONE", NULL } }, { "canetons-mene", false, { PAS(5), MENE, 4, false, "LEAD", "5 PLAYERS · VIA BOX" } }, { "canetons-suit", true, { PAS(2.6), SUIT, 3, false, "FOLLOW", "4 PLAYERS" } },
        { "canetons-miroir", false, { PAS(3), REFLET, 1, false, "MIRROR", "2 PLAYERS · VIA BOX" } }, { "canetons-miroir-deux", false, { PAS(9), REFLET, 3, false, "MIRROR", "4 PLAYERS" } },
        { "canetons-attend", true, { PAS(7), MENE, 2, true, "LEAD", "SEARCHING" } }, { "canetons-perdu", false, { PAS(12), SUIT, 3, true, "FOLLOW", "SEARCHING" } } };
    for (int i = 0; i < N(L); i++) { const etat_t E = { .actif = -1, .cachette = L[i].elle ? 255 : 0, .plus = &L[i].q }; poser(dessin_canetons, L[i].nom, &E); }
}

// N'importe quel état : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[3] = { dessin_ficelle, dessin_coquillages, dessin_canetons }; static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    static const char *const MOTS[] = { "NO MAC", "LE RESEAU DE LA CUISINE DE LAZ 24", "W", "BOX-MAISON-5GHZ", "", "SANS REPONSE" };
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 3; const uint32_t t = (uint32_t)au(0, 1 << 22) * (uint32_t)au(1, 900); const char *a = MOTS[au(0, 5)], *b = MOTS[au(0, 5)];
        const fil_t F = { t, (int16_t)(au(0, 1) ? au(-256, 256) : 0), au(0, 2) ? a : NULL };
        plage_t P = { .temps = t, .nb = (uint8_t)au(0, 4), .choisi = (int8_t)au(-1, 3), .rejoint = (int8_t)au(-1, 3), .cherche = au(0, 1), .eteint = au(0, 1), .titre = a, .dit = b }; for (int k = 0; k < 4; k++) P.C[k] = (coquillage_t){ (uint8_t)au(0, 5), au(0, 1) };
        const file_t Q = { t, (uint8_t)au(0, 3), (uint8_t)au(0, 15), au(0, 1), d == 2 && i % 2 ? "MIRROR" : "FOLLOW", au(0, 3) ? b : NULL };
        const etat_t E = { .v = { (int16_t)au(0, 2) }, .actif = -1, .cachette = (uint8_t)au(0, 255), .plus = d == 0 ? (const void *)&F : d == 1 ? (const void *)&P : &Q };
        const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); TOUS[d](&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        effacer(); TOUS[d](&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    ficelle(); coquillages(); canetons(); hasards(argc > 1 ? atoi(argv[1]) : 1500); return bilan();
}
