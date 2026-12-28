// L'essai du ruban et du kaléidoscope : les planches de references-tenir.mjs redessinées en C, puis n'importe quels gestes sous l'œil des
// vérificateurs du compilateur.  ./planche_tenir [tours] [graine]
#include <math.h>
#include <stdlib.h>
#include "../source/dessins/tenus.h"
#include "../source/dessins/kaleidoscope.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const etat_t *E) { const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); dessin(&V, E, &M); }

// Le morceau de la maquette (musique.js) à cet instant : le niveau de la batterie, le dernier kick, les notes de la mélodie.
static const uint8_t RYTHME[8][17] = { "9...9...9...9...", "....9.......9...", "..7...7...7...7.", "..........7.....", "............8...", "..............67", "...6..5....6....", "5...5...5...5..." };
static void maquette(double p)
{
    static const double BAISSE[8] = { 0.55, 0.7, 1.6, 0.8, 0.9, 0.9, 1.2, 1 }, FORT[8] = { 1, 0.8, 0.4, 0.45, 0.7, 0.6, 0.4, 0.35 }; double haut = 0; memset(&M, 0, sizeof M);
    for (int f = 0; f < 8; f++) for (int s = 0, v = 0; s < 16; s++) if (RYTHME[f][s] != '.')
    {   // (le dernier coup avant p)
        double age = 1e9, force = 0; for (int k = 0; k < 16; k++) if (RYTHME[f][k] != '.') { const double a = fmod(p - k + 160, 16); if (a < age) { age = a; force = (RYTHME[f][k] - '0') / 9.0; } }
        if (!v++) { haut = fmax(haut, force * exp(-age * BAISSE[f]) * FORT[f]); if (!f) M.coup[0].age = (int32_t)(age * 256); }
    }
    M.niveau[4] = (uint8_t)(fmin(haut, 1) * 255); M.position = (uint32_t)(p * 256); for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
}

static void rubans(void)
{
    static const struct { const char *nom; tenus_t q; double p; bool elle; } L[] = {
        { "tenus-repos", { { 0 } }, 0.3, true }, { "tenus-filtre", { { true }, 128, 179 }, 6.6 }, { "tenus-sombre", { { true }, -256, -256 }, 21.4 }, { "tenus-coupure", { { false, true } }, 4.2 }, { "tenus-roulement", { { false, false, true } }, 9.7 },
        { "tenus-echo", { { false, false, false, true } }, 13.1 }, { "tenus-tout", { { true, true, true, true }, -179, -154 }, 7.5 }, { "tenus-dort", { { false, true, true } }, 2.8, true } };
    for (int i = 0; i < N(L); i++) { maquette(L[i].p); poser(dessin_tenus, &(etat_t){ .actif = -1, .piste = -1, .cachette = L[i].elle ? 255 : 0, .plus = &L[i].q }); planche(L[i].nom, MOYEN_DESSIN); }
    static const struct { const char *nom; tenus_t q; } R[] = { { "tenus-regarder-coupure", { .tenu = { false, true }, .temps = 3 } }, { "tenus-regarder-retour", { .retour = true, .temps = 2 } }, { "tenus-regarder-scene", { .tenu = { true, false, true }, .x = 200, .y = 256, .attend = "CHORUS IN 3 BARS" } }, { "tenus-regarder-tout", { .tenu = { true, true, true, true }, .x = -256, .y = 100, .temps = 1, .attend = "MONTAGNE IN 1 BEAT" } } };
    for (int i = 0; i < N(R); i++) { char f[64]; maquette(6.6); poser(dessin_tenus, &(etat_t){ .actif = -1, .piste = -1, .plus = &R[i].q }); image_t I = image_ecran(&ecran_image[HAUT][0][0], 0); snprintf(f, sizeof f, "captures/%s.png", R[i].nom); image_ecrire(&I, f); free(I.o); }
}

// La table SHAPES de la maquette à la place q : un sinus, une scie, un carré, un triangle
static void formes(onde_table_t *T, double q)
{
    for (int i = 0; i < ONDE_POINTS; i++)
    {
        const double u = i / 32.0, S[4] = { cos(M_PI * u), 1 - 2 * u, fmax(-1, fmin(1, (0.5 - u) * 12)), 1 - 4 * fabs(u - 0.5) }, k = fmin(2.999, q * 3); const int c = (int)k; T->onde[i] = (int16_t)(12000 * (S[c] + (S[c + 1] - S[c]) * (k - c)));
    }
}
static void rosaces(void)
{   // (la rosace de la maquette respire avec sa mélodie, relevée dans musique.js à ces instants : âge, longueur, force)
    static const struct { const char *nom, *piste; int16_t place; double p; note_jouee_t n; } L[] = { { "kaleidoscope-milieu", "CHORDS", 50, 3.5, { .age = PAS(3.5), .force = 114, .longueur = 3 } }, { "kaleidoscope-debut", "BASS", 0, 0.2, { .age = PAS(0.2), .force = 114, .longueur = 3, .tenue = true } },
        { "kaleidoscope-fin", "MELODY", 100, 9, { .age = PAS(2), .force = 102, .longueur = 3, .tenue = true } }, { "kaleidoscope-demo", "ARP", 78, 87, { .force = 102, .longueur = 3, .tenue = true } } };
    for (int i = 0; i < N(L); i++)
    {
        onde_table_t T; formes(&T, L[i].place / 100.0); maquette(L[i].p); M.note[3] = L[i].n;
        poser(dessin_kaleidoscope, &(etat_t){ .v = { 0, L[i].place }, .actif = 1, .piste = 3, .nom = L[i].piste, .plus = &T }); planche(L[i].nom, MOYEN_DESSIN);
    }
}

static void hasards(int tours)
{
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const tenus_t Q = { .tenu = { au(0, 1), au(0, 1), au(0, 1), au(0, 1) }, .x = (int16_t)au(-256, 256), .y = (int16_t)au(-256, 256), .retour = au(0, 1), .temps = (uint8_t)au(0, 4), .attend = au(0, 1) ? "MONTAGNEWW IN 64 BARS" : NULL, .arret = au(0, 1) };
        onde_table_t T; const int sorte = au(0, 3); for (int k = 0; k < ONDE_POINTS; k++) T.onde[k] = (int16_t)(sorte == 0 ? 0 : sorte == 1 ? 32767 - 65535 * (k & 1) : au(-32768, 32767));
        M.position = (uint32_t)au(0, 1 << 24) * 200; M.niveau[4] = (uint8_t)au(0, 255); for (int k = 0; k < 4; k++) M.note[k] = (note_jouee_t){ .age = au(0, 2) ? au(0, 9000) : JAMAIS, .force = (uint8_t)au(0, 127), .longueur = (uint8_t)au(0, 64), .tenue = au(0, 1) }; M.coup[0].age = au(0, 2) ? au(0, 9000) : JAMAIS;
        const bool ruban = i & 1; const etat_t E = { .v = { (int16_t)au(0, 1), (int16_t)au(0, 100) }, .actif = 1, .piste = (int8_t)au(-1, 3), .cachette = au(0, 1) ? 255 : 0, .nom = "CHORDS", .plus = ruban ? (const void *)&Q : &T }; dessin_t *D = ruban ? dessin_tenus : dessin_kaleidoscope;
        poser(D, &E); memcpy(avant, ecran_image[HAUT], sizeof avant); for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        poser(D, &E); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    rubans(); rosaces(); hasards(argc > 1 ? atoi(argv[1]) : 3000); return bilan();
}
