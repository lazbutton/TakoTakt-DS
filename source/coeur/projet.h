// TakoTakt DS : le projet (ce qui s'enregistre sur la carte).

#ifndef PROJET_H
#define PROJET_H

#include <stdbool.h>
#include <stddef.h>

#include "accords.h"
#include "synthe.h"

#define PROJET_VERSION 11
#define NOM_MAX 24          // octets du nom (UTF-8), zéro final compris
#define FICHIER_MAX 32      // octets du nom d'un fichier, sans « .sds » (ni « .son »), zéro final compris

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
    uint8_t duree;  // en pas, 1 à 16 ; un pas de batterie : ses frappes, 1 à FRAPPES_MAX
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
    // val ne sert pas ; duree compte les frappes du pas (1 dans tous les
    // projets d'avant : ils se relisent tels quels) ; 16 pas jusqu'à la version 5
    pas_t pas[NB_FUTS][PAS_MAX];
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
    // Version 7 : toute la batterie, comme une piste à la table de mixage
    // (Live › Mixage), son volume et son envoi vers l'écho, par-dessus ceux
    // de chaque fût (100 : tels quels), pris à chaque frappe.
    uint8_t volume;             // 0 à 127
    uint8_t envoi;              // 0 à 127
    uint8_t reserve7[2];
} batterie_t;

// Le set de Live (version 7) : des scènes. Une scène dit ce qui joue, les
// cibles des coupures (bit 0 à 3 : les pistes ; 4 : la batterie ; 5 à 7 :
// le kick, la caisse et le charley), et la longueur de son cycle. Elle
// tourne en boucle jusqu'à ce qu'une autre parte, au premier temps d'une
// mesure : la suivante, aux 4 mesures de celle qui joue ou à la fin de son
// cycle (depart).
#define NB_SCENES 8
// Les progressions d'accords (version 11) : huit, A à H, de NB_ACCORDS accords au plus. Chaque scène joue la sienne
// (scene_t.progression) ; plusieurs scènes peuvent jouer la même. A est celle du morceau, la seule d'avant.
//
// La règle, la même que celle de l'Atelier (mac/app/src/modele/suites.ts) : A se compte depuis le début du morceau, et une
// scène la prend où elle en est ; les autres commencent avec leur scène, à son premier temps, et tournent tant qu'elle dure.
// Une seule fonction la dit : projet_accord_a.
#define NB_PROGRESSIONS 8
// Le sampler (version 9). Le sens de lecture d'un sample (synthe_envers) : à
// l'endroit, à l'envers, ou en changeant à chaque note.
enum { ENVERS_NON, ENVERS_OUI, ENVERS_ALTERNE, NB_ENVERS };
#define PLACE_PAS_MAX 128   // projet_t.places : la place d'un pas (0 à 127) + 1
#define ETOUFFE_MAX NB_FUTS // les groupes d'étouffement de la batterie
// L'écho granulaire (synthe_echo_grain) : l'intervalle des grains (comme
// G_INTERVALLE, 0 à 5), la part de l'écho qui passe par le nuage, la taille
// des grains (0 à 127 chacune), le gel (0, 1).
enum { EG_INTERVALLE, EG_PART, EG_TAILLE, EG_GEL, ECHO_GRAIN_OCTETS };
#define NOM_SCENE 12        // octets du nom d'une scène (UTF-8), zéro final compris
#define CYCLE_MAX 64        // mesures
#define JOUENT_TOUT 0xFF
enum { DEPART_MESURE, DEPART_4, DEPART_CYCLE, NB_DEPARTS };

typedef struct
{
    char nom[NOM_SCENE];
    uint8_t cycle;      // 1 à CYCLE_MAX mesures
    uint8_t jouent;     // les cibles qui jouent
    uint8_t progression;    // version 11 : ses accords, 0 (A) à NB_PROGRESSIONS − 1 (H)
    uint8_t reserve;
} scene_t;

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
    accord_t accords[NB_ACCORDS];   // la progression A, et nb_accords ; les autres, à la fin (projet_accords)
    piste_t pistes[NB_PISTES];
    batterie_t batterie;    // version 4
    // Version 7 : le set de Live
    uint8_t nb_scenes;      // 1 à NB_SCENES
    uint8_t depart;         // DEPART_…
    uint8_t reserve8[2];
    scene_t scenes[NB_SCENES];
    // Version 8 : le sample que joue chaque piste à la place de ses
    // oscillateurs, par le nom de son fichier (takotakt/sons/, sans « .son » ;
    // "" : aucun). Le projet ne garde que le nom : le fichier se lit sur la
    // carte de chaque console (source/ds/samples.h).
    char samples[NB_PISTES][FICHIER_MAX];
    // Version 9 : le sampler. Tout à zéro, c'est le projet d'avant : chaque
    // piste lit son sample d'un trait, la batterie joue ses modèles.
    // Le nuage de chaque piste : GRAIN_OCTETS octets (commun.h), que grain.h
    // nomme (G_…).
    uint8_t grains[NB_PISTES][GRAIN_OCTETS];
    // La place des grains à chaque pas : 0, celle de la piste (G_PLACE) ;
    // sinon la place + 1 (1 à PLACE_PAS_MAX).
    uint8_t places[NB_PISTES][PAS_MAX];
    // Le second sample d'une piste, dont le nuage tire aussi ses grains
    // (G_MELANGE) : le nom de son fichier, comme « samples » ; "" : aucun.
    char samples2[NB_PISTES][FICHIER_MAX];
    uint8_t envers[NB_PISTES];              // ENVERS_… : le sens de lecture du sample
    // Le sample d'un fût, à la place de son modèle : le nom de son fichier ;
    // "" : son modèle.
    char samples_futs[NB_FUTS][FICHIER_MAX];
    uint8_t etouffe[NB_FUTS];               // son groupe d'étouffement, 1 à ETOUFFE_MAX ; 0 : aucun
    uint8_t echo_grain[ECHO_GRAIN_OCTETS];  // l'écho granulaire (EG_…) ; des zéros : l'écho d'avant
    uint8_t reserve9[37];
    // Version 11 : les progressions B à H, et combien chacune a d'accords (0 : elle n'est pas écrite, tous ses octets sont
    // nuls et aucune scène ne la joue). Ses accords d'après le dernier n'ont pas de sens.
    accord_t progressions[NB_PROGRESSIONS - 1][NB_ACCORDS];
    uint8_t nb_progressions[NB_PROGRESSIONS - 1];
    // La scène où l'on est : c'est d'elle que part la lecture, avec ses accords (le séquenceur la tient à jour, comme les
    // coupures). Un projet tout en A n'en dit rien (projet_a_ecrire) : on repart de la première, et rien ne s'y entend.
    uint8_t scene;
} projet_t;

// Les octets d'un projet de la version 10, d'une seule progression ; de la version 9, dont les patchs avaient 40 réglages ;
// de la version 8, sans le sampler ; de la version 7,
// sans les samples ; de la version 6,
// sans le set (le volume et l'envoi de la batterie y étaient nuls) ; ceux des
// versions 3 à 5, qui avaient 16 pas par piste :
// la version 5 ; la 4, sans le son choisi ni les fûts coupés de la
// batterie ; la 3, sans la batterie.
#define TAILLE_V10 3632
#define TAILLE_V9 3520
#define TAILLE_V8 2864
#define TAILLE_V7 2736
#define TAILLE_V6 2604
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
// Ces octets commencent-ils comme un projet d'aujourd'hui (sa marque, sa version, sa taille) ? C'est tout ce que
// projet_valider refuse : le reste, il le borne.
bool projet_d_aujourd_hui(const void *octets);
// Remet dans leurs bornes les valeurs d'un projet lu. Rend 0 s'il est illisible.
int projet_valider(projet_t *p);
// Relit un projet enregistré (version 1, sans nom ; 2, avec 32 réglages par
// patch et le swing en impulsions ; 3, sans batterie ; 4, sans le son choisi
// des fûts ; 5, avec 16 pas ; 6, sans le set ; 7, sans les samples ; 8, sans le
// sampler ; 9, avec 40 réglages par patch ; 10, sans les progressions B à H ; ou 11). Un patch d'avant la version 10
// sonne comme avant (patch_depuis_v9).
// Les pas qu'une version d'avant n'avait pas sont éteints, et la longueur
// reste la sienne ; un projet d'avant le set en a une scène, ce qu'il jouait.
// Rend 0 s'il est illisible, sans toucher à « p » ; sinon le projet est validé.
int projet_relire(const void *octets, size_t taille, projet_t *p);
// Ce qui s'écrit d'un projet d'aujourd'hui, sur la carte ou vers une autre console. Tout en A, il n'a rien que la version 10
// ne sache dire : il s'écrit dans cette version, et une console d'avant le lit. « octets » : sa copie, changée sur place. Rend
// combien en comptent (c'est aussi sa « taille ») ; projet_relire les relit.
size_t projet_a_ecrire(void *octets);
// Le nom d'un fichier de projet d'après ses premiers octets (au moins
// PROJET_ENTETE) ; rend 0 si ce n'est pas un projet.
#define PROJET_ENTETE (8 + NOM_MAX)
int projet_nom_de(const void *octets, size_t taille, char *nom);
// Remet un nom dans les règles : UTF-8 coupé proprement, sans caractère de
// contrôle, espaces de bord ôtés ; « Sans titre » s'il ne reste rien.
void nom_propre(char *nom);

// Le fichier d'un projet porte son nom en snake_case : en ASCII minuscule,
// accents ôtés (« Démo » : demo), chaque suite d'autres caractères devenue
// un « _ » (« L'été 2 » : l_ete_2), « projet » s'il ne reste rien. Les
// fichiers s'appellent ainsi, plus « .sds ».
void projet_fichier_de(const char *nom, char fichier[FICHIER_MAX]);
// Le fichier où écrire un projet de ce nom : celui d'où il vient (« actuel »,
// "" pour un nouveau) s'il porte déjà ce nom (demo, ou demo_2 quand un autre
// projet a pris demo), sinon le premier nom libre parmi demo, demo_2, demo_3…
// d'après « pris ». Rend 0 si aucun ne l'est.
int projet_fichier_choisir(const char *nom, const char *actuel, bool (*pris)(const char *fichier, void *ctx),
                           void *ctx, char fichier[FICHIER_MAX]);
// Un nom de fichier sans danger : ni vide, ni trop long, ni « . » au début
// (les fichiers cachés du Mac), ni séparateur de dossier ou caractère de
// contrôle.
int projet_fichier_valide(const char *fichier);

// Le set : ce que jouent les pistes et les fûts d'après leurs coupures (les
// bits d'une scène) ; le leur donner ; une scène nommée « Scène n » (n à
// partir de 1), d'un cycle de 8 mesures ; le nom d'une scène remis dans les
// règles (« Scène n » s'il ne reste rien).
uint8_t projet_jouent(const projet_t *p);
void projet_faire_jouer(projet_t *p, uint8_t jouent);
void scene_nouvelle(scene_t *s, int n, uint8_t jouent);
void nom_scene_propre(char *nom, int n);

// Les progressions, 0 (A) à NB_PROGRESSIONS − 1. Les NB_ACCORDS places de la progression g, et combien servent (comme
// strchr : ce qu'elles rendent s'écrit si le projet s'écrit).
accord_t *projet_accords(const projet_t *p, int g);
uint8_t *projet_nb_accords(const projet_t *p, int g);
// Celle que joue une scène ; A hors du set.
int projet_progression(const projet_t *p, int scene);
// D'où se compte la progression g d'une scène partie à l'impulsion « depart », en impulsions depuis le début du morceau.
static inline uint32_t projet_progression_depuis(int g, uint32_t depart)
{
    return g ? depart : 0;
}
// L'accord que joue la progression g, comptée depuis l'impulsion « depuis », à l'impulsion t (pas avant) : son rang, et dans
// « debut » l'impulsion où il a commencé, dans ce tour de la progression (un accord seul recommence à chaque tour).
int projet_accord_a(const projet_t *p, int g, uint32_t depuis, uint32_t t, uint32_t *debut);
// Le même, pour des accords qui ne sont pas au projet (ceux du chef d'un ensemble).
int accords_accord_a(const accord_t *a, int nb, uint32_t depuis, uint32_t t, uint32_t *debut);
// Ce que dure un tour de la progression g, en temps.
int projet_tour(const projet_t *p, int g);
// La scène a sa progression à elle : une copie de celle qu'elle joue, dans la première qui n'est pas écrite, sinon dans la
// première qu'aucune scène ne joue (A en dernier : elle est au morceau). Rend faux si elle est déjà seule à jouer la sienne.
// « depart » : l'impulsion où elle a commencé, si elle joue (sinon 0). A en est peut-être à son milieu quand la scène part : la
// copie commence là, l'accord qu'elle coupe partagé entre son début et sa fin, et rien ne change à l'oreille (à l'arpège près,
// qui repart à chaque accord). Seize accords déjà : celui-là reste entier. C'est « accordsEntendus » de l'Atelier.
bool projet_detacher_a(projet_t *p, int scene, uint32_t depart);
static inline bool projet_detacher(projet_t *p, int scene)
{
    return projet_detacher_a(p, scene, 0);
}
// La scène joue désormais la progression g ; pas encore écrite, elle devient une copie de celle que la scène jouait (« depart » :
// comme pour projet_detacher_a). Celle qu'elle quitte s'efface si plus aucune scène ne la joue et qu'une autre est la même : on
// n'y perd rien.
void projet_donner_progression(projet_t *p, int scene, int g, uint32_t depart);
// Combien de scènes jouent la progression g.
int projet_scenes_de(const projet_t *p, int g);
// Les progressions g et h sont-elles les mêmes (les mêmes accords, aussi longs) ?
bool projet_memes_accords(const projet_t *p, int g, int h);

#endif
