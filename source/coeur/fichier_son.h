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
// LE FORMAT (versions 1 à 3)
//
// Les nombres sont petit-boutistes. Le fichier : un en-tête de 64 octets,
// puis des morceaux à la suite, jusqu'au dernier octet.
//
// L'en-tête :
//
//   où  octets
//    0  4   la marque, « TSON »
//    4  2   la version du format : 3 ; 1, ou 2 pour un sample de plus de 8 zones, d'un Lab d'avant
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
//   « PATC »  toujours là. Les réglages du patch, un octet chacun, dans
//             l'ordre des P_… de synthe.h : 68 (NB_PARAMS), ou 40 dans les
//             versions 1 et 2 (NB_PARAMS_V9 : patch_depuis_v9 les relit, au
//             même son). Avec un sample aussi : le patch
//             qui le joue (neutre pour un son rendu, entier pour une prise).
//   « SAMP »  s'il y a un sample. Ce qu'il est, sans ses échantillons :
//               0  2  sa fréquence en Hz, 16364 ou 32728 (le bus divisé par 2048 ou 1024)
//               2  1  ses canaux, 1 (mono) ou 2 (stéréo)
//               3  1  son nombre de zones, 1 à 8 (jusqu'à 16 dans la version 2)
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
//             Dans la version 2, la neuvième zone est « ZON9 », les dixième à
//             seizième « ZONA » à « ZONG ».
//   « LABO »  la recette du Lab, s'il y en a une (la source, les réglages de
//             PUSH, de PLAY et d'EXPORT). Le format ne regarde pas ces
//             octets : au Lab d'y mettre sa propre version.
//   « PRIS »  la prise brute, s'il y en a une : ses échantillons et rien
//             d'autre, toujours en mono, 16 bits signés, 16 364 Hz.
//
// Les morceaux venus avec le sampler (décembre 2026). Une ROM d'avant les
// saute, et joue le son comme elle sait : d'un trait.
//
//   « GRAI »  le nuage du son : GRAIN_OCTETS (32) octets, ceux d'une piste
//             dans un projet (commun.h ; grain.h les nomme). Avec un sample.
//   « TEMP »  le tempo d'une boucle, 8 octets :
//               0  4  en millièmes de battement par minute (120 000 : 120),
//                     de FSON_TEMPO_MIN à FSON_TEMPO_MAX
//               4  2  les temps (les noires) que dure la boucle, 1 à FSON_TEMPS_MAX
//               6  2  réserve, 0
//   « ETIQ »  ce qui range le son dans une liste, 16 octets :
//               0  1  favori : 0 ou 1
//               1  3  réserve, 0
//               4  12 son étiquette : UTF-8, zéro final, puis des zéros
//                     (FSON_ETIQUETTE) ; "" : aucune
//             De taille fixe : il se récrit sur place, sans toucher au reste
//             (fson_etiquette_morceau). Abîmé, il se lit « sans étiquette » :
//             le son, lui, reste bon.
//   « TABL »  le sample est une table d'ondes, 8 octets :
//               0  2  les trames d'un cycle, FSON_CYCLE_MIN à FSON_CYCLE_MAX
//               2  2  le nombre de cycles, 1 à FSON_CYCLES_MAX
//               4  4  réserve, 0
//             Les cycles sont les premières trames de la première zone, à la
//             suite : elle en a au moins cycle × nombre.
//   « TYPE »  le type de sampling d'un son du Lab qui l'a choisi, un octet :
//             FSON_TYPE_…. Il ne fait que se dire : abîmé, d'une autre taille
//             ou d'un type à venir, il se lit « sans type », et le son reste bon.
//   « PR01 » à « PR16 »  les prises d'un son, chacune avec sa fréquence et
//             sa longueur, en mono, 16 bits signés :
//               0  2  sa fréquence en Hz, 16364 ou 32728
//               2  2  réserve, 0
//               4  4  sa longueur, en trames
//               8     ses échantillons, 2 octets par trame
//             Une seule prise à 16 364 Hz qui tient dans FSON_PRIS_TRAMES_MAX
//             reste « PRIS » : les ROM d'avant la relisent.
//
// La version 2 : un sample de 9 à 16 zones, et rien d'autre. La version 3 : 68
// réglages dans le patch (la version 10 des projets), et jusqu'à 16 zones. Tout
// s'écrit en version 3.
//
// La hauteur d'une zone est racine + centièmes / 100 : ce qu'on entend quand
// on la lit telle quelle, à sa fréquence. Une prise chantée 12 centièmes sous
// le La3 : racine La3, centièmes −12. Jouer la note n, c'est transposer de
// n − racine − centièmes / 100 demi-tons.
//
// Ce que TakoTakt DS en lit : l'en-tête (la liste : le nom, la forme, le
// poids), « PATC », et pour un sample « SAMP » puis les zones, une à une, son
// nuage, sa table d'ondes et son tempo ; ce qui le range (« ETIQ ») et son type
// (« TYPE »). Il saute le reste, qui n'est qu'au Lab.
//
// Ce qui peut changer sans nouvelle version : un morceau d'une étiquette
// nouvelle, un octet de réserve, s'ils peuvent s'ignorer sans jouer un autre
// son. Tout le reste (un 69e réglage, un champ d'une zone…) demande une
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

#define FSON_VERSION 3
#define FSON_DOSSIER "sons"             // dans takotakt/, à côté de projets/
#define FSON_EXTENSION ".son"
#define FSON_ENTETE 64                  // octets de l'en-tête
#define FSON_ZONES_V1 8                 // au-delà : la version 2
#define FSON_ZONES_MAX 16
#define FSON_PRISES_MAX 16
// Ce que « PRIS » sait dire, et qu'une ROM d'avant relit : 8 s et un quart à
// 16 364 Hz.
#define FSON_PRIS_TRAMES_MAX (8 * 16364 + 16364 / 4)
#define FSON_ETIQUETTE 12               // octets d'une étiquette (UTF-8), zéro final compris
#define FSON_ETIQ_MORCEAU 32            // octets du morceau « ETIQ » entier (fson_etiquette_morceau)
#define FSON_TEMPO_MIN 20000u           // millièmes de battement par minute
#define FSON_TEMPO_MAX 999000u
#define FSON_TEMPS_MAX 4096
#define FSON_CYCLE_MIN 8                // trames d'un cycle d'une table d'ondes
#define FSON_CYCLE_MAX 4096
#define FSON_CYCLES_MAX 256
#define FSON_FREQ_BASSE 16364           // Hz ; aussi celle de la prise
#define FSON_FREQ_HAUTE 32728
#define FSON_CENTIEMES_MAX 100
#define FSON_OCTETS_MAX 0x7FFFFFFFu     // d'un fichier : fseek compte en long
#define FSON_MORCEAUX_MAX 64            // d'un fichier, ceux qu'on saute compris
#define FSON_BLOC 4096                  // octets lus ou écrits d'un coup, au plus

typedef enum { FSON_PATCH, FSON_SAMPLE } fson_forme_t;

// Ce que le Lab a fait de la prise (« TYPE »), dans l'ordre de ses TYPE_…
// (labo/source/modele/type.h) : il s'écrit dans les fichiers, il ne change jamais.
enum
{
    FSON_TYPE_NOTE, FSON_TYPE_KIT, FSON_TYPE_LOOP, FSON_TYPE_WAVE, FSON_TYPE_PLUCK,
    FSON_TYPE_TALK, FSON_TYPE_CLOUD, FSON_TYPE_PAD, FSON_TYPE_TAPE,
    FSON_NB_TYPES
};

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

// Le tempo d'une boucle (« TEMP »).
typedef struct
{
    uint32_t milli_bpm;     // FSON_TEMPO_MIN à FSON_TEMPO_MAX
    uint16_t temps;         // les noires que dure la boucle, 1 à FSON_TEMPS_MAX
} fson_tempo_t;

// Ce qui range un son dans une liste (« ETIQ »).
typedef struct
{
    uint8_t favori;                 // 0, 1
    char texte[FSON_ETIQUETTE];     // l'étiquette ; "" : aucune
} fson_etiquette_t;

// Une table d'ondes (« TABL ») : les premières trames de la première zone.
typedef struct
{
    uint16_t cycle;         // les trames d'un cycle, FSON_CYCLE_MIN à FSON_CYCLE_MAX
    uint16_t nb_cycles;     // 1 à FSON_CYCLES_MAX
} fson_table_t;

// Une prise (« PR01 » à « PR16 »), sans ses échantillons.
typedef struct
{
    uint16_t frequence;     // FSON_FREQ_BASSE ou FSON_FREQ_HAUTE
    uint32_t trames;        // 0 : pas de cette prise
} fson_prise_t;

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
    uint32_t prise_trames;      // 0 : pas de prise (« PRIS »)
    fson_table_t table;         // cycle à 0 : pas une table d'ondes
    fson_tempo_t tempo;         // milli_bpm à 0 : pas de tempo
    fson_prise_t prises[FSON_PRISES_MAX];   // « PR01 » à « PR16 » ; trames à 0 : pas de celle-là
    bool grain, etiquette;      // le fichier a ce morceau (fson_lire_grain, fson_lire_etiquette)
    uint8_t type;               // FSON_TYPE_… + 1 ; 0 : le fichier n'en dit pas
    // Pour fichier_son.c seul
    fson_lire_t lire;
    void *ctx;
    uint16_t version;
    fson_morceau_t patch, recette, prise, zones[FSON_ZONES_MAX];
    fson_morceau_t m_grain, m_tempo, m_etiquette, m_table, m_type, m_prises[FSON_PRISES_MAX];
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
// Le nuage (GRAIN_OCTETS octets, chacun remis dans ses bornes) et ce qui range
// le son. FSON_ABSENT : le fichier n'a pas ce morceau ; un refus laisse des
// zéros (pas de nuage ; ni favori ni étiquette). Le tempo de la boucle et la
// table d'ondes, eux, sont lus dès l'ouverture (l->tempo, l->table).
fson_etat_t fson_lire_grain(const fson_lecteur_t *l, uint8_t bloc[GRAIN_OCTETS]);
fson_etat_t fson_lire_etiquette(const fson_lecteur_t *l, fson_etiquette_t *e);
// Les échantillons de la prise i (0 : « PR01 »), l->prises[i].trames trames.
// Sa fréquence et sa longueur sont lues à l'ouverture, sans leur CRC : elles
// ne valent que si cette lecture réussit.
fson_etat_t fson_lire_prise_n(const fson_lecteur_t *l, int i, int16_t *trames, uint32_t max_trames);
// L'empreinte de ce que TakoTakt DS joue d'un sample ouvert : sa forme, ses
// zones (par le CRC que chacune porte, sans relire ses échantillons), sa table
// d'ondes et son tempo. La même : les deux fichiers jouent pareil dans un
// projet, même si l'un garde en plus la recette et les prises du Lab. 0 : un
// patch, ou un fichier qui se lit mal.
uint32_t fson_empreinte(const fson_lecteur_t *l);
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
    // Le sampler. Tout à zéro : le fichier d'avant, à l'octet.
    const uint8_t *grain;                   // le nuage, GRAIN_OCTETS octets (avec un sample) ; NULL : sans
    const fson_tempo_t *tempo;              // NULL : sans
    const fson_etiquette_t *etiquette;      // NULL : sans (une liste le lit alors « ni favori ni étiquette »)
    const fson_table_t *table;              // le sample est une table d'ondes ; NULL : non
    fson_prise_t prises[FSON_PRISES_MAX];   // « PR01 » à « PR16 » ; trames à 0 : sans
    const int16_t *prises_ech[FSON_PRISES_MAX];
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

// Ranger un son (un favori, une étiquette)
//
// Une étiquette remise dans les règles : UTF-8 coupé proprement, sans
// caractère de contrôle, espaces de bord ôtés, des zéros jusqu'au bout.
void fson_etiquette_regler(fson_etiquette_t *e, uint8_t favori, const char *texte);
// Sans réécrire le fichier, quand il a déjà son « ETIQ » : les
// FSON_ETIQ_MORCEAU octets du morceau entier, à poser dans le fichier à
// fson_etiquette_ou(l). 0 : il n'en a pas ; le recopier (fson_recopier).
uint32_t fson_etiquette_ou(const fson_lecteur_t *l);
void fson_etiquette_morceau(const fson_etiquette_t *e, uint8_t morceau[FSON_ETIQ_MORCEAU]);
// Recopie un fichier ouvert, morceau par morceau (ceux qu'on ne connaît pas
// aussi), en vérifiant chacun, à travers un tampon prêté de n octets (jusqu'à
// FSON_BLOC). « nom » : un autre nom (NULL : le sien) ; « e » : une autre
// étiquette (NULL : la sienne, s'il en a une), ajoutée s'il n'en avait pas.
// Pour dupliquer un son, ou ranger un son d'avant le sampler. Un refus laisse
// une copie coupée, à supprimer : écrire à côté, puis renommer.
fson_etat_t fson_recopier(const fson_lecteur_t *l, const char *nom, const fson_etiquette_t *e,
                          fson_ecrire_t ecrire, void *ctx, void *tampon, uint32_t n);

// CRC-32, de proche en proche : fson_crc(fson_crc(0, a, n), b, m) est celui
// de a suivi de b.
uint32_t fson_crc(uint32_t crc, const void *octets, uint32_t n);

#endif
