// TakoTakt Lab : ce qui joue pendant qu'on règle (PLAY, fiche L16). Sans
// libnds : compilé aussi sur le Mac.
//
// Trois sortes de notes, qui peuvent se partager une même hauteur : la phrase
// (START), l'accord d'essai (Y tenu) et le clavier de PLAY (le stylet, et
// HOLD). Une note ne s'éteint que quand plus personne ne la tient.
//
// Ce que START joue dépend du type du son qu'on entend, puis de PHRASE (fiche T22) :
//  - un KIT, son motif (BEAT ; modele/motif.h), une LOOP, ses tranches dans leur
//    ordre, quelle que soit PHRASE ;
//  - sinon YOURS, TRACK ou DRONE (modele/phrase_plus.h), ou les phrases d'ici
//    (CHORD, CHORDS, ARP, BASS, LEAD) : quatre mesures, en boucle.
// Changé en route, l'un s'arrête et l'autre part de son début.
//
// Tout se compte en trames du son : phrase_bloc avance de BLOC trames, à
// PHRASE_NOIRE impulsions par noire au TEMPO de PLAY. Rien n'y passe par les images.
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

void phrase_lancer(void);       // START (TRACK relit sa piste : un fichier de la carte)
void phrase_arreter(void);
bool phrase_joue(void);
// Appelée par le moteur avant chaque bloc du son (BLOC trames de plus) : c'est
// là que la phrase compte son temps et joue ses notes (labo_note_on).
void phrase_bloc(void);
// Le fondu de DRONE, pour le bloc que phrase_bloc vient de préparer : le gain de tout
// ce que joue le synthé, sur 4096, de sa première trame à sa dernière. 4096 et 4096 :
// rien à faire. Arrêté en plein fondu, il reste où il est tant que la relâche sonne,
// et remonte ensuite, ou dès qu'une autre note part.
#define PHRASE_GAIN_UN 4096
void phrase_gain(int *de, int *a);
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
#define PHRASE_NOTES_MAX 128
// Les notes de la phrase choisie (PHRASE), d'après les réglages du son ; rend leur
// nombre. TRACK : la mesure qu'on entend.
int phrase_notes(phrase_note_t *notes, int max);
// Ce que montre phrase_notes, en impulsions : quatre mesures ; une, deux ou quatre pour
// YOURS ; une pour TRACK.
int phrase_longueur(void);
// L'impulsion en cours, dans cette longueur ; −1 : rien ne joue, ou pas elle (un motif,
// une boucle), ou RECORD attend la première note.
int phrase_place(void);
// Ce que dit la première ligne en haut : les accords de la phrase (« Dmaj7 C#m7 D#/F# Dmaj7 »).
#define PHRASE_TEXTE 40
void phrase_accords(char buf[PHRASE_TEXTE]);

// YOURS (elle est au son : detail_types_t). RECORD arme la prise : le clic part, la
// première touche du clavier la commence, et au bout de ses mesures elle tourne
// (yours_etat, phrase_plus.h, dit où elle en est ; phrase_arreter l'arrête). Faux : le
// Lab se tait, ou ce son joue un motif ou une boucle.
bool phrase_enregistrer(void);
void phrase_effacer(void);      // CLEAR
bool phrase_yours_vide(void);

// TRACK : relire la piste (le projet du détail des types, R_PLAY_TRACK) si ce n'est pas
// celle qu'on a. Lit la carte : au choix, jamais à chaque image. Faux : rien à jouer (pas
// de projet, ou il n'est plus là).
bool phrase_piste_ouvrir(void);
void phrase_piste_oublier(void);        // elle a pu changer sur la carte : la relire la prochaine fois
const char *phrase_piste_projet(void);  // le nom du projet lu ; "" : aucun
int phrase_piste_tempo(void);           // son tempo ; 0 : aucun

// RECORD de SLICES : ce qu'on touche (boucle_toucher) s'écrit dans l'ordre YOURS du son.
void phrase_boucle_prise(bool prise);

// Le clavier de PLAY. Les notes sont en MIDI (60 = C3). Sans HOLD, la note suit
// le stylet ; avec HOLD, toucher une touche la garde, la retoucher la lâche.
// Éteindre HOLD lâche tout ce qui était gardé. Pendant RECORD, ce qu'il joue
// s'écrit dans YOURS.
void clavier_poser(int note, int velocite);     // le stylet se pose
void clavier_glisser(int note, int velocite);   // il passe sur une autre touche (sans HOLD)
void clavier_lever(void);                       // il se lève
void clavier_tout_lacher(void);                 // ce que le stylet et HOLD tiennent
bool clavier_tenue(int note);
// Les notes que tient le clavier, de la plus grave à la plus aiguë ; rend leur
// nombre (les premières « max » sont écrites).
int clavier_notes(int *notes, int max);

#endif
