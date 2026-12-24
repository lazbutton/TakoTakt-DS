// TakoTakt Lab : ce qui joue pendant qu'on règle (PLAY, fiche L16).
//
// Le socle pose ce fichier avec ce que lui et les pages appellent ; L16 le
// remplit (Chord, Chords, Arp, Bass, Lead, comptés en trames du son). D'ici
// là : START tient une note, Y l'accord d'essai.

#ifndef MODELE_PHRASE_H
#define MODELE_PHRASE_H

#include "labo.h"

void phrase_lancer(void);       // START
void phrase_arreter(void);
bool phrase_joue(void);
// Appelée par le moteur avant chaque bloc du son (BLOC trames de plus) : c'est
// là que la phrase compte son temps et joue ses notes (labo_note_on).
void phrase_bloc(void);
// Y tenu, Y lâché : l'accord d'essai, où qu'on soit.
void phrase_essai(bool tenu);
bool phrase_essai_tenu(void);

#endif
