// TakoTakt Lab : les trois effets de PUSH (CHORUS, SPACE, TONE).
//
// Ils se posent l'un après l'autre, dans cet ordre, sur le bloc stéréo du
// synthé (BLOC trames de 16 bits, gauche et droite alternées), en entiers. Le
// calcul, et ce qu'il coûte par trame, sont dans effets.arm.c.
//
//     static effets_t E;                  // 88 Ko : jamais sur la pile
//     effets_init(&E);
//     effets_regler(&E, &reglages);       // quand un réglage change
//     effets_boucle(&E, trames);          // la boucle du sample (0 : aucune)
//     synthe_bloc(bloc);
//     effets_bloc(&E, bloc);              // à chaque bloc, même en silence
//
// - Un effet éteint ne touche à rien : les trois éteints, le bloc ressort à
//   l'octet. Allumer, éteindre, régler : tout glisse, sans clic.
// - Après la dernière note, il faut continuer d'appeler effets_bloc : c'est
//   lui qui finit la queue. Le silence fini ne coûte presque plus rien.
// - Pour un rendu (L22) : effets_boucle, effets_regler, effets_vider, puis les
//   blocs. Une boucle d'un nombre entier de blocs se referme : tout ce qui
//   tourne (CHORUS, le brassage de SPACE) y fait des tours entiers. Il faut
//   que la queue de ce qui précède soit retombée : effets_memoire dit au bout
//   de combien de trames elle est à −60 dB (deux boucles de 4 s suffisent aux
//   3,2 s de la planche, pas aux 12 s).
// - SPACE sort avec 1 ms de retard, prise sur PRE quand il y en a.

#ifndef EFFETS_H
#define EFFETS_H

#include <stdbool.h>
#include <stdint.h>

#include "../../../source/coeur/commun.h"

// Les réglages, dans leurs unités à eux ; effets_regler borne ce qu'il reçoit.

enum { CHORUS_LIGHT, CHORUS_RICH, CHORUS_WIDE, NB_CHORUS };
enum { SPACE_ROOM, SPACE_HALL, SPACE_PLATE, SPACE_CLOUD, NB_SPACES };
// LEVEL : AUTO applique gain_auto, que mesure le rendu ; FIXE laisse le niveau.
enum { TONE_AUTO, TONE_FIXE, NB_TONE_NIVEAUX };

#define CHORUS_CHZ_MIN 5            // RATE : 0,05 à 5 Hz, en centièmes de hertz
#define CHORUS_CHZ_MAX 500
#define SPACE_MS_MIN 300            // DECAY : 0,3 à 12 s, en millisecondes
#define SPACE_MS_MAX 12000
#define SPACE_AVANCE_MAX 100        // PRE : 0 à 100 ms
#define TONE_DB_MAX 12              // LOW, MID, HIGH : −12 à +12 dB
#define TONE_HZ_MIN 100             // MID AT : 100 Hz à 8 kHz
#define TONE_HZ_MAX 8000
#define TONE_GAIN_UN 4096           // gain_auto : 4096 = 1 (au plus, presque 8)

typedef struct
{
    struct
    {
        uint8_t marche;
        uint8_t type;               // TYPE : CHORUS_…
        uint8_t profondeur;         // DEPTH : 0 à 100
        uint8_t largeur;            // WIDTH : 0 à 100
        uint8_t mix;                // MIX : 0 (le son seul) à 100 (l'effet seul)
        uint16_t vitesse;           // RATE : centièmes de hertz
    } chorus;
    struct
    {
        uint8_t marche;
        uint8_t type;               // TYPE : SPACE_…
        uint8_t taille;             // SIZE : 0 à 100
        uint8_t amorti;             // DAMP : 0 (aucun) à 100
        uint8_t avance;             // PRE : millisecondes
        uint8_t mix;                // MIX : 0 à 100
        uint16_t duree;             // DECAY : millisecondes, jusqu'à −60 dB
    } space;
    struct
    {
        uint8_t marche;
        int8_t grave, milieu, aigu; // LOW, MID, HIGH : décibels
        uint8_t grain;              // DRIVE : 0 (aucun) à 100
        uint8_t niveau;             // LEVEL : TONE_AUTO ou TONE_FIXE
        uint16_t milieu_hz;         // MID AT : hertz
        uint16_t gain_auto;         // le gain mesuré, sur TONE_GAIN_UN (TONE_AUTO seulement)
    } tone;
} effets_reglages_t;

// L'état. Rien ici ne se lit ni ne s'écrit d'ailleurs que d'effets.arm.c.

#define EFF_DEMI BLOC               // SPACE calcule à demi-fréquence, deux blocs du son à la fois
#define EFF_CHORUS_LIGNE 2048       // 62 ms, une puissance de 2
#define EFF_CHORUS_GARDE (2 * BLOC)
#define EFF_LIGNES 8
#define EFF_LIGNE 2048              // 125 ms à demi-fréquence, une puissance de 2
#define EFF_DIFFUSEURS 4
#define EFF_DIFFUSEUR 512           // 31 ms à demi-fréquence, une puissance de 2
#define EFF_PAIRES (EFF_LIGNES / 2)

// La longueur d'un retard, et le fondu vers une autre.
typedef struct
{
    int16_t cible;                  // la longueur réglée
    int16_t longueur, vers;         // celle qu'on lit, celle qu'on rejoint
    int16_t fondu;                  // blocs faits du fondu en cours
} eff_retard_t;

typedef struct
{
    effets_reglages_t r;
    uint32_t boucle;                // trames, 0 : aucune
    uint32_t calme;                 // trames de suite sans rien entrer ni sortir
    uint32_t blocs;                 // leur compte : SPACE calcule aux blocs impairs
    bool chorus_joue, space_joue, tone_joue;    // allumé, ou pas encore éteint

    struct
    {
        int32_t pos;
        uint64_t phase[2], pas[2];  // l'ondulation et le frisson, en tours sur 2^64
        int32_t base[3], ampleur, frisson;  // les retards visés, en trames sur 65 536
        int32_t retard[3];          // ceux du bout du bloc d'avant
        bool pose;                  // les gains sont arrivés
        int32_t gain[7], vise[7];   // le son, puis chaque retard à gauche et à droite, sur 16 384
        int32_t vide;               // ce qui reste à vider de la ligne, en octets
        int32_t amorce;             // allumé : les blocs qu'il faut encore pour la remplir
    } chorus;

    struct
    {
        int32_t pos;
        uint64_t phase[EFF_PAIRES], pas[EFF_PAIRES];    // le brassage, en tours sur 2^64
        int32_t course;                                 // ce que l'angle parcourt
        int32_t brasse[EFF_PAIRES][4];                  // ses quatre gains entendus, sur 2^24
        int32_t dbrasse[EFF_PAIRES][4];                 // ce dont ils avancent d'un calcul au suivant
        int32_t g[EFF_LIGNES], vg[EFF_LIGNES];          // le gain de chaque ligne (et 1/√8), sur 65 536
        int32_t b[EFF_LIGNES], vb[EFF_LIGNES];          // son amorti, sur 65 536
        int32_t lp[EFF_LIGNES];
        bool pose;                                      // l'entrée et les diffuseurs sont arrivés
        int32_t entree, ventree;                        // ce qui entre, sur 32 768
        int32_t mix[2], vmix[2];                        // le son et la réverbe, sur 16 384
        int32_t diffusion[EFF_DIFFUSEURS], vdiffusion[EFF_DIFFUSEURS];  // le gain des diffuseurs, sur 32 768
        int32_t demi[5], plein[2][4];                   // les filtres demi-bande, à l'entrée et à la sortie
        int32_t rendu[2][EFF_DEMI / 2];                 // ce que le bloc impair a calculé pour le pair
        eff_retard_t avance, diff[EFF_DIFFUSEURS], ligne[EFF_LIGNES];
        int32_t vide;
    } space;

    struct
    {
        bool pose;                  // tout est arrivé : rien ne glisse
        int32_t vu[6], vise[6];     // LOW, MID, MID AT, HIGH, DRIVE, LEVEL entendus et visés (EQ_…)
        int32_t k[8];               // les coefficients entendus
        int32_t avant, apres;       // les gains d'avant et d'après le grain, sur 2^28
        int32_t etat[2][4];
    } tone;

    // Les mémoires, après tout l'état : lui, à chaque bloc, tient dans peu de
    // lignes du cache.
    int16_t retards[EFF_CHORUS_LIGNE + EFF_CHORUS_GARDE];
    int32_t lignes[(EFF_LIGNES + 1) * (EFF_LIGNE + EFF_DEMI) + EFF_DIFFUSEURS * (EFF_DIFFUSEUR + EFF_DEMI)];
} effets_t;

void effets_init(effets_t *e);      // tout éteint, réglé comme sur les planches, vide
void effets_regler(effets_t *e, const effets_reglages_t *r);
// La boucle du sample à rendre, en trames : les vitesses deviennent des tours
// entiers (au moins un) par boucle. 0 : pas de boucle, les vitesses telles
// que réglées. Un nombre entier de blocs, pour qu'elle se referme exactement.
void effets_boucle(effets_t *e, uint32_t trames);
// Tout au silence, chaque réglage déjà arrivé, tout ce qui tourne au début de
// son tour : deux rendus d'après sont les mêmes.
void effets_vider(effets_t *e);
// BLOC trames stéréo, sur place. « bloc » est aligné sur 4 octets.
void effets_bloc(effets_t *e, int16_t *bloc);

// Pour l'écran et pour le rendu

// Les tours que fait le chorus dans une boucle (0 sans boucle), et sa vitesse
// entendue, en centièmes de hertz : « 2 turns a loop », « 0.50 Hz ».
int effets_chorus_tours(int vitesse, uint32_t boucle);
int effets_chorus_vitesse(int vitesse, uint32_t boucle);
// La courbe de TONE à une fréquence, en dixièmes de décibel : celle qu'on
// entend (LOW, MID, MID AT, HIGH ; ni DRIVE ni LEVEL).
int effets_tone_reponse(const effets_reglages_t *r, int hz);
// Les trames après lesquelles ce qui est entré avant ne s'entend plus (−60 dB).
uint32_t effets_memoire(const effets_reglages_t *r);

#endif
