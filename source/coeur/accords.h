// TakoTakt DS : accords, gammes et degrés.

#ifndef ACCORDS_H
#define ACCORDS_H

#include "commun.h"

#define NOTES_ACCORD_MAX 6

typedef struct
{
    uint8_t fond;       // fondamentale, 0 (Do) à 11 (Si)
    uint8_t qualite;    // rang dans QUALITES
    uint8_t renv;       // renversement, 0 à 3
    uint8_t voicing;    // rang dans NOMS_VOICINGS
    int8_t octave;      // octave de la fondamentale (C3 = MIDI 60)
    uint8_t duree;      // en temps (noires), 1 à 16
} accord_t;

typedef struct
{
    const char *nom;    // suffixe : "", "m", "7", "maj7"…
    uint8_t n;
    int8_t iv[5];       // intervalles depuis la fondamentale
} qualite_t;

extern const qualite_t QUALITES[];
extern const int NB_QUALITES;

#define NB_VOICINGS 4
extern const char *const NOMS_VOICINGS[NB_VOICINGS];

#define NB_MODES 7
extern const char *const NOMS_MODES[NB_MODES];

// Les notes de l'accord, de la plus grave à la plus aiguë. Rend leur nombre.
int accord_notes(const accord_t *a, uint8_t notes[NOTES_ACCORD_MAX]);

// Place les notes de « a » au plus près de celles de l'accord d'avant : son renversement, son octave et « + Basse », la
// fondamentale restant dessous. Sa fondamentale, sa qualité et sa durée ne changent pas.
void accord_lier(const accord_t *avant, accord_t *a);

// « Dom7 », « Sol7/Si » (renversé : la basse après la barre).
void accord_nom(const accord_t *a, char *buf);

// L'accord du degré (0 à 6) d'une tonalité, en triade ou avec sa septième.
// Ne change que la fondamentale et la qualité.
void accord_degre(int tonique, int mode, int degre, bool septieme, accord_t *a);

// « I », « ii », « vii° », « V7 »…
void texte_degre(int mode, int degre, bool septieme, char *buf);

// Reconnaît l'accord de notes jouées (2 à 6). Rend 1 si une qualité connue
// correspond ; remplit alors fondamentale, qualité, renversement et octave.
int accord_reconnaitre(const uint8_t *notes, int n, accord_t *a);

// La note est-elle dans la gamme ? Et la plus proche dans la gamme.
bool gamme_contient(int note, int tonique, int mode);
int gamme_proche(int note, int tonique, int mode, int sens);

#endif
