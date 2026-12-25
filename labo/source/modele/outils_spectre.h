// Les outils du spectre (fiche E06) : d'une prise (16 bits, mono), une autre,
// ou une table d'ondes.
//
//   outil_nettoyer   le souffle appris sur le silence du début, ôté ; ce qui
//                    ronfle sous la plus basse note, coupé
//   outil_etaler     la prise étirée de 10 à 100 fois : une nappe immobile
//   outil_cycles     la prise en table d'ondes : jusqu'à 64 cycles de 256
//                    trames, qui se suivent sans saut
//
// Tous s'emploient de la même façon, par étapes, comme les outils du temps
// (outils_temps.h) :
//
//   static outil_spectre_t o;                      // des zéros au départ
//   if (!outil_nettoyer(&o, pcm, nb, prise_freq(), 50))
//       …o.etat dit pourquoi (SPECTRE_TROP_COURT…)
//   à chaque image, plusieurs fois, tant qu'il reste de l'image :
//       outil_spectre_avancer(&o);                 // faux : plus rien à faire
//       …o.avance, de 0 à 100
//   if (o.etat == SPECTRE_FINI)
//       neuve = outil_spectre_prendre(&o, &nb_neuve);  // à l'appelant, free()
//   outil_spectre_oublier(&o);                     // toujours permis
//
// Ou d'un trait : outil_spectre_finir(&o). Lancer un outil abandonne celui
// d'avant. « pcm » est recopié au lancement : l'appelant peut l'oublier. Un
// seul fil à la fois par outil_spectre_t ; plusieurs peuvent travailler
// ensemble. Le même appel rend toujours les mêmes octets.
//
// Ce que ça prend, mesuré sur le Mac (-O2, pas sur l'iPhone) pour 60 s à
// 32 728 Hz : nettoyer, 0,2 s ; 64 cycles, 0,1 s ; la plus longue des nappes
// (8 min 32 s), 0,8 s. Une étape, 0,1 à 0,4 ms, 6 au plus. En mémoire, pendant
// le travail : nettoyer, 8 octets par trame ; étaler, 4 par trame donnée et 4
// par trame rendue (89 Mo pour la plus longue) ; les cycles, 4 par trame.
//
// Une machine forte seulement (MACHINE_FORTE de coeur/commun.h) : du calcul
// flottant et de la mémoire. Sur la DS et la 3DS, tous répondent faux, etat
// vaut SPECTRE_ABSENT, et le code n'y pèse que ces refus.

#ifndef OUTILS_SPECTRE_H
#define OUTILS_SPECTRE_H

#include <stdbool.h>
#include <stdint.h>

typedef enum
{
    SPECTRE_RIEN,           // aucun outil lancé, ou oublié
    SPECTRE_EN_COURS,
    SPECTRE_FINI,           // le résultat est là
    // Les refus :
    SPECTRE_ABSENT,         // cette machine ne sait pas faire
    SPECTRE_TROP_COURT,     // moins de SPECTRE_MS_MIN
    SPECTRE_TROP_LONG,      // plus de SPECTRE_TRAMES_MAX, à l'entrée ou à la sortie
    SPECTRE_HORS_BORNES,    // un réglage hors de ce que l'outil sait faire
    SPECTRE_MEMOIRE,        // plus de mémoire
} spectre_etat_t;

#define SPECTRE_MS_MIN      70              // la plus courte des prises
#define SPECTRE_TRAMES_MAX  (1u << 24)      // 8 min 32 s à 32 kHz
#define SPECTRE_FOIS_MIN    10.0f           // outil_etaler
#define SPECTRE_FOIS_MAX    100.0f

// La table d'ondes, telle que la lisent « TABL » (coeur/fichier_son.h) et
// sample_t (coeur/sample.h) : les cycles à la suite, au début de la première
// zone. À 32 728 Hz (SAMPLE_FREQ_PLEINE), quelle que soit la fréquence de la
// prise, un cycle y sonne à la hauteur RACINE + CENTIEMES / 100, à la justesse
// du synthé.
#define SPECTRE_CYCLE           256         // trames
#define SPECTRE_CYCLES_MAX      64
#define SPECTRE_CYCLE_RACINE    48
#define SPECTRE_CYCLE_CENTIEMES (-38)

typedef struct
{
    // À lire
    spectre_etat_t etat;
    int avance;             // 0 à 100
    float gain;             // 1, ou ce qui a baissé le résultat entier pour que
                            // ses crêtes tiennent dans 16 bits (outil_etaler :
                            // souvent)

    // outil_nettoyer
    bool appris;            // faux : aucun silence où apprendre le souffle ; il
                            // est resté, seul le grave a été coupé
    uint32_t silence_de, silence_a;     // où il a été appris, en trames
    float souffle;          // son niveau, le grave coupé, en décibels sous le plein (−60…)
    float coupe_bas;        // Hz

    // outil_cycles
    int nb_cycles;          // de SPECTRE_CYCLE trames chacun
    int part_note;          // 0 à 100 : la part du son où il y a une note.
                            // 0 : pas de note, la table est celle des couleurs
                            // du bruit, découpées à 128 Hz

    // Le reste est à outils_spectre.c
    struct spectre_travail *travail;
} outil_spectre_t;

// force : 0 à 100, ce qu'on ôte : 0,36 dB de souffle par cran (50 : 18 dB) ;
// 0 : rien, la prise elle-même. nb trames en sortent, chacune à sa place : les
// bords, la boucle, ROOT et FINE valent encore. Donner toute la prise, son
// silence du début compris (il est gardé dans la prise, avant prise_t.debut) :
// c'est là que le souffle s'apprend, sur un dixième de seconde au moins. Sans
// ce silence, le creux le plus calme de la prise, s'il est 20 dB sous le son et
// n'a pas de note ; sinon appris est faux.
bool outil_nettoyer(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, int force);

// fois : SPECTRE_FOIS_MIN à SPECTRE_FOIS_MAX. La sortie a nb × fois trames,
// arrondi, ou seulement les « trames » premières (0 : toutes) : trente secondes
// étalées cent fois ne tiennent qu'ainsi. Le niveau moyen et les couleurs de
// la prise restent, les attaques s'y fondent, le début et la fin sont pleins
// (ni montée, ni chute). Deux graines : deux nappes sœurs, sans rien de commun
// dans l'onde : la gauche et la droite d'une nappe stéréo.
bool outil_etaler(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, float fois, uint32_t trames, uint32_t graine);

// cycles : 1 à SPECTRE_CYCLES_MAX, pris à égale distance dans ce qui sonne de
// la prise (les silences sont sautés). Il en sort cycles × SPECTRE_CYCLE
// trames. Chaque cycle est une période, à la note qu'elle a là (un glissement,
// un vibrato n'y sont plus), au même niveau que les autres ; il se referme sur
// lui-même sans marche, et tous ont les mêmes phases : deux cycles mêlés, même
// éloignés, ne se creusent pas. Une note tenue donne une table qui coule ; une
// phrase, un accord donnent des cycles justes, mais qui changent d'un coup là
// où le son change. Pour un son : freq de la zone
// SAMPLE_FREQ_PLEINE, sa racine SPECTRE_CYCLE_RACINE et ses centièmes,
// sample_t.cycle et .nb_cycles.
bool outil_cycles(outil_spectre_t *o, const int16_t *pcm, uint32_t nb, double freq, int cycles);

// Une étape. Vrai : il en reste.
bool outil_spectre_avancer(outil_spectre_t *o);
// Toutes ; vrai si le résultat est là.
bool outil_spectre_finir(outil_spectre_t *o);
// Le résultat, une seule fois : à l'appelant, qui le rendra par free(). NULL
// si l'outil n'a pas fini.
int16_t *outil_spectre_prendre(outil_spectre_t *o, uint32_t *nb);
// Tout rendre, à tout moment ; l'état redevient SPECTRE_RIEN.
void outil_spectre_oublier(outil_spectre_t *o);

#endif
