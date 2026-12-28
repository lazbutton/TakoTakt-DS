// L'essai de la grande roue : les planches de references-jouer.mjs redessinées en C, puis des sets au hasard sous l'œil des vérificateurs du
// compilateur ; la roue ne saute jamais.  ./planche_jouer [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/roue.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static const char *const SET[8] = { "INTRO", "VERSE", "CHORUS", "BRIDGE", "CHORUS", "OUTRO", "Tek", "Solo" };
static const char *const QUAND[3] = { "BAR", "4 BARS", "END" };
static void dessiner(const roue_t *Q, bool elle) { const vue_t V = vue_dessin(HAUT, 4, 18); const etat_t E = { .actif = -1, .piste = -1, .cachette = elle ? 255 : 0, .plus = Q }; effacer(); dessin_roue(&V, &E, &M); }
// L'ambre rendu au blanc, pour la maquette qui n'en met pas
static void blanchir(void) { for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) if ((ecran_image[HAUT][y][x] & 7) == AMBRE) ecran_image[HAUT][y][x] &= 0xf8; }

static void planches(void)
{
    static const struct { const char *nom; uint8_t nb, joue; int8_t suit; uint8_t quand, mesures; int32_t fait, depart, coup; bool elle; } L[] = {
        { "roue-repos", 6, 0, 1, 0, 8, 0, 0, 0, true }, { "roue-joue", 6, 2, 3, 1, 16, MESURES(9.3), 0, PAS(1.2) }, { "roue-huit", 8, 6, 7, 2, 4, MESURES(1.5), 0, PAS(0.4) }, { "roue-longue", 8, 7, 0, 2, 64, MESURES(40.6), 0, PAS(2.4) }, { "roue-deux", 2, 1, 0, 0, 1, 0, 0, 0, true },
        { "roue-mesure", 6, 1, 2, 0, 16, MESURES(5.6), 6, 0 }, { "roue-quatre", 6, 2, 3, 1, 16, MESURES(9.3), 12, 0 }, { "roue-fin", 8, 3, 4, 2, 8, MESURES(7.4), 8, 0 }, { "roue-loin", 6, 1, 5, 0, 16, MESURES(3.8), 4, 0 }, { "roue-encore", 6, 2, 2, 0, 8, MESURES(2.5), 3, 0 } };
    for (int i = 0; i < N(L); i++)
    {
        const bool attend = L[i].depart; const int32_t reste = attend ? MESURES(L[i].depart) - L[i].fait : 0; M.coup[0].age = L[i].coup;
        const roue_t Q = { .nb = L[i].nb, .joue = L[i].joue, .suit = L[i].suit, .mesures = L[i].mesures, .attend = attend, .fait = L[i].fait, .reste = reste, .titre = SET[L[i].joue], .compte = (int16_t)(attend ? (reste + 255) / 256 : L[i].fait / 256 + 1), .unite = attend ? "BARS" : NULL, .ambre = attend, .suite = SET[L[i].suit], .quand = QUAND[L[i].quand] };
        dessiner(&Q, L[i].elle); if (attend) { blanchir(); char f[64]; snprintf(f, sizeof f, "reference/%s.png", L[i].nom); juger(L[i].nom, f, 138, 17, 114, 115, MOYEN_DESSIN); } else planche(L[i].nom, MOYEN_DESSIN);
    }
}

// Ce que la maquette n'a pas : une planche à regarder, captures/roue-seule.png… : le break, la fin du set, une seule scène, les temps.
static void regarder(void)
{
    static const struct { const char *nom; roue_t q; } L[] = {
        { "roue-seule", { 1, 0, 0, 8, false, MESURES(2.4), 0, "Scène 1", 3, NULL, false, "END", "BAR" } },
        { "roue-temps", { 6, 2, 3, 16, true, MESURES(9.3), MESURES(0.7), "CHORUS", 3, "BEATS", true, "BRIDGE", "BAR" } },
        { "roue-fin-du-set", { 6, 5, -1, 8, true, MESURES(2.6), MESURES(1.4), "OUTRO", 2, "BARS", true, "END", "4 BARS" } },
        { "roue-tour-suivant", { 6, 1, 2, 6, true, MESURES(5.5), MESURES(2.5), "VERSE", 3, "BARS", true, "CHORUS", "4 BARS" } },
        { "roue-break", { 6, 2, 3, 16, false, MESURES(4.3), 0, "BREAK", 3, "BEATS", false, "LET GO ON THE 1", NULL, "KICK + BASS" } },
        { "roue-break-lache", { 6, 2, 3, 16, false, MESURES(4.6), 0, "BREAK", 2, "BEATS", true, "BACK ON THE 1", NULL, "KICK + BASS" } },
        { "roue-longs-noms", { 8, 6, 7, 32, true, MESURES(20.6), MESURES(11.4), "MONTAGNEWWW", 12, "BARS", true, "Solo de bas", "END" } },
        { "roue-encore-regarder", { 6, 2, 2, 16, true, MESURES(4.6), MESURES(0.4), "CHORUS", 2, "BEATS", true, "CHORUS", "BAR" } } };
    for (int i = 0; i < N(L); i++) { char f[64]; M.coup[0].age = PAS(1); dessiner(&L[i].q, false); image_t I = image_ecran(&ecran_image[HAUT][0][0], 0); snprintf(f, sizeof f, "captures/%s.png", L[i].nom); image_ecrire(&I, f); free(I.o); }
}

static void hasards(int tours)
{
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        static const uint8_t CYCLES[] = { 1, 2, 4, 8, 12, 16, 24, 32, 48, 64 }; const int nb = au(1, 8), m = au(0, 4) ? CYCLES[au(0, 9)] : au(1, 64); const bool attend = au(0, 1), brise = !au(0, 5); M.coup[0].age = au(0, 3) ? au(0, 4000) : JAMAIS;
        const roue_t Q = { (uint8_t)nb, (uint8_t)au(0, nb - 1), (int8_t)au(-1, nb - 1), (uint8_t)m, attend, au(0, MESURES(m)), attend ? au(0, MESURES(64)) : 0, SET[au(0, 7)], (int16_t)au(1, 64), au(0, 1) ? "BEATS" : NULL, au(0, 1), brise ? "LET GO ON THE 1" : SET[au(0, 7)], brise ? NULL : QUAND[au(0, 2)], "KICK + BASS" };
        const bool elle = au(0, 1); dessiner(&Q, elle); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        dessiner(&Q, elle); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "la roue sort de sa place"); verifier(!autres, "le même état, deux images");
}

// D'une image à la suivante (un seizième de pas), qu'une scène attende ou non, au bout du cycle comme à la scène d'après : la roue ne saute pas.
static void douceur(void)
{
    static const uint8_t CYCLES[] = { 1, 2, 3, 4, 6, 8, 16, 64 }; int pire = 0;
    for (int nb = 1; nb <= 8; nb++) for (int c = 0; c < N(CYCLES); c++) for (int d = 0; d <= 12; d++)
    {
        const int m = CYCLES[c], suit = d % 3 ? 1 % nb : d % nb, bout = d ? d * 256 : m * 512; int32_t avant = 0;
        for (int t = 0; t <= bout; t++)
        {   // au départ, la suivante est en haut
            const roue_t Q = { .nb = (uint8_t)nb, .suit = (int8_t)suit, .mesures = (uint8_t)m, .attend = d > 0, .fait = t % (m * 256), .reste = d * 256 - t };
            const int32_t p = t == bout ? (d ? suit * 65536 : 0) : roue_place(&Q); int32_t saut = (p - avant) % (nb * 65536); if (saut < 0) saut += nb * 65536; if (saut > nb * 32768) saut -= nb * 65536;
            pire = maxi(pire, absolu(saut) / nb); avant = p;
        }
    }
    char q[64]; snprintf(q, sizeof q, "la roue saute de %d / 65536 de tour", pire); verifier(pire < 65536 / 64, q);
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    planches(); regarder(); hasards(argc > 1 ? atoi(argv[1]) : 1500); douceur(); return bilan();
}
