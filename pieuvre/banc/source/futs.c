// Ce que coûtent les dessins de Son : la batterie, les samples, le grain, lettres comprises : à l'ordinaire, et au plus chargé. Fiche P23 ;
// le modèle : pas.c.
#include "../../source/dessins/futs.h"
#include "banc.h"
static musique_t M;
static void mesurer(const char *nom, dessin_t *dessin, etat_t *E, ruban_t *R)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0, premiere = 0; enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++)
    {
        // la goutte : un coup tous les quatre pas, une image tous les huitièmes de pas ; les ciseaux : la lecture avance
        for (int k = 0; k < 3; k++) M.coup[k] = (coup_t){ .age = i * 32, .dans = PAS(4) - i * 32, .force = 127, .prochaine = 127 };
        if (R) R->lecture = (int16_t)(i * LU / IMAGES);
        debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); if (!i) premiere = u; somme += u; if (u > pire) pire = u;
    }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire, %u la premiere\n", nom, somme / IMAGES, pire, premiere);
}
void banc_futs(void)
{
    static const fut_t F = { .fut = 0, .joue = true, .etouffe = JAMAIS };
    etat_t E = { .v = { -15, 50, 38, 100 }, .dits = { "55", "50", "300", "127" }, .actif = -1, .piste = 4, .nom = "KICK", .plus = &F };
    mesurer("la goutte, le kick de la demo", dessin_goutte, &E, 0);
    etat_t C = { .v = { 15, 31, 9, 63 }, .dits = { "7.0K", "31", "68", "80" }, .actif = -1, .piste = 4, .nom = "HAT", .plus = &F };
    mesurer("la goutte, le charley de la demo", dessin_goutte, &C, 0);
    etat_t G = { .v = { -24, 100, 100, 100 }, .dits = { "120", "100", "1.2S", "127" }, .actif = -1, .piste = 4, .nom = "SNARE", .plus = &F };
    mesurer("la goutte, au plus charge", dessin_goutte, &G, 0);
    static uint8_t onde[56]; for (int i = 0; i < 56; i++) onde[i] = (uint8_t)(3 + i * 5 % 12);
    static ruban_t R = { .onde = onde, .nb = 38, .haut = 14, .noms = { "VOLUME", "ECHO", "CHOKE", "SAMPLE" } };
    etat_t S = { .v = { 0, 100 }, .dits = { "127", "10", "OFF", "KICK 808" }, .actif = 0, .piste = 4, .plus = &R };
    mesurer("les ciseaux, un fut", dessin_ciseaux, &S, &R);
    static ruban_t B = { .onde = onde, .nb = 55, .haut = 14, .noms = { "START", "LOOP", "GLIDE", "MODE" } };
    etat_t T = { .v = { 34, 100 }, .dits = { "LOOP", "4.0S", "OFF", "POLY" }, .actif = -1, .piste = 0, .plus = &B };
    mesurer("les ciseaux, une boucle", dessin_ciseaux, &T, &B);
    etat_t U = { .v = { 30, 60 }, .dits = { "LOOP", "4.0S", "OFF", "POLY" }, .actif = -1, .piste = 0, .plus = &B };
    mesurer("les ciseaux, deux morceaux tombes", dessin_ciseaux, &U, &B);
}
