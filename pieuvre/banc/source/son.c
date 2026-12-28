// Ce que coûtent les dessins de Son : la page, OSC, FILTER, MORE, lettres comprises : à l'ordinaire, et au plus chargé. Fiche P20 ; le modèle :
// lecture.c.
#include "../../source/dessins/son.h"
#include "banc.h"
static musique_t M;
static son_t S;
static void mesurer(const char *nom, dessin_t *dessin, const etat_t *E, int32_t pas_)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0, premiere = 0; enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++)
    {
        S.place = pas_ ? pas_ * i : -1; for (int k = 0; k < 5; k++) M.niveau[k] = (uint8_t)(255 - i % 8 * 30);
        debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); somme += u; if (u > pire) pire = u; if (!i) premiere = u;
    }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire, %u la premiere\n", nom, somme / IMAGES, pire, premiere);
}
#define E_(...) (etat_t){ __VA_ARGS__, .plus = &S }
void banc_son(void)
{
    static coup_pas_t C[16];
    S = (son_t){ .mix = 15, .notes = C, .nb = 7, .longueur = 16, .accord = true };
    mesurer("la balance, la demo", dessin_balance, &E_(.v = { 3, 2, 12, 0 }, .dits = { "SINE", "TRI", "+12", "0" }, .actif = 0, .cachette = 255), 0);
    mesurer("la balance, au plus charge", dessin_balance, &E_(.v = { 0, 1, 24, 50 }, .dits = { "SQUARE", "SQUARE", "+24", "+50" }, .actif = -1), PAS(0.5));
    mesurer("la balance, deux bruits", dessin_balance, &E_(.v = { 4, 4, 24, 50 }, .dits = { "NOISE", "NOISE", "+24", "+50" }, .actif = -1), PAS(0.5));
    static const uint8_t SEPT[7] = { 0, 2, 3, 5, 8, 11, 14 };
    for (int i = 0; i < 7; i++) C[i] = (coup_pas_t){ SEPT[i], 59, 100, 1, 100 };
    mesurer("le patineur, les accords de la demo", dessin_patineur, &E_(.v = { 0, 0 }, .dits = { "POLY", "OFF" }, .actif = 1), PAS(0.5));
    for (int i = 0; i < 16; i++) C[i] = (coup_pas_t){ (uint8_t)i, (uint8_t)(60 + i * 5 % 12), 110, 1, 100 };
    S.nb = 16; mesurer("le patineur, seize accords qui glissent", dessin_patineur, &E_(.v = { 0, 480 }, .dits = { "POLY", "1.2S" }, .actif = 1), PAS(0.5));
    S.accord = false; mesurer("le patineur, un arpege", dessin_patineur, &E_(.v = { 0, 480 }, .dits = { "POLY", "1.2S" }, .actif = 1), PAS(0.5));
    static const char *const O[5] = { "SAW", "SQUARE", "TRI", "SINE", "NOISE" };
    for (int i = 0; i < 5; i++) { char t[48]; snprintf(t, sizeof t, "le spirographe, %s, quatre voix, sub", O[i]); mesurer(t, dessin_spirographe, &E_(.v = { (int16_t)i, 4, 22, 100 }, .dits = { O[i] }, .actif = -1), PAS(0.5)); }
    mesurer("le spirographe, la demo", dessin_spirographe, &E_(.v = { 3, 1, 16, 0 }, .dits = { "SINE" }, .actif = 1), PAS(0.5));
    mesurer("la colline, ronde", dessin_colline, &E_(.v = { 16, 480, 0, 0 }, .actif = 0, .piste = 0), PAS(0.5));
    mesurer("la colline, en marches", dessin_colline, &E_(.v = { 8, 190, 0, 4 }, .actif = 0, .piste = 0), PAS(0.5));
    mesurer("l'ampoule, FOLD", dessin_ampoule, &E_(.v = { 2, 127 }, .dits = { "FOLD" }, .actif = 0, .piste = 1), PAS(0.5));
    mesurer("l'ampoule, SOFT", dessin_ampoule, &E_(.v = { 0, 60 }, .dits = { "SOFT" }, .actif = 0, .piste = 1), PAS(0.5));
}
