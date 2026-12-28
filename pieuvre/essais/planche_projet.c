// L'essai des dessins de la fiche P13 (les disques, la plume, les crayons) : les planches de references-projet.mjs redessinées en C, puis
// des états au hasard sous l'œil des vérificateurs du compilateur.  ./planche_projet [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/disques.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }

static void crayons(void)
{
    static const struct { const char *nom; int16_t accent; int8_t actif; int32_t place; bool elle; } L[] = {
        { "crayons-repos", 0, -1, 0, true }, { "crayons-lilas", 1, 0, PAS(9.5), false }, { "crayons-menthe", 2, -1, PAS(27), true }, { "crayons-ambre", 3, -1, PAS(50.25), false } };
    for (int i = 0; i < N(L); i++)
    {
        M.position = (uint32_t)L[i].place;
        const etat_t E = { .v = { L[i].accent }, .actif = L[i].actif, .piste = -1, .cachette = L[i].elle ? 255 : 0 };
        poser(dessin_crayons, L[i].nom, &E);
    }
}
static void plume(void)
{
    static const struct { const char *nom, *texte; int16_t quoi; int32_t place; bool elle; } L[] = {
        { "plume-morceau", "My song", 0, 0, true }, { "plume-signes", "Demo 2", 0, PAS(3), false }, { "plume-scene", "Chorus", 1, PAS(6.5), false }, { "plume-gauche", "Nuit Blanche", 0, PAS(11), true },
        { "plume-maj", "BR", 3, PAS(1), false }, { "plume-lettres", "fgjpqtyz klm", 2, PAS(5), false }, { "plume-autres", "abcdehinoruv", 2, PAS(2), false }, { "plume-vide", "", 0, 0, false } };
    for (int i = 0; i < N(L); i++)
    {
        M.position = (uint32_t)L[i].place;
        const etat_t E = { .v = { 0, 0, 0, L[i].quoi }, .actif = -1, .piste = -1, .cachette = L[i].elle ? 255 : 0, .nom = L[i].texte };
        poser(dessin_plume, L[i].nom, &E);
    }
}
static void disques(void)
{
    static const char *const NOMS[] = { "AFTER RAIN", "DEMO", "HANGAR", "MAGNET", "NIGHT BUS", "SLOW TIDE" };
    static const struct { const char *nom; int nb, rang, tempo; int32_t place; } L[] = {
        { "disques-seul", 1, 0, 124, 0 }, { "disques-six", 6, 2, 135, 0 }, { "disques-premier", 6, 0, 135, PAS(2.8) }, { "disques-dernier", 6, 5, 135, PAS(7.8) } };
    for (int i = 0; i < N(L); i++)
    {
        M.position = (uint32_t)L[i].place;
        const disques_t D = { .nb = L[i].nb, .ouvert = L[i].rang, .tempo = L[i].tempo, .ton = "B MAJ" };
        const etat_t E = { .v = { (int16_t)L[i].rang }, .actif = -1, .piste = -1, .nom = L[i].nb == 1 ? "DEMO" : NOMS[L[i].rang], .plus = &D };
        poser(dessin_disques, L[i].nom, &E);
    }
}

// N'importe quel état : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[3] = { dessin_disques, dessin_crayons, dessin_plume };
    static const char *const SIGNES[] = { "a", "Z", " ", "é", "É", "_", "@", "0", "7", "'", "-", "ç", "%", "j", "W", "m" };
    static uint8_t avant[192][256];
    int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 3;
        char nom[64] = "";
        const int longs = au(0, 23);
        for (int k = 0; k < longs && strlen(nom) < 22; k++)
            strcat(nom, SIGNES[au(0, N(SIGNES) - 1)]);
        const disques_t D = { .nb = au(0, 500), .ouvert = au(-1, 500), .tempo = au(40, 240), .ton = au(0, 1) ? "C# MIN" : "B MAJ" };
        M.position = (uint32_t)au(0, 1 << 20) * (uint32_t)au(1, 4000);
        const etat_t E = { .v = { (int16_t)au(-2, d == 0 ? D.nb + 1 : 4), 0, 0, (int16_t)au(0, 3) }, .actif = (int8_t)au(-1, 0), .piste = -1, .cachette = (uint8_t)au(0, 255), .nom = nom, .plus = &D };
        effacer();
        const vue_t V = vue_dessin(HAUT, 4, 18);
        TOUS[d](&V, &E, &M);
        memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++)
            for (int x = 0; x < 256; x++)
                dehors += (x < 4 || x > 251 || y < 18 || y > 141) && ecran_image[HAUT][y][x];
        effacer();
        TOUS[d](&V, &E, &M);
        autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "les dessins restent dans leur place");
    verifier(!autres, "le même état fait la même image");
}

int main(int argc, char **argv)
{
    GRAINE = argc > 2 ? (uint32_t)atoi(argv[2]) : 1;
    memset(&M, 0, sizeof M);
    crayons();
    plume();
    disques();
    hasards(argc > 1 ? atoi(argv[1]) : 600);
    return bilan();
}
