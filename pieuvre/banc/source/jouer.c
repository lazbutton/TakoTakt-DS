// Ce que coûte la grande roue de Live, lettres comprises : la démo, une scène qui attend, le set le plus chargé. Fiche P14.
#include "../../source/dessins/roue.h"
#include "banc.h"
static musique_t M;
static void mesurer(const char *nom, roue_t Q, bool elle)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); const etat_t E = { .actif = -1, .piste = -1, .cachette = elle ? 255 : 0, .plus = &Q }; unsigned somme = 0, pire = 0, premier = 0; enum { IMAGES = 33 };
    for (int i = 0; i < IMAGES; i++) { M.coup[0].age = i * 64 % PAS(4); Q.fait = MESURES(Q.mesures) * i / IMAGES; debut(); vider_vue(&V); dessin_roue(&V, &E, &M); const unsigned u = us(1); if (!i) { premier = u; continue; } somme += u; if (u > pire) pire = u; }
    fprintf(stderr, "la roue, %s : %u us en moyenne, %u au pire, %u la premiere fois\n", nom, somme / (IMAGES - 1), pire, premier);
}
void banc_jouer(void)
{
    mesurer("la demo, a l'arret", (roue_t){ 6, 0, 1, 8, false, 0, 0, "INTRO", 1, 0, false, "VERSE", "BAR" }, true);
    mesurer("la demo", (roue_t){ 6, 2, 3, 16, false, 0, 0, "CHORUS", 12, 0, false, "BRIDGE", "BAR" }, false);
    mesurer("une scene attend", (roue_t){ 6, 2, 3, 16, true, 0, MESURES(3), "CHORUS", 3, "BARS", true, "BRIDGE", "4 BARS" }, false);
    mesurer("huit scenes, soixante-quatre mesures", (roue_t){ 8, 2, 3, 64, true, 0, MESURES(32), "MONTAGNE", 32, "BARS", true, "SOLO", "END" }, false);
}
