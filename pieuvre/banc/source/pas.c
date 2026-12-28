// Ce que coûtent les cinq dessins de la page Pas, lettres comprises : à l'ordinaire, et au plus chargé.
#include "../../source/dessins/pas.h"
#include "banc.h"
static musique_t M;
static void mesurer(const char *nom, dessin_t *dessin, const etat_t *E, int32_t *place, int longueur)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0; enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++) { if (place) *place = PAS(longueur) * i / IMAGES; debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); somme += u; if (u > pire) pire = u; }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire\n", nom, somme / IMAGES, pire);
}
void banc_pas(void)
{
    static coup_pas_t C[64]; static motif_pas_t Q = { .longueur = 16, .mesure = 1, .mesures = 1, .gamme = 0xd5a, .coups = C }; static eau_pas_t A = { .longueur = 16, .mesure = 1, .mesures = 1, .nom = "SNARE" }; static sauts_pas_t S = { .notes = 4, .nb = 8, .suite = { 3, 4, 5, 6 } };
    for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
    const etat_t T = { .v = { 1, 100, 1, 100 }, .actif = -1, .piste = 0, .plus = &Q }, O = { .v = { 1, 88, 1, 100 }, .dits = { 0, "A#5" }, .actif = -1, .piste = 3, .plus = &Q }, E = { .v = { 16, 0, 51, 0 }, .actif = -1, .piste = 0, .plus = &Q }, L = { .v = { 64, 0, 51, 2 }, .actif = -1, .piste = 0, .plus = &Q }, W = { .v = { 5, 1, 100, 1 }, .actif = -1, .plus = &A }, G = { .v = { 0, 2 }, .actif = -1, .plus = &S };
    static const uint8_t SEPT[] = { 0, 2, 3, 5, 8, 11, 14 };
    for (int plein = 0; plein < 2; plein++)
    {
        const char *q = plein ? "pleins" : "la demo"; char t[48]; Q.nb = plein ? 16 : 7; for (int i = 0; i < Q.nb; i++) C[i] = (coup_pas_t){ plein ? (uint8_t)i : SEPT[i], (uint8_t)(88 + i % 5 * 2), 110, 1, 100 };
        snprintf(t, sizeof t, "les tulipes, %s", q); mesurer(t, dessin_tulipes, &T, &Q.place, 16); snprintf(t, sizeof t, "les oiseaux, %s", q); mesurer(t, dessin_oiseaux, &O, &Q.place, 16);
        for (int f = 0; f < 3; f++) for (int s = 0; s < 16; s++) { A.force[f][s] = plein || s % 4 == (f == 2 ? 2 : 0) ? 100 : 0; A.frappes[f][s] = plein && s % 4 == 0 ? 3 : 1; }
        snprintf(t, sizeof t, "la vague, %s", q); mesurer(t, dessin_vague, &W, &A.place, 16);
        S.nb = plein ? 18 : 8; S.notes = plein ? 6 : 4; S.depuis = PAS(0.5); S.dans = PAS(0.5); snprintf(t, sizeof t, "la grenouille, %s", q); mesurer(t, dessin_grenouille, &G, &S.depuis, 1);
        if (plein) { Q.longueur = 64; Q.nb = 64; for (int i = 0; i < 64; i++) C[i] = (coup_pas_t){ (uint8_t)i, 60, 100, 1, 100 }; }
        snprintf(t, sizeof t, "l'escargot, %s", q); mesurer(t, dessin_escargot, plein ? &L : &E, &Q.place, Q.longueur); Q.longueur = 16;
    }
    for (int i = 0; i < 16; i++) C[i].c = 50;
    Q.nb = 16; mesurer("les tulipes, pleines et en tirets", dessin_tulipes, &T, &Q.place, 16);
}
