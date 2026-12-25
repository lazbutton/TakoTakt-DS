// TakoTakt Lab : la bande, pour TAPE (sa page, la bande sous le stylet) et pour
// LOOP › FOLLOW Speed. La prise se lit d'un trait à une vitesse qui s'ajoute à celle
// de la note, se lance et s'arrête, et se tire à la main.
//
// Tout le calcul est dans le cœur (synthe_bande, source/coeur/synthe.h, qui dit ce que
// font les bouts, la boucle et une bande qui change de sens sous une note tenue) : il
// avance avec les blocs. Rien n'est donc à appeler avant chaque bloc, et labo_son
// (X tenu, un autre son) retrouve la bande où elle en était.
//
// Qui l'appelle : jeu_tape.c et jeu_loop.c, jamais une page. Rien ne l'éteint tout
// seul : quand le son n'est plus une bande (un autre type, FOLLOW sur autre chose),
// c'est à qui règle le moteur d'appeler bande_regler(NULL).
//
// TAPE, à chaque réglage de son bloc et à chaque son qui arrive :
//     bande_regler(&(bande_reglages_t){ .vitesse = bande_pourcent(SPEED), .spin_ms = SPIN, .age = AGE });
// LOOP › FOLLOW Speed, à chaque changement d'un des deux tempos :
//     bande_regler(&(bande_reglages_t){ .vitesse = bande_tempo(TEMPO de PLAY, TEMPO de la boucle) });
// PLAY › TAPE : bande_poser() au stylet posé (une note tenue : qui l'appelle la joue,
// avant ou après), bande_tirer(trames) à chaque image tant qu'il l'est, même immobile,
// bande_lacher() au levé.

#ifndef BANDE_H
#define BANDE_H

#include "coeur/synthe.h"

typedef struct
{
    int32_t vitesse;    // SPEED, sur BANDE_UN : bande_pourcent ou bande_tempo ; négative, elle recule
    int spin_ms;        // SPIN : le temps qu'elle met à se lancer, à s'arrêter, à changer de vitesse ; 0 à 16 000
    int age;            // AGE : 0 (neuve, rien ne se calcule) à 100
} bande_reglages_t;

// Des % en vitesse (−200 à 200, jusqu'à ±800).
int32_t bande_pourcent(int pourcent);
// La vitesse qui fait suivre « joue » à une boucle prise à « pris » : deux tempos dans
// la même unité (des BPM, des dixièmes…). Assez juste pour qu'une boucle de 8 s ne
// s'écarte pas d'un quart de milliseconde. Un des deux à 0 : 100 %.
int32_t bande_tempo(int joue, int pris);

// Les réglages ; NULL : plus de bande. Redits pareils, ils ne changent rien.
void bande_regler(const bande_reglages_t *r);
bool bande_allumee(void);

// Les touches de PLAY › TAPE. Ce ne sont pas des réglages : labo_silence, le micro
// ouvert et un rendu en sample les lâchent toutes, et le stylet avec. Une page lit donc
// ici ce qu'elle allume, et n'en garde rien.
void bande_freiner(bool frein);     // BRAKE : elle s'arrête en SPIN ; lâché, elle repart de même
void bande_renverser(bool envers);  // REVERSE : elle se retourne en SPIN, où elle est
void bande_ralentir(bool demi);     // HALF : la moitié de sa vitesse, une octave plus bas
bool bande_freinee(void);
bool bande_renversee(void);
bool bande_ralentie(void);

// Le stylet. « trames » : ce que la bande doit avancer depuis l'image d'avant, en trames
// de la prise (prise_freq() par seconde) ; positif : la prise joue vers l'avant, la
// bande glisse donc vers la gauche sous la tête. Au bout de la prise elle glisse : ce
// qu'on tire au-delà est perdu, et le geste inverse la reprend aussitôt.
void bande_poser(void);
void bande_tirer(int trames);
void bande_lacher(void);
bool bande_tenue(void);

// Pour l'écran : la vitesse de la dernière note, en %, SPIN compris (0 : rien ne
// sonne). La place de la tête, elle, est celle que rend déjà prise_tete().
int bande_vitesse(void);

// WOW, 0 à 100 : le pleurage est le LFO du patch sur la hauteur. Écrit dans « p » ses
// trois réglages (P_LFO_FORME, P_LFO_VITESSE, P_LFO_HAUTEUR), que l'appelant donne à
// son_regler : un sinus à 0,7 Hz, de ±9 centièmes (dès 1) à ±75. TakoTakt DS le joue
// aussi. À 0, seule la hauteur est remise à 0 : la forme et la vitesse restent.
void bande_wow(int wow, patch_t *p);

#endif
