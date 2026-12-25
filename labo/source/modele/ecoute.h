// Ce que le Lab entend (fiche T01) : la note tenue, les attaques, le tempo ; et
// le type auquel une prise ressemble, avec la phrase qui le dit.
//
// Un ecoute_t (11 Ko) sert à deux moments, l'un après l'autre :
//
//   pendant que le micro est ouvert     à chaque image, à la place de
//                                       micro_avancer() : ecoute_micro(&e)
//       …e.note, e.centiemes            la note tenue (« A3 +12 c »)
//       …e.nb_coups, e.coups[i].ou      les coups comptés (« 4 so far »), à leur place
//       …e.nb_syllabes, e.syllabes[i].ou
//       …ecoute_tempo(&e)               le tempo de ces coups, quand on le demande
//
//   la prise finie et traitée           ecoute_commencer(&e, &prise), puis à chaque
//   (prise_avancer a rendu faux)        image, tant qu'il rend vrai : ecoute_avancer(&e)
//       …les mêmes, sur la prise entière, et :
//       …e.type, e.pourquoi             ECOUTE_KIT, « Six hits, no steady note. »
//       …ecoute_proposer(&e, demande)   ce qu'il faut proposer à qui voulait « demande »
//
// Avant tout, une fois, des zéros : static ecoute_t e. ecoute_ouvrir(&e) quand
// le micro s'ouvre.
//
// Tout est en entiers, et rien ne demande une machine forte. Sur une machine
// forte, le tempo d'une prise finie est celui d'outil_tempo (outils_temps.h),
// que la DS n'a pas ; elle le lit sur les attaques. Tout s'entend à 16 kHz (à
// 32, deux trames en font une) : la même prise dit la même chose des deux côtés.
//
// Ce que ça prend sur la DS, compté dans le code produit et non mesuré : le micro
// ouvert, une dizaine de pour cent du processeur ; une prise finie de 8 s, trois
// quarts de seconde, par étapes de 30 ms (à faire le Lab muet, comme le traitement
// de la prise).

#ifndef ECOUTE_H
#define ECOUTE_H

#include <stdbool.h>
#include <stdint.h>

#include "modele/prise.h"

// Les types, dans l'ordre de R_TYPE (TYPE_NOTE à TYPE_TAPE, labo.h).
typedef enum
{
    ECOUTE_RIEN = -1,       // que du souffle, ou trop court
    ECOUTE_NOTE,
    ECOUTE_KIT,
    ECOUTE_LOOP,
    ECOUTE_WAVE,
    ECOUTE_PLUCK,
    ECOUTE_TALK,
    ECOUTE_CLOUD,
    ECOUTE_PAD,
    ECOUTE_TAPE,
    ECOUTE_NB_TYPES
} ecoute_type_t;

#define ECOUTE_ATTAQUES_MAX 128     // au-delà, le compte s'arrête
#define ECOUTE_POURQUOI     44      // la phrase tient sur une ligne de l'écran du bas

typedef struct
{
    uint32_t ou;            // où elle commence, en trames (à prise_freq()), à la milliseconde
    uint32_t force;         // ce dont le niveau y monte ; entre elles seulement
    bool sec;               // un coup retombé 90 ms après ; ni une note, ni une voyelle
} ecoute_attaque_t;

// La recherche d'une hauteur, par morceaux (à ecoute.c).
#define ECOUTE_SON    1088          // trames à 16 kHz : 66 ms
#define ECOUTE_LAGS   186
typedef struct
{
    int16_t son[ECOUTE_SON], moitie[ECOUTE_SON / 2];
    int16_t v[ECOUTE_LAGS];
    int32_t e0, et;
    int etape;
    int clarte;             // 0 à 4096 : à quel point le son se répète
    int cents;              // en centièmes depuis la note 0 ; −1 : pas de note
    int aigu;               // ses aigus contre son niveau (64 : autant)
    int32_t force;
} ecoute_hauteur_t;

#define ECOUTE_ANNEAU    256        // pas d'une milliseconde
#define ECOUTE_MONTEES   64
#define ECOUTE_RECENTES  5
#define ECOUTE_MESURES   32

typedef struct
{
    // À lire, en direct comme après
    int note;                               // MIDI, ou PRISE_SANS_NOTE ; d'une prise finie, celle de
                                            // prise_t, quel que soit le type
    int centiemes;                          // −50 à +49, à la justesse de prise_t
    int nb_coups, nb_syllabes;
    ecoute_attaque_t coups[ECOUTE_ATTAQUES_MAX];        // du premier au dernier
    ecoute_attaque_t syllabes[ECOUTE_ATTAQUES_MAX];     // là où chacune commence, consonne comprise

    // Après ecoute_tempo, ou d'une prise finie ; milli_bpm 0 : pas de tempo
    uint32_t milli_bpm;                     // en millièmes (comme prise_tempo_poser)
    int temps;                              // les noires, de debut à fin : des mesures de quatre
    uint32_t debut, fin;                    // du premier temps à la fin du dernier, en trames ;
                                            // fin est au plus celle de la prise

    // Après ecoute_avancer, quand il a rendu faux
    ecoute_type_t type;
    char pourquoi[ECOUTE_POURQUOI];         // en anglais, pour l'écran

    // Le reste est à ecoute.c
    bool ouverte, vive;
    int32_t continu;                        // la composante continue (Q14)
    int32_t avant, grave;                   // la trame d'avant ; le son sous 750 Hz
    int impaire;                            // à 32 kHz, la trame qui attend sa voisine
    bool boiteuse;
    uint32_t somme, somme_grave;            // le pas en cours
    int dans_pas;
    uint32_t pas, premier;                  // pas finis ; celui d'où l'on compte
    uint32_t origine;                       // la trame du pas « premier »
    uint32_t niveau[ECOUTE_ANNEAU], voix[ECOUTE_ANNEAU];
    uint32_t s_avant, s_apres, s_voix;      // les sommes qui glissent sur les anneaux
    uint32_t fond, fond_voix;               // le souffle
    uint32_t haut, haut_voix;               // le plus fort entendu
    uint32_t montee[ECOUTE_MONTEES];        // de combien le niveau monte à chaque pas
    uint32_t a_juger, juge_haut;            // le dernier coup : retombe-t-il ?
    bool juger;
    bool en_haut;                           // dans une syllabe, ou entre deux
    uint32_t sommet, sommet_pas, creux;
    uint32_t veille, placee;                // le sommet de la syllabe d'avant ; la force à sa dernière place
    ecoute_hauteur_t h;
    int rempli;                             // trames de h.son ; −1 : h cherche
    int16_t recentes[ECOUTE_RECENTES];
    int sans_note;
    bool suit_prise;
    uint32_t lues;                          // trames lues de la prise en cours
    // La prise finie
    const prise_t *prise;
    int etape, rang;
    uint32_t ici;
    int16_t m_cents[ECOUTE_MESURES], m_clarte[ECOUTE_MESURES], m_aigu[ECOUTE_MESURES];
    int32_t m_force[ECOUTE_MESURES];
    int nb_mesures;
    int hors;                               // les coups hors de la grille du tempo
} ecoute_t;

// ---------------------------------------------------------------------------
// Pendant que le micro est ouvert

// Le micro s'ouvre : tout repart de zéro.
void ecoute_ouvrir(ecoute_t *e);

// Une fois par image, À LA PLACE de micro_avancer() : vide la file du micro dans
// sa capture, comme lui, et écoute ce qui passe. Dès que la prise s'enregistre
// (START Sound : le quart de seconde d'avant compris), les comptes repartent à
// zéro et les places sont celles de la prise : micro_capture()->pcm[coups[i].ou].
// Un coup se compte 35 ms après, une syllabe dès sa voyelle. À appeler encore une
// fois après micro_arreter ou micro_fermer (la fin de la prise), mais plus après
// prise_commencer, qui récrit les trames.
void ecoute_micro(ecoute_t *e);

// La même chose sans micro : des trames brutes à prise_freq(), dans l'ordre, par
// paquets de n'importe quelle taille.
void ecoute_bloc(ecoute_t *e, const int16_t *pcm, uint32_t nb);

// Le tempo que battent les coups comptés : écrit milli_bpm, temps, debut et fin.
// Faux, et milli_bpm à 0 : ils n'en battent pas (il en faut cinq, et quatre sur
// cinq à leur place). Un tempo peut toujours se compter au double ou à la moitié.
// 5 à 30 ms sur la DS (compté) : pas à chaque image.
bool ecoute_tempo(ecoute_t *e);

// ---------------------------------------------------------------------------
// Sur une prise finie

// La prise traitée (prise_commencer, prise_avancer jusqu'au bout), pas encore
// gardée ou gardée : elle n'est que lue, et doit rester là jusqu'à la fin. Une
// seule prise à la fois.
void ecoute_commencer(ecoute_t *e, const prise_t *p);
bool ecoute_avancer(ecoute_t *e);           // vrai : il en reste
void ecoute_prise(ecoute_t *e, const prise_t *p);       // d'un trait

// Ce qu'il faut proposer à qui a enregistré pour « demande » : e->type s'il ne
// lui va pas (six coups pour une NOTE), sinon « demande ». Une boucle au clic
// peut être n'importe quoi, un nuage et une bande aussi : rien n'est proposé.
ecoute_type_t ecoute_proposer(const ecoute_t *e, ecoute_type_t demande);

// Les attaques d'un morceau de prise, [de, a[, d'un trait : e->coups et
// e->syllabes, à leur place dans pcm (sans continu : une prise traitée ou
// gardée). Le même morceau les redonne toujours. Compté sur la DS : 25 ms par
// seconde de son.
void ecoute_attaques(ecoute_t *e, const int16_t *pcm, uint32_t nb, uint32_t de, uint32_t a);

#endif
