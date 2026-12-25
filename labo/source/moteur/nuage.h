// TakoTakt Lab : GRAIN, le sixième module de PUSH (fiche E15 de
// PLAN-SAMPLER.md). Sans libnds.
//
// Ce que joue le Lab, oscillateurs compris, entre dans un anneau de deux
// secondes et en ressort en nuage de grains (coeur/grain.h), avant CHORUS,
// SPACE et TONE. moteur.c l'appelle (« Les prises »), en direct comme au rendu.
//
//   entrée (+ le retour, + le micro) → l'anneau → le nuage → mélange → sortie
//
// Le nuage suit le son d'un demi-grain (16 ms au moins) : il lui répond, et le
// retour le répète.
//
// Seule une machine forte le calcule (labo_est_forte ; dans la ROM, il n'est
// même pas compilé : MACHINE_FORTE). Sur la DS, GRAIN allumé ne change rien au
// son : il sort sec, tel quel, quel que soit MIX, en direct comme au rendu. Sa
// page le dit. Un son fait sur l'iPhone s'y ouvre donc et s'y joue, ses réglages
// gardés.
//
// Le gel ne tient jamais du silence : GRAIN gelé garde ce qui sonne (une
// demi-seconde au moins, ou ce qu'il en reste quand un son court s'éteint) ; si
// rien ne sonne encore, il attend le prochain son. C'est ainsi qu'un son
// enregistré gelé se rend : le début de sa note entre, et le nuage la tient.

#ifndef NUAGE_H
#define NUAGE_H

#include <stdbool.h>
#include <stdint.h>

// Les valeurs de la table (R_GRAIN_…), telles quelles.
typedef struct
{
    uint8_t marche;
    uint8_t taille, densite;    // 0 à 127 : les lois de grain.h (DENSITY sur trois couches : 3 à 300 par seconde)
    uint8_t dispersion;         // 0 à 127 : jusqu'à une seconde en arrière
    uint8_t intervalle;         // INTERVALLE_…, un grain sur deux
    uint8_t largeur;            // 0 à 100
    uint8_t gel;
    uint8_t retour;             // 0 à 100 : 100 rend 85 % du nuage à l'anneau
    uint8_t melange;            // 0 à 100, à puissance égale
} nuage_reglages_t;

// Les entrées que branche moteur.c.
void nuage_init(void);
void nuage_regler(const nuage_reglages_t *r);
void nuage_bloc(int16_t *bloc);         // BLOC trames stéréo, sur place
// L'anneau vide, la graine reposée, chaque réglage arrivé : après lui, les mêmes
// blocs donnent les mêmes blocs, à l'octet.
void nuage_vider(void);
uint32_t nuage_memoire(const nuage_reglages_t *r);

// Le micro dans le nuage : la page de GRAIN le donne, le nuage seul l'entend
// (il ne sort jamais tel quel).
//
// Au haut-parleur, le son revient dans le micro : tant qu'aucun casque n'est
// branché et que le micro est ouvert, MIX s'arrête à NUAGE_PLAFOND, quoi que dise
// son réglage, et le nuage ne dépasse jamais NUAGE_CRETE_MAX : un accrochage ne
// peut pas monter.
#define NUAGE_PLAFOND 25        // de MIX, sur 100
#define NUAGE_CRETE_MAX 8192    // −12 dB
void nuage_micro(bool ouvert, bool casque);             // à chaque image
void nuage_micro_donner(const int16_t *pcm, uint32_t nb);   // mono, à prise_freq()

// Pour l'écran.
typedef struct
{
    bool gele;                  // il tient un son
    bool attend;                // FREEZE est à On, et rien n'a encore sonné
    uint8_t melange;            // le MIX qu'on entend, sous le plafond
} nuage_etat_t;
nuage_etat_t nuage_etat(void);

#endif
