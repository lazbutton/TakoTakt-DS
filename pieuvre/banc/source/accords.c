// Ce que coûtent les dessins de la page Accords, lettres comprises : à l'ordinaire, et au plus chargé. Le carillon, cuit, avec.
#include "../../source/dessins/accords.h"
#include "../../source/moments/moments.h"
#include "banc.h"
static musique_t M;
static void mesurer(const char *nom, dessin_t *dessin, const etat_t *E, int32_t *age)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0; enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++) { if (age) *age = PAS(2) * i / IMAGES; debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); somme += u; if (u > pire) pire = u; }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire\n", nom, somme / IMAGES, pire);
}
static void dessin_carillon(const vue_t *V, const etat_t *E, const musique_t *musique)
{
    (void)musique; moment(V, CARILLON, *(const int32_t *)E->plus, &(moment_t){ .quoi = "C#", .mot = "HARM MIN" });
}
void banc_accords(void)
{
    static flute_t F = { .fond = "B", .grand = "", .reste = "MAJ7", .force = 110 };
    const etat_t E = { .v = { 1, 11, 3, 0 }, .actif = -1, .piste = 0, .plus = &F };
    F.choisi = F.joue = F.clairs = 1u << 11 | 1u << 15 | 1u << 18 | 1u << 22;
    mesurer("la flute, quatre notes", dessin_flute, &E, &F.age);
    // le pire : un autre accord que le choisi, cinq notes graves (les tuyaux les plus longs), le souffle dans les cinq
    F.joue = 1u << 0 | 1u << 3 | 1u << 7 | 1u << 10 | 1u << 14; F.choisi = F.clairs = 1u << 1 | 1u << 4 | 1u << 8 | 1u << 11 | 1u << 13;
    F.fond = "C#"; F.grand = "m"; F.reste = "7B5";
    mesurer("la flute, deux accords de cinq notes graves", dessin_flute, &E, &F.age);
    static poteau_t P = { "BMAJ7", "I", { { "E", "IV" }, { "F#", "V" }, { "G#m", "VI" } }, 3, -1, -1 };
    const etat_t T = { .actif = -1, .piste = 0, .cachette = 255, .plus = &P };
    mesurer("le poteau, a l'arret, et elle", dessin_poteau, &T, 0);
    P = (poteau_t){ "C#mMAJ7", "VII", { { "F#DIM", "VII" }, { "A#m", "III" }, { "G#AUG", "VI" } }, 3, 1, 0 };
    mesurer("le poteau, noms longs, en mesure", dessin_poteau, &T, &P.place);
    static int32_t temps;
    const etat_t C = { .plus = &temps };
    mesurer("le carillon", dessin_carillon, &C, &temps);
}
