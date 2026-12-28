// Ce que coûtent les dessins de Réglages › Lecture, Pistes, lettres comprises : à l'ordinaire, et au plus chargé. Fiche P11 ; le
// modèle : pas.c.
#include "../../source/dessins/lecture.h"
#include "banc.h"
static musique_t M;
// `pas_` : de combien la musique avance d'une image à l'autre ; `val` : une valeur qui change à chaque image (ou rien)
static void mesurer(const char *nom, dessin_t *dessin, etat_t *E, int32_t pas_, int16_t *val, int alterne)
{
    const vue_t V = vue_dessin(HAUT, 4, 18); unsigned somme = 0, pire = 0; enum { IMAGES = 32 };
    const int16_t ici = val ? *val : 0;
    for (int i = 0; i < IMAGES; i++)
    {
        M.position = (uint32_t)(pas_ * i); for (int k = 0; k < 4; k++) M.note[k].age = pas_ * (i % 8); for (int k = 0; k < 3; k++) M.coup[k].age = pas_ * (i % 4);
        if (val) *val = (int16_t)(i & 1 ? alterne : ici);
        debut(); vider_vue(&V); dessin(&V, E, &M); const unsigned u = us(1); somme += u; if (u > pire) pire = u;
    }
    fprintf(stderr, "%s : %u us en moyenne, %u au pire\n", nom, somme / IMAGES, pire);
}
void banc_lecture(void)
{
    static lecture_t L = { .joue = true, .tempo = 124 };
    for (int k = 0; k < 4; k++) M.note[k] = (note_jouee_t){ .age = 0, .force = 100 };
    for (int k = 0; k < 3; k++) M.coup[k] = (coup_t){ .age = 0, .force = 127 };
    for (int i = 0; i < 5; i++) M.niveau[i] = 180;
    etat_t E = { .v = { 124, 51, 11, 0 }, .dits = { 0, 0, "B", "MAJOR" }, .actif = -1, .piste = -1, .plus = &L };
    mesurer("le metronome, la demo", dessin_metronome, &E, PAS(0.4), 0, 0);
    etat_t F = { .v = { 40, 75, 10, 6 }, .dits = { 0, 0, "A#", "HARM. MIN." }, .actif = -1, .piste = -1, .plus = &L };
    mesurer("le metronome, au plus charge", dessin_metronome, &F, PAS(0.9), 0, 0);
    etat_t C = { .v = { 0, 1, 0, 1 }, .dits = { "INT", "ON", "0", "MIDI" }, .actif = 0, .piste = -1, .plus = &L };
    mesurer("le coucou, ferme et ouvert", dessin_coucou, &C, PAS(0.6), 0, 0);
    static lecture_t X = { .joue = true, .recue = true };
    etat_t D = { .v = { 1, 1, 0, 1 }, .dits = { "EXT", "ON", "0", "MIDI" }, .actif = -1, .piste = -1, .plus = &X };
    mesurer("le coucou, l'oiseau dehors, les perles", dessin_coucou, &D, PAS(0.12), 0, 0);
    etat_t R = { .v = { 726, 50, 31, 70 }, .dits = { "6/16", "50", 0, "70" }, .actif = 0, .piste = -1, .plus = &L };
    mesurer("les ricochets, la demo", dessin_ricochets, &R, PAS(0.5), 0, 0);
    etat_t S = { .v = { 40, 127, 31, 127 }, .dits = { "1/16", "127", 0, "127" }, .actif = -1, .piste = -1, .plus = &L };
    mesurer("les ricochets, au plus charge", dessin_ricochets, &S, PAS(0.2), 0, 0);
    etat_t N = { .v = { 62 }, .actif = -1, .piste = -1 };
    mesurer("la pieuvre nouee", dessin_noeud, &N, 0, 0, 0);
    mesurer("la pieuvre nouee, le noeud qui se serre", dessin_noeud, &N, 0, &N.v[0], 100);
    static lecture_t Z = { .joue = false };
    etat_t H = { .actif = -1, .piste = -1, .plus = &Z };
    mesurer("la cheffe, a l'arret", dessin_chef, &H, 0, 0, 0);
    etat_t I = { .actif = -1, .piste = -1, .plus = &L };
    mesurer("la cheffe, en lecture", dessin_chef, &I, PAS(0.7), 0, 0);
}
