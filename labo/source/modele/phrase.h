// TakoTakt Lab : ce qui joue pendant qu'on règle (PLAY, fiche L16). Sans
// libnds : compilé aussi sur le Mac.
//
// Trois sortes de notes, qui peuvent se partager une même hauteur : la phrase
// (START), l'accord d'essai (Y tenu) et le clavier de PLAY (le stylet, et
// HOLD). Une note ne s'éteint que quand plus personne ne la tient.
//
// La phrase fait quatre mesures et tourne en boucle. Elle se compte en trames
// du son : phrase_bloc avance de BLOC trames, à PHRASE_NOIRE impulsions par
// noire au TEMPO de PLAY. Rien n'y passe par les images.
//
// Pendant un rendu et micro ouvert (labo_est_muet), rien ne joue : la phrase
// s'arrête, les notes du clavier sont lâchées.

#ifndef MODELE_PHRASE_H
#define MODELE_PHRASE_H

#include "labo.h"

#define PHRASE_NOIRE 96                         // impulsions par noire
#define PHRASE_MESURE (4 * PHRASE_NOIRE)
#define PHRASE_MESURES 4
#define PHRASE_LONGUEUR (PHRASE_MESURES * PHRASE_MESURE)

void phrase_lancer(void);       // START
void phrase_arreter(void);
bool phrase_joue(void);
// Appelée par le moteur avant chaque bloc du son (BLOC trames de plus) : c'est
// là que la phrase compte son temps et joue ses notes (labo_note_on).
void phrase_bloc(void);
// Y tenu, Y lâché : l'accord d'essai (l'accord de KEY, à OCTAVE), où qu'on soit.
void phrase_essai(bool tenu);
bool phrase_essai_tenu(void);

// Pour la page Phrase

// Une note de la phrase : de quelle impulsion à quelle impulsion (LENGTH
// compris, les notes liées réunies en une).
typedef struct
{
    int16_t debut, fin;
    uint8_t note;
} phrase_note_t;
#define PHRASE_NOTES_MAX 64
// Les notes des quatre mesures de la phrase choisie, d'après les réglages du
// son ; rend leur nombre.
int phrase_notes(phrase_note_t *notes, int max);
// L'impulsion en cours (0 à PHRASE_LONGUEUR − 1) ; −1 : rien ne joue.
int phrase_place(void);
// Ce que dit la première ligne en haut : les accords de la phrase (« Dmaj7 C#m7 D#/F# Dmaj7 »).
#define PHRASE_TEXTE 40
void phrase_accords(char buf[PHRASE_TEXTE]);

// Le clavier de PLAY. Les notes sont en MIDI (60 = C3). Sans HOLD, la note suit
// le stylet ; avec HOLD, toucher une touche la garde, la retoucher la lâche.
// Éteindre HOLD lâche tout ce qui était gardé.
void clavier_poser(int note, int velocite);     // le stylet se pose
void clavier_glisser(int note, int velocite);   // il passe sur une autre touche (sans HOLD)
void clavier_lever(void);                       // il se lève
void clavier_tout_lacher(void);                 // ce que le stylet et HOLD tiennent
bool clavier_tenue(int note);
// Les notes que tient le clavier, de la plus grave à la plus aiguë ; rend leur
// nombre (les premières « max » sont écrites).
int clavier_notes(int *notes, int max);

#endif
