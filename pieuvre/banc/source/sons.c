// Ce que coûtent les dessins de Son : la vue des sons, le piano, lettres comprises : à l'ordinaire, et au plus chargé. Fiche P22.
#include "../../source/dessins/dessins.h"
#include "../../source/dessins/piano.h"
#include "banc.h"

static musique_t M;

static void mesurer(const char *nom, dessin_t *dessin, const etat_t *E)
{
    const vue_t V = vue_dessin(HAUT, 4, 18);
    unsigned somme = 0, pire = 0;
    enum { IMAGES = 32 };
    for (int i = 0; i < IMAGES; i++)
    {
        M.position = i * 379;
        for (int p = 0; p < 4; p++)
            M.note[p].age = i * 91 % PAS(8);
        debut();
        vider_vue(&V);
        dessin(&V, E, &M);
        const unsigned u = us(1);
        somme += u;
        if (u > pire)
            pire = u;
    }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire\n", nom, somme / IMAGES, pire);
}

void banc_sons(void)
{
    for (int p = 0; p < 4; p++)
        M.note[p].force = 110;
    const etat_t S1 = { .v = { 0, 0, 11 }, .actif = -1, .piste = 0, .nom = "Pad chaud" };
    const etat_t S2 = { .v = { 3, 11, 12 }, .actif = -1, .piste = 0, .cachette = 255, .nom = "Lead carre tres large WWWW" };
    const etat_t S3 = { .v = { 1, 5, 11 }, .actif = -1, .piste = 0, .cachette = 255, .nom = "Sub" };
    mesurer("le ciel, les nappes", dessin_ciel, &S1);
    mesurer("le ciel, les solos pleins, la pieuvre et un long nom", dessin_ciel, &S2);
    mesurer("le ciel, les basses et la pieuvre", dessin_ciel, &S3);

    const etat_t C1 = { .v = { 0 }, .actif = -1, .piste = -1, .nom = "NO SOUND", .dits = { "MAKE ONE IN THE LAB" } };
    const etat_t C2 = { .v = { 1 }, .actif = -1, .piste = -1, .nom = "NO SOUND", .dits = { "MAKE ONE IN THE LAB" } };
    mesurer("le cactus a l'arret", dessin_cactus, &C1);
    mesurer("le cactus qui joue", dessin_cactus, &C2);

    static const piano_t P1 = { 1, 1, { 62 } }, P2 = { 2, 0, { 66, 69 } }, P3 = { 8, 0xff, { 48, 52, 55, 60, 63, 66, 68, 70 } };
    const etat_t K1 = { .actif = -1, .piste = 0, .nom = "FLUTE", .dits = { "CHORDS" }, .plus = &P1 };
    const etat_t K2 = { .actif = -1, .piste = 0, .nom = "FLUTE", .dits = { "CHORDS" }, .plus = &P2 };
    const etat_t K3 = { .actif = -1, .piste = 0, .nom = "Un son au nom tres long WWWWW", .dits = { "Melodie tres longue WWW" }, .plus = &P3 };
    mesurer("le piano, une note", dessin_piano, &K1);
    mesurer("le piano au repos", dessin_piano, &K2);
    mesurer("le piano, huit notes et de longs noms", dessin_piano, &K3);
}
