// TakoTakt Lab : importer un fichier de takotakt/import/ (PLAN-SAMPLER.md, E25).
//
// Ce dossier reçoit les WAV que la coque de l'iPhone a convertis (coque_demander)
// et ceux que TakoTakt DS rend pour le Lab. Un fichier devient une prise : mono,
// à prise_freq(), passée par le traitement d'une prise au micro (prise.h) qui en
// coupe le silence, remonte le niveau et propose sa note et sa boucle. À qui
// l'appelle de la garder (prise_garder).
//
// Tout se fait par étapes, une par image, pour que l'écran suive : lire et mettre
// en mono, rééchantillonner (outils_temps.h), traiter.
//
// Ce que la machine sait importer :
//  - une machine forte (l'iPhone) : toute fréquence de 4 à 192 kHz ;
//  - la DS : 16 364 Hz (telle quelle) et 32 728 Hz (réduite de moitié), celles de
//    ses sons et de ce que TakoTakt DS rend. Elle n'a pas de quoi en
//    rééchantillonner d'autres.
// Un fichier plus long que la plus longue prise (60 s ; 8 s sur la DS) n'entre
// que par son début (import_info_t.coupe).
//
// Sans libnds : le Mac des essais lit les mêmes fichiers que la DS.

#ifndef IMPORTER_H
#define IMPORTER_H

#include <stdbool.h>
#include <stdint.h>

#include "coeur/projet.h"
#include "modele/prise.h"

#define IMPORT_MAX 200          // ceux que la liste montre au plus
#define IMPORT_NOM_MAX 96       // octets du nom d'un fichier, « .wav » et zéro final compris

typedef struct
{
    char nom[IMPORT_NOM_MAX];   // avec « .wav »
    uint32_t octets;
} import_fichier_t;

// Les WAV de takotakt/import/, triés par nom (sans ouvrir aucun d'eux). 0 sans
// carte ou sans dossier.
int import_lister(import_fichier_t *liste, int max);

// Pourquoi un fichier ne s'importe pas ici.
enum
{
    IMPORT_OK,
    IMPORT_ILLISIBLE,       // pas un WAV que le Lab sait lire, ou une fréquence hors bornes
    IMPORT_COURT,           // moins de deux centièmes de seconde
    IMPORT_IPHONE,          // une fréquence que seule une machine forte sait changer
    IMPORT_MEMOIRE,         // plus de mémoire
    IMPORT_ABANDON,         // rien à faire : aucun travail
};

typedef struct
{
    uint8_t refus;          // IMPORT_…
    uint8_t canaux;         // 1 ou 2
    bool coupe;             // plus long que la plus longue prise : seul son début entre
    uint32_t frequence;     // Hz
    uint32_t trames;        // dans le fichier
} import_info_t;

// L'en-tête seul.
import_info_t import_regarder(const char *nom);

// Le nom du son d'un fichier : « kick 2.wav » → « kick 2 » (NOM_MAX octets).
void import_nom_du_son(const char *fichier, char nom[NOM_MAX]);

// Le travail, un à la fois (le suivant abandonne celui d'avant).
// Faux : refusé, import_echec dit pourquoi.
bool import_commencer(const char *nom);
// Une étape ; vrai tant qu'il en reste.
bool import_avancer(void);
int import_part(void);              // 0 à 100, pour l'écran
// Fini et réussi : la prise traitée (ses échantillons sont ici jusqu'à
// import_oublier), prête pour prise_garder. NULL sinon.
const prise_t *import_prise(void);
int import_echec(void);             // IMPORT_… ; IMPORT_OK tant que rien n'a raté
bool import_coupe(void);            // ce travail n'a pris que le début du fichier
void import_oublier(void);          // tout rendre, à tout moment

// Un nom que personne n'a sur la carte : « kick », sinon « kick 2 », « kick 3 »…
// (NOM_MAX tenu) ; « cible » reçoit le fichier qu'un son neuf de ce nom
// prendrait (carte_cible). Faux : pas de nom libre, ou pas de carte.
bool import_nom_libre(char nom[NOM_MAX], char cible[FICHIER_MAX]);

#endif
