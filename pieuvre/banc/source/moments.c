// Ce que coûte chaque moment, image par image, ses mots compris, sa place vidée d'abord : en moyenne, et la pire.
#include "../../source/moments/films.h"
#include "../../source/moments/moments.h"
#include "banc.h"
void banc_moments(void)
{
    static const char *const NOMS[NB_MOMENTS] = { "annonce-coffre", "annonce-carillon", "annonce-balai", "annonce-etire", "annonce-copie", "annonce-oups", "annonce-oeuf", "annonce-casque", "annonce-loupe", "pieuvre-enregistre", "pieuvre-attend", "pieuvre-chut", "pieuvre-tape", "bocal", "carton-intro", "carton-verse", "carton-break", "carton-drop", "carton-outro", "bouteille", "yoyo" };
    static const motif_t BASSE[] = { { 0, 42, 2 }, { 3, 42, 1 }, { 6, 45, 2 }, { 8, 42, 2 }, { 11, 49, 1 }, { 14, 40, 2 } };
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned pire_de_tous = 0;
    for (int tour = 0; tour < 2; tour++) for (int q = 0; q < NB_MOMENTS; q++)
    {
        const bool film = q < BOUTEILLE; const int nb = film ? FILMS[q].nb : q == YOYO ? 10 : 26; unsigned somme = 0, pire = 0, seuls = 0; int laquelle = 0;
        for (int i = 0; i < nb; i++)
        {
            // des mots aussi longs qu'ils peuvent l'être
            const moment_t E = { q >= INTRO && q <= OUTRO ? "CHORUS" : "NIGHT BUS IN MAY", "KEPT", (int16_t)(q == TAPE ? 128 : q == BOUTEILLE ? i * 4 : q == YOYO ? -1 : 16), BASSE, 6 }; const int32_t t = film && i == nb - 1 && FILMS[q].boucle ? REPOS : i * PAS(1);
            debut(); vider_vue(&V); moment(&V, q, t, &E); const unsigned u = us(1); somme += u; if (u > pire) { pire = u; laquelle = i; }
            if (film && !tour) { debut(); vider_vue(&V); moment(&V, q, t, &(moment_t){ .valeur = E.valeur }); seuls += us(1); }
        }
        if (!tour) fprintf(stderr, "%s, %d images : %u us en moyenne (sans son nom %u), %u au pire (image %d)\n", NOMS[q], nb, somme / (unsigned)nb, seuls / (unsigned)nb, pire, laquelle);
        else if (pire > pire_de_tous) pire_de_tous = pire;
    }
    fprintf(stderr, "les vingt et un, au pire : %u us\n", pire_de_tous); vider_vue(&V);
}
