// TakoTakt DS : le fichier .son, un son fait dans TakoTakt Lab.
//
// Le Lab l'écrit et le relit entier ; TakoTakt DS y prend un patch, ou un
// sample. Les deux ROM lisent le même format, décidé ici.
//
// Sur la carte : takotakt/sons/<fichier>.son, nommé comme un projet
// (projet_fichier_de et projet_fichier_choisir, projet.h : « Aurora » dans
// aurora.son, une copie du même nom dans aurora_2.son).
//
//
// LE FORMAT (version 1)
//
// Les nombres sont petit-boutistes. Le fichier : un en-tête de 64 octets,
// puis des morceaux à la suite, jusqu'au dernier octet.
//
// L'en-tête :
//
//   où  octets
//    0  4   la marque, « TSON »
//    4  2   la version du format, 1
//    6  2   réserve, 0
//    8  4   la taille du fichier entier, en octets
//   12  24  le nom du son : UTF-8, zéro final, puis des zéros (NOM_MAX)
//   36  1   la forme : 0 un patch, 1 un sample
//   37  1   le nombre de zones du sample (0 pour un patch, comme les trois suivants)
//   38  1   ses canaux
//   39  1   réserve, 0
//   40  2   sa fréquence, en Hz
//   42  2   réserve, 0
//   44  4   son poids : les octets de ses échantillons, toutes zones comprises
//   48  12  réserve, 0
//   60  4   le CRC des 60 octets d'avant
//
// Un morceau, qui commence toujours à un multiple de 4 :
//
//    0  4   son étiquette
//    4  4   n, la taille de son contenu en octets
//    8  4   le CRC des 8 octets d'avant
//   12  n   son contenu
//       0 à 3 zéros, pour finir à un multiple de 4
//       4   le CRC du contenu et de ces zéros
//
// Le CRC est celui de zip et de PNG (CRC-32). L'étiquette et la taille ont
// le leur : on passe d'un morceau à l'autre sans lire les contenus, en
// sachant que rien n'a été sauté par erreur.
//
// Les étiquettes connues. Chacune une fois au plus, dans n'importe quel ordre
// (le Lab les écrit dans celui-ci) ; celle qu'on ne connaît pas se saute :
//
//   « PATC »  toujours là. Les 40 réglages du patch, un octet chacun, dans
//             l'ordre des P_… de synthe.h. Avec un sample aussi : le patch
//             qui le joue (neutre pour un son rendu, entier pour une prise).
//   « SAMP »  s'il y a un sample. Ce qu'il est, sans ses échantillons :
//               0  2  sa fréquence en Hz, 16364 ou 32728 (le bus divisé par 2048 ou 1024)
//               2  1  ses canaux, 1 (mono) ou 2 (stéréo)
//               3  1  son nombre de zones, 1 à 8
//             puis 12 octets par zone, de la plus grave à la plus aiguë :
//               0  1  la racine : la note MIDI à laquelle elle a été rendue ou prise
//               1  1  ses centièmes, signés, −100 à +100
//               2  1  la dernière note qu'elle joue, plus haute que celle de la zone d'avant
//               3  1  réserve, 0
//               4  4  la tête, en trames : jouée une fois
//               8  4  la boucle, en trames : jouée ensuite tant que la note
//                     vit ; 0 : le son finit au bout de la tête
//   « ZON1 » à « ZON8 »  les échantillons de chaque zone, et rien d'autre :
//             la tête puis la boucle, en 16 bits signés, gauche et droite
//             alternées en stéréo. (tête + boucle) × canaux × 2 octets.
//   « LABO »  la recette du Lab, s'il y en a une (la source, les réglages de
//             PUSH, de PLAY et d'EXPORT). Le format ne regarde pas ces
//             octets : au Lab d'y mettre sa propre version.
//   « PRIS »  la prise brute, s'il y en a une : ses échantillons et rien
//             d'autre, toujours en mono, 16 bits signés, 16 364 Hz.
//
// La hauteur d'une zone est racine + centièmes / 100 : ce qu'on entend quand
// on la lit telle quelle, à sa fréquence. Une prise chantée 12 centièmes sous
// le La3 : racine La3, centièmes −12. Jouer la note n, c'est transposer de
// n − racine − centièmes / 100 demi-tons.
//
// Ce que TakoTakt DS en lit : l'en-tête (la liste : le nom, la forme, le
// poids), « PATC », et pour un sample « SAMP » puis les zones, une à une. Il
// saute le reste, qui n'est qu'au Lab.
//
// Ce qui peut changer sans nouvelle version : un morceau d'une étiquette
// nouvelle, un octet de réserve, s'ils peuvent s'ignorer sans jouer un autre
// son. Tout le reste (un 41e réglage, un champ d'une zone…) demande une
// version de plus, que les ROM d'avant refusent. Dans toute version, l'en-tête
// garde ses 64 octets, sa marque, sa version, son nom et son CRC à leur
// place : une ROM d'avant peut encore nommer le son qu'elle refuse.
//
//
// LIRE, ÉCRIRE
//
// La DS, l'iPhone, la 3DS et le Mac n'ont pas la même carte : on donne au
// lecteur une fonction qui lit, à l'écrivain une fonction qui écrit. Elles
// sont appelées par FSON_BLOC octets au plus : de quoi remplir le son entre
// deux appels (dans la boucle principale) et montrer où l'on en est.
//
// Tout ce qui vient du fichier est vérifié avant de servir. Un fichier coupé,
// abîmé ou d'une version à venir est refusé, et un refus ne laisse rien de
// faux dans la mémoire prêtée. Le patch ou une zone se vérifie quand on le
// lit : ouvrir ne lit pas les échantillons (fson_verifier le fait).
//
// Écrit et lu sous #if SAMPLES (fichier_son.c).

#ifndef FICHIER_SON_H
#define FICHIER_SON_H

#include <stdbool.h>
#include <stdint.h>

#include "projet.h"
#include "synthe.h"

#define FSON_VERSION 1
#define FSON_DOSSIER "sons"             // dans takotakt/, à côté de projets/
#define FSON_EXTENSION ".son"
#define FSON_ENTETE 64                  // octets de l'en-tête
#define FSON_ZONES_MAX 8
#define FSON_FREQ_BASSE 16364           // Hz ; aussi celle de la prise
#define FSON_FREQ_HAUTE 32728
#define FSON_CENTIEMES_MAX 100
#define FSON_OCTETS_MAX 0x7FFFFFFFu     // d'un fichier : fseek compte en long
#define FSON_MORCEAUX_MAX 64            // d'un fichier, ceux qu'on saute compris
#define FSON_BLOC 4096                  // octets lus ou écrits d'un coup, au plus

typedef enum { FSON_PATCH, FSON_SAMPLE } fson_forme_t;

typedef enum
{
    FSON_OK,
    FSON_CARTE,         // la carte n'a pas pu lire, ou écrire
    FSON_PAS_UN_SON,    // la marque n'y est pas
    FSON_A_VENIR,       // écrit par une version d'après
    FSON_ABIME,         // coupé, ou des octets faux
    FSON_PLACE,         // la mémoire prêtée est trop petite
    FSON_ABSENT,        // ce morceau n'y est pas
    FSON_INVALIDE,      // à l'écriture : un son que le format refuse
} fson_etat_t;

// Les champs de l'en-tête.
typedef struct
{
    char nom[NOM_MAX];
    uint8_t forme;          // FSON_PATCH ou FSON_SAMPLE
    uint8_t nb_zones;       // et la suite : 0 pour un patch
    uint8_t canaux;
    uint16_t frequence;
    uint32_t poids;         // les octets des échantillons du sample
    uint32_t octets;        // la taille du fichier
} fson_entete_t;

typedef struct
{
    uint8_t racine;         // note MIDI
    int8_t centiemes;       // −FSON_CENTIEMES_MAX à +FSON_CENTIEMES_MAX
    uint8_t derniere;       // la dernière note qu'elle joue
    uint32_t tete, boucle;  // en trames ; boucle 0 : le son finit
} fson_zone_t;

typedef struct
{
    uint16_t frequence;     // FSON_FREQ_BASSE ou FSON_FREQ_HAUTE
    uint8_t canaux;         // 1 ou 2
    uint8_t nb_zones;       // 1 à FSON_ZONES_MAX
    fson_zone_t zones[FSON_ZONES_MAX];
} fson_sample_t;

// Les octets des échantillons d'une zone, d'un sample entier (son poids).
uint32_t fson_octets_zone(const fson_sample_t *s, int z);
uint32_t fson_poids(const fson_sample_t *s);

// Lire

// Lit n octets (1 à FSON_BLOC) à cette position du fichier ; faux si elle ne
// peut pas les donner tous. Jamais appelée au-delà de la taille annoncée.
typedef bool (*fson_lire_t)(void *ctx, uint32_t position, void *octets, uint32_t n);

typedef struct
{
    uint32_t ou;            // où commence son contenu ; 0 : il n'y est pas
    uint32_t taille;
} fson_morceau_t;

// Un fichier ouvert : ce qu'il contient, et de quoi le lire.
typedef struct
{
    fson_entete_t entete;
    fson_sample_t sample;       // nb_zones à 0 pour un patch
    uint32_t recette_octets;    // 0 : pas de recette
    uint32_t prise_trames;      // 0 : pas de prise
    // Pour fichier_son.c seul
    fson_lire_t lire;
    void *ctx;
    fson_morceau_t patch, recette, prise, zones[FSON_ZONES_MAX];
} fson_lecteur_t;

// L'en-tête seul, pour une liste : 64 octets lus. « taille » : celle du
// fichier sur la carte, qui doit être celle qu'il annonce. À FSON_A_VENIR,
// seuls le nom et la taille sont remplis ; à tout autre refus, rien.
fson_etat_t fson_lire_entete(fson_lire_t lire, void *ctx, uint32_t taille, fson_entete_t *e);
// Ouvre un fichier : l'en-tête, la place de chaque morceau, les champs du
// sample. Rien à refermer ; « lire » et « ctx » servent jusqu'à la dernière lecture.
fson_etat_t fson_ouvrir(fson_lecteur_t *l, fson_lire_t lire, void *ctx, uint32_t taille);
// Le patch, chaque réglage remis dans ses bornes.
fson_etat_t fson_lire_patch(const fson_lecteur_t *l, patch_t *patch);
// Les échantillons de la zone z (0 à nb_zones − 1), fson_octets_zone octets.
// « max » : les octets de la mémoire prêtée. Un refus en cours de lecture la
// laisse à zéro : du silence.
fson_etat_t fson_lire_zone(const fson_lecteur_t *l, int z, int16_t *echantillons, uint32_t max);
// La recette du Lab (recette_octets) et la prise brute (prise_trames), pareil.
fson_etat_t fson_lire_recette(const fson_lecteur_t *l, void *octets, uint32_t max);
fson_etat_t fson_lire_prise(const fson_lecteur_t *l, int16_t *trames, uint32_t max_trames);
// Relit tout le fichier, morceaux inconnus compris, à travers un tampon prêté
// de n octets (jusqu'à FSON_BLOC, plus il est grand, plus vite c'est fait).
fson_etat_t fson_verifier(const fson_lecteur_t *l, void *tampon, uint32_t n);

// Écrire

// Écrit n octets (1 à FSON_BLOC) à la suite des précédents ; faux si elle ne
// peut pas.
typedef bool (*fson_ecrire_t)(void *ctx, const void *octets, uint32_t n);

// Un son à écrire. Rien n'y est copié : tout reste où il est.
typedef struct
{
    const char *nom;                        // remis dans les règles (nom_propre)
    const patch_t *patch;
    const void *recette;                    // la recette du Lab
    uint32_t recette_octets;                // 0 : sans
    const int16_t *prise;                   // la prise brute, à FSON_FREQ_BASSE
    uint32_t prise_trames;                  // 0 : sans
    const fson_sample_t *sample;            // NULL : la forme est un patch
    const int16_t *zones[FSON_ZONES_MAX];   // les échantillons de chaque zone
} fson_son_t;

// La taille du fichier que ce son donnera, 0 si le format le refuse.
uint32_t fson_taille(const fson_son_t *s);
// Écrit le fichier entier, du début à la fin. Un son refusé (FSON_INVALIDE)
// n'écrit rien ; un échec de la carte (FSON_CARTE) laisse un fichier coupé, à
// supprimer : écrire à côté, puis renommer, comme stockage.c.
fson_etat_t fson_ecrire(const fson_son_t *s, fson_ecrire_t ecrire, void *ctx);
// Renommer un son sans le réécrire : change le nom dans les FSON_ENTETE
// premiers octets d'un fichier, à remettre à leur place.
fson_etat_t fson_renommer(uint8_t entete[FSON_ENTETE], const char *nom);

// CRC-32, de proche en proche : fson_crc(fson_crc(0, a, n), b, m) est celui
// de a suivi de b.
uint32_t fson_crc(uint32_t crc, const void *octets, uint32_t n);

#endif
