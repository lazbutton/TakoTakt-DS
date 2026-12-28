// Ce que coûtent les dessins de Réglages › MIDI, Réseaux, Groupe, lettres comprises : à l'ordinaire, et au plus chargé.
#include "../../source/dessins/reseaux.h"
#include "banc.h"
static const musique_t M;
static void mesurer(const char *nom, dessin_t *dessin, const etat_t *E, uint32_t *temps)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0, premiere = 0; enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++) { *temps = PAS(16) * i / IMAGES; debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); somme += u; if (!i) premiere = u; else if (u > pire) pire = u; }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire, %u la premiere\n", nom, somme / IMAGES, pire, premiere);
}
void banc_midi(void)
{
    fil_t F = { .mot = "NO MAC" }; etat_t E = { .actif = -1, .plus = &F };
    mesurer("la ficelle qui pend", dessin_ficelle, &E, &F.temps); E.v[0] = 2; F.vibre = 200; F.mot = NULL; mesurer("la ficelle qui vibre", dessin_ficelle, &E, &F.temps);
    plage_t P = { .C = { { 3, true }, { 2, false }, { 1, true } }, .nb = 3, .choisi = -1, .rejoint = 0, .titre = "TAKOTAKT", .dit = "JOINED" }; E.plus = &P;
    E.cachette = 255; mesurer("les coquillages, trois", dessin_coquillages, &E, &P.temps); E.cachette = 0; P.cherche = true; P.rejoint = -1; mesurer("les coquillages, on cherche", dessin_coquillages, &E, &P.temps);
    P = (plage_t){ .C = { { 3, true }, { 3, true }, { 3, true }, { 3, true } }, .nb = 4, .choisi = 1, .rejoint = 0, .titre = "TAKOTAKT", .dit = "JOINED" }; mesurer("les coquillages, quatre grands", dessin_coquillages, &E, &P.temps);
    file_t Q = { .role = SUIT, .autres = 2, .titre = "FOLLOW", .dit = "3 PLAYERS" }; E.plus = &Q; mesurer("les canetons, trois", dessin_canetons, &E, &Q.temps);
    Q.role = MENE; Q.autres = 4; Q.titre = "LEAD"; mesurer("les canetons, cinq", dessin_canetons, &E, &Q.temps); Q.role = SUIT; Q.cherche = true; mesurer("les canetons, en pointille", dessin_canetons, &E, &Q.temps);
    Q.role = REFLET; Q.cherche = false; mesurer("les canetons, le reflet", dessin_canetons, &E, &Q.temps);
}
