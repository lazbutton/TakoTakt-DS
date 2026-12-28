// Ce que coûtent les dessins de Réglages › Projet, Écran ; le clavier, lettres comprises : à l'ordinaire, et au plus chargé. Fiche P13.
#include "../../source/dessins/disques.h"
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

void banc_projet(void)
{
    static disques_t D = { .nb = 6, .ouvert = 0, .tempo = 124, .ton = "B MAJ" };
    static const disques_t PLEIN = { .nb = 64, .ouvert = 32, .tempo = 165, .ton = "A# HARM" };
    for (int i = 0; i < 4; i++)
        M.note[i].age = JAMAIS;
    const etat_t D1 = { .v = { 0 }, .actif = -1, .piste = -1, .nom = "DEMO", .plus = &D };
    const etat_t D2 = { .v = { 32 }, .actif = -1, .piste = -1, .nom = "WWWWWWWWWWWWWWWWWWWWWWW", .plus = &PLEIN };
    mesurer("les disques, six morceaux", dessin_disques, &D1);
    mesurer("les disques, l'etagere pleine et un nom large", dessin_disques, &D2);

    const etat_t C1 = { .v = { 0 }, .actif = -1, .piste = -1, .cachette = 255 };
    const etat_t C2 = { .v = { 3 }, .actif = -1, .piste = -1, .cachette = 0 };
    mesurer("les crayons, rose", dessin_crayons, &C1);
    mesurer("les crayons, ambre et la pieuvre", dessin_crayons, &C2);

    const etat_t P1 = { .v = { 0, 0, 0, 0 }, .actif = -1, .piste = -1, .nom = "My song", .cachette = 255 };
    const etat_t P2 = { .v = { 0, 0, 0, 3 }, .actif = -1, .piste = -1, .nom = "WWWWWWWWWWWWWWWWWWWWWWW", .cachette = 0 };
    const etat_t P3 = { .v = { 0, 0, 0, 1 }, .actif = -1, .piste = -1, .nom = "@@@@@@@@@@@@@@@@@@@@@@@", .cachette = 0 };
    mesurer("la plume, sept signes", dessin_plume, &P1);
    mesurer("la plume, vingt-trois lettres larges", dessin_plume, &P2);
    mesurer("la plume, vingt-trois signes ronds", dessin_plume, &P3);
}
