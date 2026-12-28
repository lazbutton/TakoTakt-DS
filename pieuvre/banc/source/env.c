// Ce que coûtent les dessins de Son : ENV, LFO, le phare, lettres comprises : à l'ordinaire, et au plus chargé. Fiche P21 ; le modèle : pas.c.
#include "../../source/dessins/env.h"
#include "banc.h"
static musique_t M;
static void mesurer(const char *nom, dessin_t *dessin, etat_t *E, int32_t pas_, int32_t *phase, int32_t avance)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0; enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++)
    {
        M.position = (uint32_t)(pas_ * i); for (int k = 0; k < 4; k++) { M.note[k].age = pas_ * (i % 16); M.note[k].tenue = i % 16 < 10; }
        if (phase) *phase = avance * i & 65535;
        debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); somme += u; if (u > pire) pire = u;
    }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire\n", nom, somme / IMAGES, pire);
}
void banc_env(void)
{
    for (int k = 0; k < 4; k++) M.note[k] = (note_jouee_t){ .age = 0, .force = 100, .longueur = 4 };
    for (int i = 0; i < 5; i++) M.niveau[i] = 180;
    static const montagnes_t A = { .ici = { 50, 70, 110, 60, 0, 0 }, .autres = { { 40, 70, 80, 60, 0, 0 } }, .nb = 1, .tempo = 1240, .lachee = -1, .noms = { "ATTACK", "DECAY", "SUSTAIN", "RELEASE" } };
    etat_t E = { .dits = { "38", "160", "110", "78" }, .actif = 1, .piste = 0, .plus = &A };
    mesurer("les montagnes, la demo", dessin_montagnes, &E, PAS(0.4), 0, 0);
    static const montagnes_t B = { .ici = { 127, 127, 127, 127, 127, 63 }, .autres = { { 100, 100, 90, 110, 90, -64 }, { 90, 110, 110, 127, 60, 63 } }, .nb = 2, .tempo = 1240, .lachee = -1, .noms = { "HOLD", "CURVE", "VEL", "AMOUNT" } };
    etat_t F = { .dits = { "9.9S", "+63", "127", "+63" }, .actif = 1, .piste = 0, .plus = &B };
    mesurer("les montagnes, au plus charge", dessin_montagnes, &F, PAS(0.4), 0, 0);
    static bateau_t C = { .ici = { .forme = ONDE_SINUS, .dose = 22, .fondu = 256, .rang = 6 * 256 }, .numero = 1, .vers = "PITCH" };
    etat_t G = { .dits = { "SINE", "3.8 HZ", "22" }, .actif = -1, .piste = 0, .plus = &C };
    mesurer("le bateau, la demo", dessin_bateau, &G, PAS(0.8), &C.ici.phase, 27000);
    static bateau_t D = { .ici = { .forme = ONDE_SINUS, .dose = 127, .fondu = 256, .rang = 8 * 256 }, .autre = { .forme = ONDE_SINUS, .dose = 127, .fondu = 256, .rang = 8 * 256 }, .deux = true, .numero = 1, .vers = "VOLUME" };
    etat_t H = { .dits = { "SQUARE", "20.0 HZ", "127" }, .actif = -1, .piste = 0, .plus = &D };
    mesurer("le bateau, au plus charge", dessin_bateau, &H, PAS(0.8), &D.ici.phase, 27000);
    static bateau_t K = { .ici = { .forme = ONDE_POMPE, .dose = 70, .fondu = 256, .rang = 6 * 256 }, .autre = { .forme = ONDE_SINUS, .dose = 22, .fondu = 256, .rang = 6 * 256 }, .deux = true, .numero = 2, .vers = "FILTER" };
    etat_t L = { .dits = { "PUMP", "1/8", "70" }, .actif = 2, .piste = 0, .plus = &K };
    mesurer("le bateau, deux LFO", dessin_bateau, &L, PAS(0.8), &K.ici.phase, 27000);
    static const phare_t Q = { 0 };
    etat_t I = { .v = { -24, 92, 40, 58 }, .dits = { "L24" }, .actif = 0, .piste = 2, .nom = "ARP", .plus = &Q };
    mesurer("le phare, la demo", dessin_phare, &I, PAS(0.8), 0, 0);
    etat_t J = { .v = { 0, 127, 127, 127 }, .dits = { "C" }, .actif = -1, .piste = 2, .nom = "MELODY", .plus = &Q };
    mesurer("le phare, au plus charge", dessin_phare, &J, PAS(0.8), 0, 0);
}
