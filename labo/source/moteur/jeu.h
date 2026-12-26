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
// Les syllabes de PLAY › KEYS (modele/parole.h), sur une machine forte ; ailleurs aucune
// n'est dite, et rien ne se choisit.
int jeu_talk_dite(void);            // celle qu'on entend, sinon la dernière dite ; −1 : aucune
bool jeu_talk_sonne(void);          // on l'entend
int jeu_talk_suivante(void);        // celle que dira la prochaine note
int jeu_talk_note_de(int k);        // la note qui a dit celle-ci à ce tour ; −1 : aucune encore
void jeu_talk_choisir(int k);       // la prochaine note dira celle-ci
void jeu_talk_quitter(void);        // le son n'est plus un TALK : la glisse du patch revient

// CLOUD (T19)
bool jeu_cloud_note(const son_t *s, int note, int velocite);
bool jeu_cloud_fin(const son_t *s, int note);
void jeu_cloud_bloc(const son_t *s);
// Les gestes de PLAY › TOUCH, le nuage sous le stylet : par-dessus les réglages,
// sans y toucher. « place » de 0 à 127, en travers de la prise (celle de PLACE) ;
// « taille » de 0 à 127, les grains de 5 à 500 ms. Poser lance la note de la
// prise, sauf si la phrase joue. Levé, tout revient, sauf sous FREEZE : l'endroit
// reste (et la note de la page avec lui) jusqu'à FREEZE éteint, la page quittée,
// ou un réglage du nuage qui le reprend. Sur la DS, qui ne calcule pas les
// grains, seule la note de la prise part.
void jeu_cloud_toucher(int place, int taille);  // posé, puis à chaque image tant qu'il l'est
void jeu_cloud_lever(void);
void jeu_cloud_geler(bool gele);                // FREEZE
void jeu_cloud_taire(void);                     // START : la note de la page se lâche, l'endroit reste
void jeu_cloud_quitter(void);                   // la page s'en va : plus rien, FREEZE éteint
typedef struct
{
    bool gele, touche, tenu;    // FREEZE ; le stylet posé ; un endroit par-dessus les réglages
    bool note;                  // la note de la page sonne
    int place, taille;          // celui qu'on tient
} jeu_cloud_t;
jeu_cloud_t jeu_cloud_etat(void);

// PAD (T20)
bool jeu_pad_note(const son_t *s, int note, int velocite);
bool jeu_pad_fin(const son_t *s, int note);
void jeu_pad_bloc(const son_t *s);

// TAPE (T21)
bool jeu_tape_note(const son_t *s, int note, int velocite);
bool jeu_tape_fin(const son_t *s, int note);
void jeu_tape_bloc(const son_t *s);

// Les gestes de PLAY › TAPE, la bande sous le stylet (moteur/bande.h). La bande ne
// bouge que si une note la joue : poser le stylet lance la note de la prise (à sa
// touche, 100 % est la vitesse d'enregistrement), qui reste tenue après le levé
// jusqu'à jeu_tape_arreter, ou jusqu'au bout de la prise sans boucle.
void jeu_tape_poser(void);          // le stylet se pose sur la bande : elle s'arrête sous lui
void jeu_tape_tirer(int trames);    // à chaque image tant qu'il est posé (0 : il n'a pas bougé) ;
                                    // positif : la prise joue vers l'avant, en trames de la prise
void jeu_tape_lacher(void);         // levé : elle file, puis revient à sa vitesse en SPIN
void jeu_tape_arreter(void);        // la note de la page se lâche (START, la page quittée)
bool jeu_tape_tient(void);          // la note de la page sonne
// Les touches de la page. BRAKE tient tant qu'on l'appuie ; REVERSE et HALF basculent.
void jeu_tape_frein(bool frein);
void jeu_tape_renverser(void);
void jeu_tape_ralentir(void);
// Ce que la page allume et écrit. « vitesse » : celle de la note qui sonne, en %,
// signée, SPIN compris ; 0 : rien ne sonne.
typedef struct
{
    bool frein, envers, demi, tenue;
    int vitesse;
} jeu_tape_t;
jeu_tape_t jeu_tape_etat(void);

#endif
