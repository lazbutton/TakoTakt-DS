// TakoTakt Lab : la corde, pour PLUCK (PLAN-TYPES.md, fiche T02). Sans libnds : compilé
// aussi sur le Mac.
//
// Un bout de prise frappe une corde que les touches accordent : un claquement de doigts
// devient une guitare, une cuillère un métallophone. Avec FEED, toute la prise la frotte
// au lieu de la frapper : un archet, un souffle.
//
// Elle se calcule hors du direct, par étapes, en un sample de quatre zones d'une octave
// (C1 à B4, comme un rendu ; la plus grave joue tout ce qui est dessous, la plus aiguë
// tout ce qui est dessus). Elle ne sait rien du son, de la page ni du moteur : la prise et
// les réglages lui sont donnés, le sample se lit au bout.
//
//   static corde_t corde;                          // moins de 3 Ko ; des zéros au départ
//   const corde_reglages_t r = { .hit_ms = 40, .decay_ms = 2400, … };
//   uint32_t octets = corde_octets(&r, trames, prise_freq());
//   int16_t *place = malloc(octets);               // ou moins : corde_commencer
//   if (corde_commencer(&corde, prise, trames, prise_freq(), &r, place, octets))
//       à chaque image, tant qu'il en reste :
//           corde_avancer(&corde, CORDE_PAS);      // faux : c'est fini
//           …corde_avance(&corde), de 0 à 100
//   const sample_t *s = corde_sample(&corde);      // NULL tant que rien n'est fini
//
// D'un trait : corde_finir. Un réglage qui bouge pendant ce temps : recommencer, dans la
// même place (s'il y tient : corde_octets) ; le calcul d'avant est perdu, rien n'est à
// rendre. La place est à l'appelant : elle doit vivre tant que le sample joue, et ne pas
// être celle du sample qui joue pendant qu'on en cuit un autre.
//
// La prise est relue pendant tout le calcul (pas recopiée) : si elle change, recommencer.
// Elle peut être une part de la prise gardée (START, END) ou la prise retournée.
//
// TOUT EST EN ENTIERS, les réglages des filtres compris : la même prise et les mêmes
// réglages rendent les mêmes échantillons, à l'octet, d'une machine à l'autre (à la même
// fréquence, et dans la même place si elle est plus petite que corde_octets).
//
// Ce que ça prend, pour la corde de la planche (2,4 s) : 193 000 trames à calculer à
// 16 364 Hz. Sur le Mac, moins d'une milliseconde (4 à 5 ms avec FEED) : une machine forte
// peut la finir d'un trait. Sur la DS, compté sur le code produit et pas mesuré : 60 à 100
// cycles la trame, donc 0,2 à 0,3 s en tout ; avec FEED, 220 cycles et 543 000 trames,
// presque 2 s. Un CORDE_PAS y prend alors 3 à 5 centièmes d'une image, ou un dixième
// avec FEED : quatre par image laissent vivre le reste.

#ifndef CORDE_H
#define CORDE_H

#include <stdbool.h>
#include <stdint.h>

#include "coeur/sample.h"

// Ce sur quoi la corde est posée : dans l'ordre de R_PLUCK_BODY.
enum { CORDE_NUE, CORDE_BOIS, CORDE_BOITE, CORDE_TUBE, NB_CORDE_CORPS };

typedef struct
{
    // HIT : combien du coup frappe la corde, depuis son attaque (corde_attaque). 0 : tout,
    // une seconde au plus. (R_PLUCK_HIT : deux millisecondes par cran, 100 pour tout.)
    int hit_ms;
    // DECAY : le temps que met la corde à perdre 60 dB, à 220 Hz ; 100 à 20 000 ms
    // (loi_pluck_ms). Les notes graves tiennent plus longtemps, les aiguës moins : la
    // moitié en deux octaves (corde_duree_ms).
    int decay_ms;
    int damp;           // DAMP, 0 à 100 : l'aigu s'éteint plus vite que la note (à 4 kHz : 1 à 170 fois)
    int pick;           // PICK, 0 à 100 : du chevalet (mince, nasillard) au milieu (creux : un harmonique sur deux)
    int stiff;          // STIFF, 0 à 100 : ses partiels s'écartent, jusqu'à ceux d'une lame (1 ; 2,76 ; 5,4)
    int body;           // BODY : CORDE_NUE…
    bool feed;          // FEED : toute la prise la nourrit ; HIT et DECAY n'ont plus d'objet
} corde_reglages_t;

// Les zones : leur note (la racine : G1, G2, G3, G4) et la dernière qu'elles jouent.
#define CORDE_ZONES 4
int corde_note_zone(int zone);
int corde_derniere_zone(int zone);
// Ce que dure une note de la corde, jusqu'à −60 dB, telle que TakoTakt DS la jouera (une
// zone transposée plus haut passe plus vite) : pour l'écran (« 2.4 S »).
int corde_duree_ms(int decay_ms, int note);

// Où commence le coup : la trame où il attaque, une milliseconde avant. HIT se compte de
// là : la page le montre là.
uint32_t corde_attaque(const int16_t *prise, uint32_t trames, uint32_t frequence);

// Ce que pèsera le sample, en octets : la durée de chaque zone, ou, avec FEED, une seconde
// de tête et la prise en boucle (huit secondes au plus). 0 : un réglage impossible.
uint32_t corde_octets(const corde_reglages_t *r, uint32_t trames, uint32_t frequence);
// Le poids sous lequel elle refuse de cuire.
#define CORDE_OCTETS_MIN (CORDE_ZONES * 2 * 4096)

// À qui la calcule (corde.c) : rien n'est à lire dans ces trois-là.
typedef struct
{
    int32_t avant[5], perte;                // ce que gardent les filtres de la corde
    int ici;
    int32_t ligne[336];                     // la plus longue période : G1 à 32 728 Hz
    int32_t x1, x2, r1[3], r2[3];           // ceux du corps
    int tube_ici;
    int32_t tube_doux, tuyau[100];
    int32_t penche;
} corde_etat_t;
typedef struct
{
    int32_t accord, raide, entree, pole;    // la corde : son accord, sa raideur, sa perte (Q30)
    int nb_raides, longueur;
    int nb_corps, tube;                     // le corps
    int32_t c0[3], c1[3], c2[3], gain[3], direct;
    int32_t pente;                          // le coup, moins aigu
    corde_etat_t e;
} corde_filtres_t;
typedef struct
{
    const int16_t *prise;
    int16_t *ech;
    corde_reglages_t r;
    int etape, zone;
    uint32_t debut, coup, montee, chute;    // le coup, dans la prise
    uint32_t place[CORDE_ZONES + 1];        // où commence chaque zone, en trames
    bool coupee[CORDE_ZONES];               // la place manquait
    uint32_t tour[CORDE_ZONES];             // FEED : sa boucle, et ce que la corde joue avant elle sans qu'on le garde
    uint32_t saut[CORDE_ZONES];
    uint32_t n, a_mesurer, fondu;
    uint32_t pince, fin_coup;               // PICK, en trames ; celle où plus rien ne touche la corde
    int32_t echelle;                        // de la prise à la ligne à retard, sur 256
    int32_t crete, cretes[CORDE_ZONES], gain[CORDE_ZONES];
    uint64_t somme, force[CORDE_ZONES];
    uint32_t sommees;
    uint32_t fait, total;
    corde_filtres_t f;
    sample_t sample;
} corde_t;

// Commence. « place » : où écrire le sample, « octets » ce qu'elle tient. Moins que
// corde_octets : les zones les plus longues sont coupées, et finissent en fondu sur leur
// dernier tiers ; avec FEED, la boucle raccourcit. Faux, et le calcul d'avant est perdu :
// moins de CORDE_OCTETS_MIN (avec FEED, de cinq secondes en tout : 164 Ko à 16 kHz, 328 à
// 32), pas de prise, ou une fréquence qui n'est pas celle d'un sample (SAMPLE_FREQ_…).
bool corde_commencer(corde_t *c, const int16_t *prise, uint32_t trames, uint32_t frequence, const corde_reglages_t *r,
                     int16_t *place, uint32_t octets);
// Avancer d'à peu près « trames » trames calculées. Vrai : il en reste.
#define CORDE_PAS 512
bool corde_avancer(corde_t *c, uint32_t trames);
void corde_finir(corde_t *c);
int corde_avance(const corde_t *c);         // 0 à 100
uint32_t corde_travail(const corde_t *c);   // les trames qu'il faudra calculer en tout
// Le sample, une fois fini (ses échantillons sont dans la place donnée) ; NULL avant.
const sample_t *corde_sample(const corde_t *c);

#endif
