// L'essai des dessins de Réglages › Lecture, Pistes (fiche P11) : les planches de references-lecture.mjs redessinées en C, puis des
// états au hasard sous l'œil des vérificateurs du compilateur.  ./planche_lecture [tours] [graine]
#include <stdlib.h>
#include "../source/dessins/lecture.h"
#include "essai.h"
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static musique_t M;
static void poser(dessin_t *dessin, const char *nom, const etat_t *E) { effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin(&V, E, &M); planche(nom, MOYEN_DESSIN); }
static void silence(void)
{
    memset(&M, 0, sizeof M);
    for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
    for (int i = 0; i < 3; i++) M.coup[i].age = M.coup[i].dans = JAMAIS;
}

static void metronomes(void)
{
    static const struct { const char *nom; int16_t v[4]; int8_t actif; int32_t place; } L[] = {
        { "repos", { 124, 51, 11, 0 }, -1, -1 }, { "tempo", { 200, 50, 2, 1 }, 0, -1 }, { "swing", { 90, 70, 6, 3 }, 1, -1 }, { "lent", { 40, 50, 0, 2 }, -1, -1 },
        { "vite", { 240, 75, 10, 6 }, -1, -1 }, { "joue", { 124, 62, 4, 5 }, 0, PAS(13.2) }, { "joue-droit", { 156, 50, 3, 4 }, 1, PAS(7.9) } };
    static const char *const TON[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
    static const char *const MODE[7] = { "MAJOR", "MINOR", "DORIAN", "PHRYGIAN", "LYDIAN", "MIXOLYD.", "HARM. MIN." };
    for (int i = 0; i < N(L); i++)
    {
        silence(); const lecture_t Q = { .joue = L[i].place >= 0 }; M.position = L[i].place >= 0 ? (uint32_t)L[i].place : 0;
        etat_t E = { .dits = { 0, 0, TON[L[i].v[2]], MODE[L[i].v[3]] }, .actif = L[i].actif, .piste = -1, .plus = &Q }; memcpy(E.v, L[i].v, sizeof E.v);
        char nom[48]; snprintf(nom, sizeof nom, "lecture-metronome-%s", L[i].nom); poser(dessin_metronome, nom, &E);
    }
}
static void coucous(void)
{
    static const struct { const char *nom; int8_t ext, send, actif; bool recue; int32_t place; } L[] = {
        { "int", 0, 1, 0, false, -1 }, { "envoi-coupe", 0, 0, 1, false, -1 }, { "ext-recue", 1, 1, 0, true, PAS(3.1) }, { "ext-rien", 1, 0, 0, false, PAS(9.4) },
        { "oiseau", 0, 1, 0, false, PAS(0.6) }, { "oiseau-chante", 0, 1, -1, false, PAS(2.4) }, { "oiseau-rentre", 0, 0, -1, false, PAS(5.6) }, { "joue", 0, 1, -1, false, PAS(12) } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); const lecture_t Q = { .joue = L[i].place >= 0, .recue = L[i].recue }; M.position = L[i].place >= 0 ? (uint32_t)L[i].place : 0;
        const etat_t E = { .v = { L[i].ext, L[i].send, 0, L[i].send }, .dits = { L[i].ext ? "EXT" : "INT", L[i].send ? "ON" : "OFF", "0", L[i].send ? "MIDI" : "OFF" }, .actif = L[i].actif, .piste = -1, .plus = &Q };
        char nom[48]; snprintf(nom, sizeof nom, "lecture-coucou-%s", L[i].nom); poser(dessin_coucou, nom, &E);
    }
}
static void galets(void)
{
    static const struct { const char *nom; int16_t ms, retour, part; const char *temps, *r, *p; int8_t actif; int32_t age; } L[] = {
        { "repos", 726, 50, 70, "6/16", "50", "70", 0, -1 }, { "court", 121, 40, 60, "1/16", "40", "60", 1, -1 }, { "long", 1935, 30, 70, "16/16", "30", "70", 3, -1 },
        { "joue", 726, 50, 70, "6/16", "50", "70", -1, PAS(9) }, { "joue-2", 363, 48, 25, "3/16", "48", "25", -1, PAS(4.5) }, { "sans-retour", 484, 0, 70, "4/16", "0", "70", -1, PAS(1.5) } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); const lecture_t Q = { .joue = L[i].age >= 0, .tempo = 140 }; if (L[i].age >= 0) M.note[0].age = L[i].age;
        const etat_t E = { .v = { L[i].ms, L[i].retour, 1, L[i].part }, .dits = { L[i].temps, L[i].r, 0, L[i].p }, .actif = L[i].actif, .piste = -1, .plus = &Q };
        char nom[48]; snprintf(nom, sizeof nom, "lecture-ricochets-%s", L[i].nom); poser(dessin_ricochets, nom, &E);
    }
}
static void noeuds(void)
{
    static const int16_t C[] = { 0, 62, 85, 90, 95, 100 };
    for (int i = 0; i < N(C); i++)
    {
        silence(); const etat_t E = { .v = { C[i] }, .actif = -1, .piste = -1 };
        char nom[48]; snprintf(nom, sizeof nom, "lecture-noeud-%d", C[i]); poser(dessin_noeud, nom, &E);
    }
}
static void chefs(void)
{
    static const struct { const char *nom; uint8_t muets; } L[] = { { "tous", 0 }, { "sans-basse", 2 }, { "sans-batterie", 16 }, { "deux", 6 } };
    for (int i = 0; i < N(L); i++)
    {
        silence(); const lecture_t Q = { .muets = L[i].muets }; const etat_t E = { .actif = -1, .piste = -1, .plus = &Q };
        char nom[48]; snprintf(nom, sizeof nom, "lecture-chef-%s", L[i].nom); poser(dessin_chef, nom, &E);
    }
}

// N'importe quel état, à n'importe quel instant : rien ne déborde, rien ne sort de la place du dessin, et deux fois le même état font la
// même image.
static void hasards(int tours)
{
    static dessin_t *const TOUS[5] = { dessin_metronome, dessin_coucou, dessin_ricochets, dessin_noeud, dessin_chef };
    static const char *const MOTS[5] = { "", "A", "MIDI", "HARM. MIN.", "16/16" };
    static uint8_t avant[192][256]; int dehors = 0, autres = 0;
    for (int i = 0; i < tours; i++)
    {
        const int d = i % 5;
        silence();
        for (int k = 0; k < 4; k++) M.note[k] = (note_jouee_t){ .age = au(0, 3) ? au(0, 6000) : JAMAIS, .force = (uint8_t)au(1, 127) };
        for (int k = 0; k < 3; k++) M.coup[k] = (coup_t){ .age = au(0, 3) ? au(0, 6000) : JAMAIS, .force = (uint8_t)au(0, 127) };
        for (int k = 0; k < N(M.niveau); k++) M.niveau[k] = (uint8_t)au(0, 255);
        M.position = (uint32_t)au(0, 1 << 20);
        const lecture_t Q = { .joue = au(0, 1), .recue = au(0, 1), .tempo = (uint16_t)au(0, 300), .muets = (uint8_t)au(0, 31) };
        etat_t E = { .dits = { MOTS[au(0, 4)], MOTS[au(0, 4)], MOTS[au(0, 4)], MOTS[au(0, 4)] }, .actif = (int8_t)au(-1, 3), .piste = -1, .plus = au(0, 9) || d == 4 ? (const void *)&Q : 0 };
        const int16_t v[5][4] = { { (int16_t)au(40, 240), (int16_t)au(50, 75), (int16_t)au(0, 11), (int16_t)au(0, 6) }, { (int16_t)au(0, 1), (int16_t)au(0, 1), 0, (int16_t)au(0, 1) },
            { (int16_t)au(20, 24000), (int16_t)au(0, 127), (int16_t)au(0, 31), (int16_t)au(0, 127) }, { (int16_t)au(0, 120) }, { 0 } }; memcpy(E.v, v[d], sizeof E.v);
        const vue_t V = vue_dessin(HAUT, 4, 18); effacer(); TOUS[d](&V, &E, &M); memcpy(avant, ecran_image[HAUT], sizeof avant);
        for (int y = 0; y < 192; y++) for (int x = 0; x < 256; x++) dehors += (y < 18 || y >= 142 || x < 4 || x >= 252) && ecran_image[HAUT][y][x];
        effacer(); TOUS[d](&V, &E, &M); autres += memcmp(avant, ecran_image[HAUT], sizeof avant) != 0;
    }
    verifier(!dehors, "un dessin sort de sa place"); verifier(!autres, "le même état, deux images");
}

int main(int argc, char **argv)
{
    if (argc > 2) GRAINE = (uint32_t)atoi(argv[2]);
    metronomes(); coucous(); galets(); noeuds(); chefs(); hasards(argc > 1 ? atoi(argv[1]) : 2000); return bilan();
}
