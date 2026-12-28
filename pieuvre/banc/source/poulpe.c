// Ce que coûte la pieuvre.
#include "../../source/dessins/poulpe.h"
#include "banc.h"
void banc_poulpe(void)
{
    static const char *const POSES[] = { "debout", "marche", "saute", "assise", "dort", "pend", "guette", "monte" }; static const cote_t RIEN; static const pose_t CALME = { .cache = true };
    vue_t V = vue_dessin(HAUT, 4, 18); static pt_t P[TETE_POINTS];
    for (int p = 0; p < 8; p++) { const mini_t M = { .pose = p, .temps = TOUR(0.1) }; debut(); for (int i = 0; i < TOURS; i++) mini_pieuvre(&V, PT(20 + i * 9), PT(p == PEND ? 20 : 50), &M); fprintf(stderr, "la petite, %s : %u us\n", POSES[p], us(TOURS)); }
    static const uint8_t R[] = { 4, 11, 20 };
    for (int k = 0; k < 3; k++)
    {
        const poulpe_t C = { .x = PT(64), .y = PT(36), .r = PT(R[k]) }; debut(); for (int i = 0; i < TOURS; i++) pieuvre(&V, &C, &RIEN, &RIEN, &CALME); unsigned a = us(TOURS);
        debut(); for (int i = 0; i < TOURS; i++) trait(&V, P, tete(P, &C), GRIS(15)); unsigned b = us(TOURS); debut(); for (int i = 0; i < TOURS; i++) tete(P, &C); unsigned c = us(TOURS); debut(); for (int i = 0; i < TOURS; i++) regard(&V, &C, OUVERTS, 0, 0, GRIS(15)); unsigned d = us(TOURS);
        fprintf(stderr, "la pieuvre debout, r = %d : %u us ; sa tete seule %u (calculee %u), ses yeux %u\n", R[k], a, b, c, d);
    }
    const poulpe_t N = { .x = PT(80), .y = PT(30), .r = PT(8), .rot = TOUR(0.2) }; debut(); for (int i = 0; i < TOURS; i++) nageuse(&V, &N, &(nage_t){ PART(0.5), i * 2000 }); fprintf(stderr, "la nageuse, r = 8 : %u us\n", us(TOURS));
    vider_vue(&V);
}
