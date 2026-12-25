// TakoTakt Lab : ce qu'un type de sampling fait en jouant (PLAN-TYPES.md, fiche
// T00). Sans libnds : compilé aussi sur le Mac.
//
// Chaque type a son fichier, moteur/jeu_<type>.c, que sa fiche remplit sans
// ouvrir moteur.c, qui les branche une fois :
//
//  - jeu_<type>_note : une note part (labo_note_on : la phrase, le clavier, les
//    pads). Vrai : le type l'a jouée lui-même, ou n'en veut pas ; faux : le
//    socle la joue (synthe_note_on). La note et la vélocité sont déjà bornées ;
//  - jeu_<type>_fin : elle finit (labo_note_off). Vrai : le type s'en charge ;
//  - jeu_<type>_bloc : avant chaque bloc du direct, après la phrase et avant le
//    synthé : ce qui avance au rythme du bloc (une vitesse qui monte, une place
//    qui dérive). Hors de la boucle chaude : un appel par bloc.
//
// « s » est le son qu'on entend (le départ sous X tenu), dont la source est une
// prise et le type celui du fichier : une source d'oscillateurs ne passe pas
// par ici. Rien de tout cela pendant un rendu en sample, ni quand le Lab se
// tait.
//
// Un jeu parle au synthé (coeur/synthe.h, et moteur/bande.h pour la bande) ; les
// pages, jamais : LES GESTES D'UNE PAGE (un pad frappé, la bande tirée, la place
// d'un nuage sous le stylet) sont des fonctions de jeu_<type>.c, déclarées ici,
// sous le nom de leur type. Une fiche n'ajoute de lignes que dans sa part.
//
// Ce que le socle rend d'abord : rien de plus que le sampler. Chaque note part
// et finit comme avant.

#ifndef MOTEUR_JEU_H
#define MOTEUR_JEU_H

#include "labo.h"

// NOTE (T11)
bool jeu_note_note(const son_t *s, int note, int velocite);
bool jeu_note_fin(const son_t *s, int note);
void jeu_note_bloc(const son_t *s);

// KIT (T12)
bool jeu_kit_note(const son_t *s, int note, int velocite);
bool jeu_kit_fin(const son_t *s, int note);
void jeu_kit_bloc(const son_t *s);

// LOOP (T14)
bool jeu_loop_note(const son_t *s, int note, int velocite);
bool jeu_loop_fin(const son_t *s, int note);
void jeu_loop_bloc(const son_t *s);

// WAVE (T16)
bool jeu_wave_note(const son_t *s, int note, int velocite);
bool jeu_wave_fin(const son_t *s, int note);
void jeu_wave_bloc(const son_t *s);
// Où en est la dernière note dans la table, de 0 à 65 535 ; −1 : aucune n'y joue.
int jeu_wave_place(void);

// PLUCK (T17)
bool jeu_pluck_note(const son_t *s, int note, int velocite);
bool jeu_pluck_fin(const son_t *s, int note);
void jeu_pluck_bloc(const son_t *s);

// TALK (T18)
bool jeu_talk_note(const son_t *s, int note, int velocite);
bool jeu_talk_fin(const son_t *s, int note);
void jeu_talk_bloc(const son_t *s);

// CLOUD (T19)
bool jeu_cloud_note(const son_t *s, int note, int velocite);
bool jeu_cloud_fin(const son_t *s, int note);
void jeu_cloud_bloc(const son_t *s);

// PAD (T20)
bool jeu_pad_note(const son_t *s, int note, int velocite);
bool jeu_pad_fin(const son_t *s, int note);
void jeu_pad_bloc(const son_t *s);

// TAPE (T21)
bool jeu_tape_note(const son_t *s, int note, int velocite);
bool jeu_tape_fin(const son_t *s, int note);
void jeu_tape_bloc(const son_t *s);

#endif
