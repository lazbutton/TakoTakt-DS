// TakoTakt Lab : la table d'une WAVE (fiche T16) : les cycles tirés de la prise, et
// ce qui parcourt la table. Sans libnds : compilé aussi sur le Mac.
//
// LA TABLE. CYCLES périodes de la prise, prises à égale distance dans ce qui sonne de
// START à END (REVERSE : de END à START), chacune à la période qu'elle a là, ramenée à
// 256 trames, refermée sur elle-même, tournée pour ressembler à celle d'avant ; toutes
// au même niveau. En entiers sur la DS, un cycle ou deux par image (type_avancer), une fois
// les réglages au repos ; la table d'avant joue en attendant (d'une prise neuve : la prise,
// d'un trait). Par outil_cycles (outils_spectre.h) et sur-le-champ sur une machine forte. Elle ne dépend que de la prise, de START, END, REVERSE, CYCLES,
// SMOOTH et ROOT ; POSITION et SCAN ne la recuisent pas.
//
// ROOT est la touche où l'on entend la hauteur de la prise, comme pour une NOTE ; FINE
// n'y fait rien : la table est accordée sur chaque touche.
//
// SMOOTH On : le lecteur fond chaque cycle dans le suivant tout le long. Off : chaque
// cycle est répété dans la table (quatre fois, deux à 128 cycles) : il tient, puis
// passe au suivant dans le dernier quart (la dernière moitié) de sa part.
//
// SCAN passe par ce que la DS sait jouer, ici comme dans TakoTakt DS : la place dans la
// table, poussée par l'enveloppe du filtre ou par le LFO (nuage_wave). RATE est donc
// l'attaque de cette enveloppe (Env : FLT A de la page ENV) ou la vitesse du LFO
// (LFO, Loop) ; Loop est le LFO en dents de scie. Choisir SCAN ou RATE les règle, dans
// le même geste ; ce qu'ils valaient est gardé (R_WAVE_KEPT) et revient quand SCAN les
// lâche, sauf si on les a retouchés entre-temps.
//
// Un son d'avant les types (MODE à Table dans GRAIN, le type déduit) garde son sens : la
// prise s'y lit d'un trait, comme dans le sampler, tant qu'aucune case de WAVE n'a bougé.
//
// DEPTH est toujours parcouru en entier : trop près d'un bout, le trajet se décale pour
// tenir dans la table (wave_repos dit d'où il part).

#ifndef MODELE_CUIRE_WAVE_H
#define MODELE_CUIRE_WAVE_H

#include "labo.h"
#include "modele/son.h"

#define WAVE_CYCLE 256                          // les trames d'un cycle
enum { WAVE_OFF, WAVE_ENV, WAVE_LFO, WAVE_LOOP };   // R_WAVE_SCAN

typedef struct
{
    const int16_t *ech;     // nb cycles de WAVE_CYCLE trames
    int nb;                 // ceux de la table
    int cycles;             // ceux qu'on a tirés de la prise (CYCLES)
    uint32_t de, a;         // d'où ils viennent, en trames de la prise : du milieu du premier à celui du dernier
    bool envers;            // le premier vient de la fin
    uint32_t serie;         // change dès que la table change
} wave_table_t;

// La coupe en route : 0 à 100 ; −1 : rien ne se coupe. L'avancer d'autant de cycles, une
// fois par image ; la finir d'un trait, avant d'écrire le son ; rendre la mémoire qui n'est
// plus lue (le son n'est plus une WAVE).
int wave_avance(void);
void wave_avancer(int cycles);
void wave_finir(void);
void wave_liberer(void);

// La table du son en cours, telle qu'elle est cuite ; NULL : ce n'est pas une WAVE, la
// prise est trop courte pour y couper un cycle, ou la première se coupe encore.
const wave_table_t *wave_table(void);
// Ce son demande une table : son type a été choisi, ou une case de WAVE a bougé.
bool wave_coupee(const son_t *s);
// Le cycle qu'entend une place de la table (0 : le premier, 65 535 : le dernier), mêlé
// à son voisin comme le fait le lecteur.
void wave_cycle(const wave_table_t *t, int place, int16_t cycle[WAVE_CYCLE]);
// La trame de la prise d'où vient cette place, et l'inverse.
uint32_t wave_trame(const wave_table_t *t, int place);
int wave_place_de(const wave_table_t *t, uint32_t trame);

// La place d'où part SCAN (sans lui : POSITION), de 0 à 65 535.
int wave_repos(const son_t *s);
// Ce que RATE vaut pour l'enveloppe du filtre (P_FA) et pour le LFO (P_LFO_VITESSE).
int wave_attaque(int rate);
int wave_vitesse(int rate);

#endif
