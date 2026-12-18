// TakoTakt DS : le projet (ce qui s'enregistre sur la carte).

#ifndef PROJET_H
#define PROJET_H

#include <stddef.h>

#include "accords.h"
#include "synthe.h"

#define PROJET_VERSION 6
#define NOM_MAX 24          // octets du nom (UTF-8), zéro final compris

// Choix de note d'un pas de la piste Basse
enum { BASSE_FOND, BASSE_TIERCE, BASSE_QUINTE, BASSE_SEPTIEME, BASSE_OCTAVE,
       BASSE_QUINTE_GRAVE, NB_CHOIX_BASSE };
extern const char *const NOMS_CHOIX_BASSE[NB_CHOIX_BASSE];

// Modes de la piste Arpège
enum { ARP_HAUT, ARP_BAS, ARP_HAUT_BAS, ARP_HASARD, NB_MODES_ARP };
extern const char *const NOMS_MODES_ARP[NB_MODES_ARP];

// Les noms des pistes, batterie comprise (PISTE_BATTERIE).
extern const char *const NOMS_PISTES[NB_PISTES + 1];
extern const char *const NOMS_PISTES_COURTS[NB_PISTES + 1];
extern const char *const NOMS_FUTS[NB_FUTS];
extern const char *const NOMS_SONS_FUT[NB_SONS_FUT];
// Les notes MIDI des fûts (General MIDI : C1, D1, F#1).
extern const uint8_t NOTES_FUTS[NB_FUTS];
// Le fût d'une note reçue : C et C# le kick, de D à F la caisse, de F# à B
// le charley (n'importe quelle octave).
int fut_de_note(int note);

typedef struct
{
    uint8_t on;
    uint8_t val;    // Mélodie : note MIDI ; Basse : choix (BASSE_…)
    uint8_t vel;    // 1 à 127
    uint8_t duree;  // en pas, 1 à 16
    uint8_t prob;   // chance de jouer, 0 à 100 %
} pas_t;

typedef struct
{
    pas_t pas[PAS_MAX];     // 16 jusqu'à la version 5
    uint8_t longueur;   // 1 à PAS_MAX pas
    uint8_t canal;      // canal MIDI, 0 à 15
    uint8_t sortie;     // SORTIE_SYNTHE | SORTIE_MIDI
    int8_t octave;      // −3 à +3
    uint8_t muet;
    uint8_t mode;       // Arpège : ARP_… ; Accords : égrenage (impulsions)
    uint8_t etendue;    // Arpège : 1 à 3 octaves
    uint8_t reserve;
    patch_t patch;
} piste_t;

// La batterie (version 4) : trois rangées de pas, une par fût, sur une même
// longueur ; ses sons sont calculés d'avance d'après « son ».
typedef struct
{
    pas_t pas[NB_FUTS][PAS_MAX];    // val et duree ne servent pas ; 16 jusqu'à la version 5
    uint8_t longueur;   // 1 à PAS_MAX pas
    uint8_t canal;      // canal MIDI (9 : le canal 10 de la batterie)
    uint8_t sortie;     // SORTIE_SYNTHE | SORTIE_MIDI
    uint8_t muet;
    uint8_t son[NB_FUTS][NB_SONS_FUT];
    // L'envoi de chaque fût vers l'écho, 0 à 127. Il occupe 3 des 4 octets
    // de réserve de la version 4, toujours nuls jusque-là : un projet
    // enregistré avant se relit sans écho sur la batterie.
    uint8_t echo[NB_FUTS];
    uint8_t reserve;
    // Version 5
    uint8_t modele[NB_FUTS];    // le son de chaque fût, rang dans NOMS_MODELES
    uint8_t muets;              // les fûts coupés : bit 0 le kick, 1 la caisse, 2 le charley
    uint8_t reserve5[4];
} batterie_t;

typedef struct
{
    char magie[4];      // "SYDS"
    uint16_t version;
    uint16_t taille;
    char nom[NOM_MAX];  // version 2
    uint16_t tempo;     // 40 à 240 BPM
    uint8_t swing;      // 50 à 75 % : où tombe le pas impair dans sa paire (50 : droit)
    uint8_t tonique;    // 0 (Do) à 11
    uint8_t mode;       // rang dans NOMS_MODES
    uint8_t nb_accords; // 1 à NB_ACCORDS
    uint8_t horloge;    // 0 : interne, 1 : externe (MIDI)
    uint8_t envoi_horloge;
    uint8_t echo_temps; // en pas, 1 à 16
    uint8_t echo_retour;
    uint8_t echo_niveau;
    uint8_t volume;
    uint8_t septiemes;  // les degrés donnent des accords de septième
    uint8_t solo;       // un seul instrument (version 3) : les pistes jouent le son de la 1re
    uint8_t reserve[2];
    accord_t accords[NB_ACCORDS];
    piste_t pistes[NB_PISTES];
    batterie_t batterie;    // version 4
} projet_t;

// Les octets d'un projet des versions 3 à 5, qui avaient 16 pas par piste :
// la version 5 ; la 4, sans le son choisi ni les fûts coupés de la
// batterie ; la 3, sans la batterie.
#define PAS_V5    16
#define TAILLE_V5 924
#define TAILLE_V4 916
#define TAILLE_V3 656

#define SWING_DROIT 50
#define SWING_MAX 75

void projet_defaut(projet_t *p);
void projet_vide(projet_t *p);
// La batterie d'un projet vide : aucun pas, les sons de départ.
void batterie_vide(batterie_t *b);
// Remet dans leurs bornes les valeurs d'un projet lu. Rend 0 s'il est illisible.
int projet_valider(projet_t *p);
// Relit un projet enregistré (version 1, sans nom ; 2, avec 32 réglages par
// patch et le swing en impulsions ; 3, sans batterie ; 4, sans le son choisi
// des fûts ; 5, avec 16 pas ; ou 6). Les pas qu'une version d'avant n'avait
// pas sont éteints, et la longueur reste la sienne. Rend 0 s'il est
// illisible ; sinon le projet est validé.
int projet_relire(const void *octets, size_t taille, projet_t *p);
// Le nom d'un fichier de projet d'après ses premiers octets (au moins
// PROJET_ENTETE) ; rend 0 si ce n'est pas un projet.
#define PROJET_ENTETE (8 + NOM_MAX)
int projet_nom_de(const void *octets, size_t taille, char *nom);
// Remet un nom dans les règles : UTF-8 coupé proprement, sans caractère de
// contrôle, espaces de bord ôtés ; « Sans titre » s'il ne reste rien.
void nom_propre(char *nom);

#endif
