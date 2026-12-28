// Ce que coûtent le ruban et le kaléidoscope de Live › Tenir, lettres comprises. Fiche P15.
#include "../../source/dessins/kaleidoscope.h"
#include "../../source/dessins/tenus.h"
#include "banc.h"
static musique_t M;
static void mesurer(const char *nom, dessin_t *dessin, etat_t E)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0; enum { IMAGES = 24 };
    for (int i = 0; i < IMAGES; i++) { M.position = (uint32_t)i * 180; M.coup[0].age = i * 64 % PAS(4); M.niveau[4] = (uint8_t)(255 - i * 9); M.note[0] = (note_jouee_t){ .age = i * 40, .force = 100, .longueur = 2, .tenue = i < 13 }; E.v[1] = (int16_t)(i * 4); debut(); vider_vue(&V); dessin(&V, &E, &M); const unsigned u = us(1); somme += u; if (u > pire) pire = u; }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire\n", nom, somme / IMAGES, pire);
}
void banc_tenir(void)
{
    static const struct { const char *nom; tenus_t q; } L[] = { { "le ruban, rien de tenu", { { 0 } } }, { "le ruban, le filtre", { { true }, 128, 179 } }, { "le ruban, la coupure", { { false, true }, .temps = 3 } }, { "le ruban, le roulement", { { false, false, true } } }, { "le ruban, l'echo", { { false, false, false, true } } }, { "le ruban, tout", { { true, true, true, true }, -179, -154, false, 2, "CHORUS IN 3 BARS" } } };
    for (int i = 0; i < 6; i++) mesurer(L[i].nom, dessin_tenus, (etat_t){ .actif = -1, .piste = -1, .plus = &L[i].q });
    mesurer("le ruban, a l'arret, elle dort", dessin_tenus, (etat_t){ .actif = -1, .piste = -1, .cachette = 255, .plus = &(tenus_t){ .arret = true } });
    static onde_table_t O; for (int i = 0; i < ONDE_POINTS; i++) O.onde[i] = (int16_t)sinus(i * 2048);
    mesurer("le kaleidoscope", dessin_kaleidoscope, (etat_t){ .piste = 0, .nom = "CHORDS", .plus = &O });
    for (int i = 0; i < ONDE_POINTS; i++) O.onde[i] = (int16_t)(i * 7919 % 20000 - 10000);
    mesurer("le kaleidoscope, une onde herissee", dessin_kaleidoscope, (etat_t){ .piste = 0, .nom = "CHORDS", .plus = &O });
}
