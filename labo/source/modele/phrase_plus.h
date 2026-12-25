// TakoTakt Lab : les phrases de plus de PLAY (fiche T03), à côté de celles de
// phrase.c. Sans libnds ni écran : compilé aussi sur le Mac.
//
//  - YOURS : ce qu'on a joué sur KEYS pendant une, deux ou quatre mesures ;
//  - TRACK : les pas d'une piste d'un projet de la carte, lu sans jamais l'écrire ;
//  - DRONE : un accord tenu, qui entre en fondu.
//
// Comme motif.h : l'appelant donne les réglages, chaque bloc rend les notes à
// jouer (a_jouer_t), chacune à sa trame ; rien ici n'appelle le synthé. Les
// places et les durées pour l'écran sont en impulsions de phrase.h
// (PHRASE_NOIRE par noire).

#ifndef MODELE_PHRASE_PLUS_H
#define MODELE_PHRASE_PLUS_H

#include "coeur/accords.h"
#include "modele/motif.h"
#include "modele/phrase.h"

// ---------------------------------------------------------------------------
// YOURS (Note-Phrase-Yours)

// GRID, par rang. Les notes sont gardées comme elles ont été jouées : GRID ne les
// cale qu'à la lecture, et se change après coup.
enum { GRILLE_LIBRE, GRILLE_8, GRILLE_16, NB_GRILLES };
// BARS, par rang : 1, 2 ou 4 mesures.
static inline int yours_mesures(int choix) { return 1 << borner(choix, 0, 2); }

typedef struct
{
    uint16_t debut, duree;  // en impulsions depuis le début ; durée 0 : encore tenue (pendant la prise)
    uint8_t note, velocite;
} yours_note_t;
#define YOURS_NOTES 64

// La phrase, à garder avec le son : 388 octets, tout à zéro une phrase vide.
typedef struct
{
    uint8_t nb;             // de notes, dans l'ordre où elles ont été jouées
    uint8_t mesures;        // ce qu'a duré la prise
    uint8_t reserve[2];
    yours_note_t notes[YOURS_NOTES];
} phrase_yours_t;
_Static_assert(sizeof(phrase_yours_t) == 388, "YOURS de PHRASE dans la recette");

typedef struct
{
    int tempo;              // 40 à 240
    int grille;             // GRILLE_…
    int mesures;            // 1, 2 ou 4 : ce que dure la prise ; moins que la phrase : elle est coupée là
    int longueur;           // 10 à 100 : NOTE LENGTH, en % de chaque note
    bool clic;              // pendant la prise seulement
} yours_t;

void yours_effacer(phrase_yours_t *y);      // CLEAR
void yours_valider(phrase_yours_t *y);      // relue d'un fichier : dans ses bornes

void yours_lancer(void);                    // START
int yours_arreter(phrase_yours_t *y, a_jouer_t notes[A_JOUER_MAX]);
bool yours_joue(void);
int yours_bloc(const yours_t *r, phrase_yours_t *y, a_jouer_t notes[A_JOUER_MAX]);

// RECORD : le clic part, et la prise attend la première note (le temps d'aller sur
// KEYS). Elle commence au temps du clic le plus proche de cette note (sans clic :
// à la note) ; alors seulement la phrase d'avant s'efface. Au bout de ses mesures,
// elle tourne. yours_arreter avant la fin garde ce qui a été joué.
void yours_armer(void);
enum { YOURS_ARRET, YOURS_ARMEE, YOURS_PRISE, YOURS_JOUE };
int yours_etat(void);
// Une touche de KEYS posée, levée, pendant la prise (sinon, rien). Le clavier la
// fait sonner lui-même. « retard » : les trames calculées et pas encore entendues
// (beat_taper). Faux : pas notée (pas de prise, ou YOURS_NOTES déjà). Continuer
// d'appeler yours_lever quand la phrase tourne : une note jouée juste avant la fin,
// que GRID cale sur le premier temps, garde ainsi sa durée.
bool yours_poser(const yours_t *r, phrase_yours_t *y, int note, int velocite, int retard);
void yours_lever(const yours_t *r, phrase_yours_t *y, int note, int retard);

// Pour l'écran : les notes calées, comme elles se joueront ; ce qu'elles durent en
// tout ; où l'on en est (−1 : rien ne joue, ou la prise attend).
int yours_notes(const yours_t *r, const phrase_yours_t *y, phrase_note_t *notes, int max);
int yours_longueur(const yours_t *r, const phrase_yours_t *y);
int yours_place(void);

// ---------------------------------------------------------------------------
// TRACK (Note-Phrase-Track)

// D'où vient la phrase, à garder avec le son : 33 octets. Le projet n'est pas
// recopié ; s'il n'est plus sur la carte, TRACK est vide.
typedef struct
{
    char fichier[FICHIER_MAX];      // sans « .sds » ; "" : aucun
    uint8_t piste;                  // PISTE_ACCORDS à PISTE_MELODIE
} track_source_t;
_Static_assert(sizeof(track_source_t) == 33, "la source de TRACK dans la recette");

// Ce qu'il faut d'un projet pour jouer une de ses pistes.
typedef struct
{
    char projet[NOM_MAX];           // son nom
    uint8_t piste;
    uint8_t longueur;               // en pas ; 0 : rien à jouer
    int8_t octave;
    uint8_t mode, etendue;          // de l'arpège ; « mode » des accords : l'égrenage
    uint8_t swing, nb_accords;
    uint16_t tempo;                 // celui du projet, à proposer pour TEMPO
    accord_t accords[NB_ACCORDS];
    pas_t pas[PAS_MAX];
} track_t;

void track_prendre(track_t *t, const projet_t *p, int piste);
// La même, relue de la carte (carte_projet, qui n'ouvre qu'en lecture). Faux, et
// « t » est vide : pas de carte, pas de projet, illisible. Lire la carte peut faire
// décrocher le son : au choix du projet ou de la piste, jamais à chaque image.
bool track_ouvrir(track_t *t, const track_source_t *s);
bool track_vide(const track_t *t);      // aucun pas allumé

void track_lancer(void);
int track_arreter(a_jouer_t notes[A_JOUER_MAX]);
bool track_joue(void);
// Les pas, comme TakoTakt DS les joue : l'accord en cours, l'arpège qui repart avec
// lui, l'égrenage, le swing et la chance du projet. Une piste coupée joue quand
// même. « octaves » : OCTAVE, par-dessus celle de la piste.
int track_bloc(const track_t *t, int tempo, int octaves, a_jouer_t notes[A_JOUER_MAX]);

// Pour l'écran. Le cycle : les pas après lesquels tout se répète (la piste et la
// progression ensemble). Le pas en cours, de 0 ; −1. Les notes de « nb » pas (64 au
// plus) à partir du pas « de », comptées de celui-ci, sans le swing ; la chance n'y
// joue pas, et l'arpège au hasard y monte.
int track_cycle(const track_t *t);
int track_place(void);
int track_notes(const track_t *t, int octaves, int de, int nb, phrase_note_t *notes, int max);

// ---------------------------------------------------------------------------
// DRONE (Cloud-Phrase)

enum { ACCORD_QUINTE, ACCORD_MINEUR, ACCORD_MINEUR_9, ACCORD_MAJEUR, ACCORD_MAJEUR_9, NB_ACCORDS_DRONE };
#define DRONE_NOTES 5
#define DRONE_MESURES 4             // sans HOLD : l'accord sonne trois mesures, se tait la quatrième, et rentre

typedef struct
{
    int tonique, octave;            // KEY (0 : Do), OCTAVE (1 à 5) ; l'accord part de l'octave du dessous, comme Y
    int accord;                     // ACCORD_…
    int velocite;
    int fondu;                      // FADE IN, en dixièmes de seconde, 0 à 50
    int tempo;
    bool tenu;                      // HOLD
} drone_t;

void drone_lancer(void);
int drone_arreter(a_jouer_t notes[A_JOUER_MAX]);
bool drone_joue(void);
// Changer KEY, OCTAVE ou CHORD en jouant passe à l'accord neuf, sans fondu ; les
// notes communes restent.
int drone_bloc(const drone_t *r, a_jouer_t notes[A_JOUER_MAX]);
// Le fondu : le gain du son pour le bloc que drone_bloc vient de préparer, sur 4096.
// Les notes, elles, partent à leur force. Arrêté en plein fondu, il continue de
// monter tant qu'on appelle drone_bloc : à faire jusqu'à 4096, pour que la relâche ne
// saute pas.
int drone_gain(void);
int drone_accord(const drone_t *r, uint8_t notes[DRONE_NOTES]);     // de la plus grave ; rend leur nombre
int drone_place(void);              // en impulsions, dans ses quatre mesures ; −1

#endif
