// TakoTakt Lab : le son en cours, la table de tous les réglages, le chemin
// d'écriture et les gestes. Sans libnds : compilé aussi sur le Mac.
//
// La règle : on ne lit un réglage que par son_valeur (ou son_lire), on ne
// l'écrit que par son_regler, entre son_geste_debut et son_geste_fin. C'est ce
// chemin qui borne la valeur, prévient le moteur (labo_regler) et, à la fin du
// geste, l'historique (historique_geste).

#ifndef MODELE_SON_H
#define MODELE_SON_H

#include "labo.h"

// La table des réglages

enum { JAUGE_PLEINE, JAUGE_MILIEU, JAUGE_CRANS };

// La loi du texte d'un réglage.
enum
{
    TX_NOMBRE,      // « 90 », avec l'unité de la table
    TX_SIGNE,       // la valeur moins le centre : « +16 », « –3 », « 0 »
    TX_CHOIX,       // un nom par valeur (choix)
    TX_SYNTHE,      // la loi de synthe_texte_valeur, écrite à l'anglaise : « 552 Hz », « 331 ms », « 1.2 s »
    TX_PAN,         // « Center », « L 12 », « R 12 »
    TX_VOIX,        // « 1 voice », « 2 voices » (la valeur plus un)
    TX_NOTE,        // « C1 » (MIDI 60 = C3)
    TX_CENTIEMES,   // des centièmes de seconde : « 0.12 s »
    TX_DECAY,       // SPACE : 0 à 100 → 0,3 à 12 s (loi_decay_ms)
    TX_MILIEU,      // TONE : 0 à 100 → 100 Hz à 8 kHz (loi_milieu_hz)
    TX_CHORUS,      // CHORUS : 0 à 100 → 0,05 à 5 Hz (loi_chorus_chz)
    TX_TOURS,       // « 1 a loop », d'après les choix
    TX_VITESSE,     // la tête d'un nuage : deux fois la valeur moins le centre, « +100 % », « –200 % »
    // Les types (fiche T00)
    TX_RANG,        // la valeur plus un, « of » combien en a le son en cours : « 3 of 6 » (un coup, une prise)
    TX_RELATIF,     // un nombre qui peut être négatif, sans « + » : « 100 », « –140 », avec l'unité de la table
    TX_DIXIEMES,    // des dixièmes : « 124.0 », « 0.6 », avec l'unité de la table
    TX_GEO,         // 0 à 100 → une durée, en progression géométrique (loi_wave_ms, loi_pluck_ms) : « 0.8 s »
    TX_COUP,        // PLUCK › HIT : deux millisecondes par cran, « 40 ms » ; au bout, « All »
    TX_ACCORD,      // PAD › TUNE : « Off », ou la note de ROOT du son en cours
};

typedef struct
{
    const char *nom;            // dans la case : « CUTOFF »
    const char *titre;          // en haut, quand la case est tenue : « AMP ATTACK » (NULL : le nom)
    int16_t min, max;           // les bornes (la machine en resserre : reglage_max ; le son aussi : son_min, son_max)
    int16_t depart;             // dans un son neuf (INIT)
    int16_t centre;             // JAUGE_MILIEU et TX_SIGNE : la valeur du milieu
    uint8_t jauge;              // JAUGE_…
    uint8_t texte;              // TX_…
    const char *unite;          // TX_NOMBRE, TX_SIGNE : « ms », « dB », « c » ("" : aucune)
    const char *const *choix;   // TX_CHOIX, TX_TOURS : max − min + 1 noms
    const char *aide[3];        // trois lignes de AIDE_MAX caractères au plus
} reglage_t;

#define AIDE_MAX 24
extern const reglage_t REGLAGES[NB_REGLAGES];

// Le texte d'une valeur, en deux morceaux : « 552 » et « Hz », « Saw » et "".
// L'unité est celle de l'écran du haut (« cents ») ; reglage_texte_case écrit
// les deux comme dans une case (« 552 Hz », « +8 c »).
#define TEXTE_VALEUR 16
#define TEXTE_UNITE 8
#define TEXTE_CASE 24
void reglage_texte(int id, int valeur, char val[TEXTE_VALEUR], char unite[TEXTE_UNITE]);
void reglage_texte_case(int id, int valeur, char buf[TEXTE_CASE]);
const char *reglage_titre(int id);
// Le module de la chaîne où vit un réglage (MODULE_AUCUN : PLAY, EXPORT, le micro, les outils).
int reglage_module(int id);
// La borne haute d'un réglage sur cette machine : celle de la table, sauf les
// temps de la prise (START, END, LOOP AT) et LENGTH, qui s'arrêtent à la plus
// longue prise de la machine (prise_secondes_max : 8 s sur la DS). C'est elle
// que lisent les jauges, le stylet et son_max, pas REGLAGES[id].max.
int reglage_max(int id);
// Le type et les blocs des types (pas ce que PLAY y gagne : reglage_de_play).
static inline bool reglage_de_type(int id) { return id >= R_TYPE && id < R_JEU; }
// Ce qui découpe ou lit la prise : REC, son nuage, ses tranches, ses prises, son
// type et les réglages de chaque type.
// (L'historique les range sous « REC », la cuisson les écoute : labo_cuire.)
static inline bool reglage_de_rec(int id)
{
    return (id >= R_REC_START && id <= R_REC_XFADE) || (id >= R_CLOUD_MODE && id <= R_TAKES_LAYOUT) || reglage_de_type(id);
}
static inline bool reglage_du_nuage(int id) { return id >= R_CLOUD_MODE && id <= R_CLOUD_FOLLOW; }
// Ce que valent pour le moteur les réglages à loi : des millisecondes, des
// hertz, des centièmes de hertz ; les choix à nombres (tours, zones, durées).
int loi_decay_ms(int v);
int loi_milieu_hz(int v);
int loi_chorus_chz(int v);
int loi_tours(int v);           // R_MOTION_x_TURNS : 1, 2, 3, 4, 6 ou 8
int loi_zones(int v);           // R_EXPORT_ZONES : 1, 2, 3, 4, 6 ou 8
int loi_tete_ms(int v);         // R_EXPORT_HEAD : 500, 1000, 2000 ou 4000
int loi_boucle_ms(int v);       // R_EXPORT_LOOP : 1000, 2000, 4000 ou 8000
int loi_micro_s(int v);         // R_MICRO_LENGTH : 2, 4, 8, 15, 30 ou 60
int loi_epais(int v);           // R_CLOUD_THICK : 16, 48, 100 ou 200 grains
int loi_mesures(int v);         // R_TOOL_BARS, R_LOOP_BARS, R_MICRO_BARS : 1, 2, 4 ou 8
int loi_wave_ms(int v);         // R_WAVE_RATE : 0 à 100 → 0,2 à 20 s
int loi_pluck_ms(int v);        // R_PLUCK_DECAY : 0 à 100 → 0,1 à 20 s
// Les phrases que R_PLAY_PHRASE offre : les cinq du socle, puis YOURS, TRACK et
// DRONE quand leur fiche (T22) est là et le dit (NB_PHRASES_TYPES).
void reglage_phrases_poser(int combien);
// Les projets que PROJECT offre (TRACK), tant que sa page les montre : leur nombre, et le
// nom de chacun, que sa case écrit. NULL : elle n'a que des numéros.
void reglage_projets_poser(const char *(*nom)(int projet), int combien);

// Un son, sans toucher au son en cours (pour le préparer, le lire d'un
// fichier, le comparer)

// Un réglage du synthé qu'aucune page du Lab ne montre et qui suit celui-ci tant qu'ils
// sont égaux : l'enveloppe de la hauteur suit celle du filtre, et la vélocité du filtre,
// celle du volume (un seul réglage les menait jusqu'à la version 9 des projets).
// −1 : aucun.
int son_compagnon(int id);

void son_init(son_t *s);                        // INIT : une scie, le filtre ouvert, rien d'autre
void son_usine(son_t *s, int prereglage);       // un son d'usine (PREREGLAGES du cœur)
int son_lire(const son_t *s, int id);
void son_ecrire(son_t *s, int id, int valeur);  // borné ; ne prévient personne
int son_min(const son_t *s, int id);
int son_max(const son_t *s, int id);
// Tout le son dans ses bornes : après avoir changé sa prise, ou ce dont
// dépendent les bornes d'autres réglages.
void son_borner(son_t *s);
// Un réglage sans objet ici (un tiret dans sa case) : WIDTH sans carré, FM hors
// du mode FM, MIX quand la source est une prise…
bool son_sans_objet(const son_t *s, int id);
bool son_pousse(const son_t *s, int push);      // ce module de PUSH (0 à 5) est allumé
int son_nb_pousses(const son_t *s);
int son_forme(const son_t *s);                  // FORME_PATCH ou FORME_SAMPLE
uint32_t son_poids(const son_t *s);             // en octets, sur la carte
void son_texte_poids(uint32_t octets, char buf[12]);    // « 654 K », « 1 309 K », « 64 » sous mille

// Le bloc du nuage de la prise, tel que le cœur le lit (synthe_grain) et que le
// fichier le garde (« GRAI ») : l'octet k est le réglage R_CLOUD_MODE + k, la
// réserve à zéro, puis ce que le type du son en fait (nuage_<type>,
// modele/type.h). Une prise lue d'un trait, ou une source d'oscillateurs : des
// zéros partout, quoi que valent les autres réglages.
void son_nuage(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
// L'inverse : les réglages d'après un bloc (un son rouvert sans recette), bornés.
void son_nuage_poser(son_t *s, const uint8_t bloc[GRAIN_OCTETS]);

// La recette : ce que le fichier .son garde du Lab, opaque pour TakoTakt DS
// (la source, la prise gardée, les réglages de REC, PUSH, PLAY et EXPORT). Le
// patch et le nom n'y sont pas : le fichier les a déjà. Version 2 (le sampler :
// GRAIN, le nuage, les tranches) ; un son qui n'en règle rien s'écrit encore en
// version 1, à l'octet comme avant : un Lab d'avant le rouvre.
#define RECETTE_MAX (8 + 2 * NB_REGLAGES_LAB)
int son_recette_ecrire(const son_t *s, uint8_t *buf, int max);     // les octets écrits, 0 si max est trop court
bool son_recette_lire(son_t *s, const uint8_t *buf, int n);        // faux : illisible, le son n'a pas changé

// Ce qu'un son garde de ses prises et que son_t ne dit pas (fiche E23,
// modele/prise_cuite.h) : jusqu'à PRISES_MAX prises, chacune avec son réglage de
// REC, son tempo et ses coupes retouchées. Dans son_t : la prise choisie seule.
#define PRISES_MAX 16
#define TRANCHES_MAX 16
#define NB_REGLAGES_PRISE (R_REC_XFADE - R_REC_START + 1)

// Des coupes posées à la main, en trames de la prise, dans l'ordre (nb d'entre
// elles : une tranche de plus). Elles valent pour les réglages SLICES et COUNT
// (« mode », « compte ») où elles ont été retouchées ; mode SLICE_OFF : aucune.
typedef struct
{
    uint8_t mode, compte, nb;
    uint32_t ou[TRANCHES_MAX - 1];
} coupes_t;

typedef struct
{
    uint32_t trames;
    int16_t rec[NB_REGLAGES_PRISE];     // R_REC_START à R_REC_XFADE
    uint32_t milli_bpm;                 // son tempo (0 : aucun), et les temps qu'elle dure
    uint16_t temps;
    coupes_t coupes;
} detail_prise_t;

typedef struct
{
    uint8_t nb, choisie;                // la prise que REC règle : celle de son_t
    detail_prise_t p[PRISES_MAX];
} detail_prises_t;

// La recette 3 : la 2, le nombre de ses réglages, et le détail des prises. Elle
// ne s'écrit que s'il y a de quoi (d non NULL : plusieurs prises, ou des coupes
// retouchées) ; sinon, les mêmes octets que son_recette_ecrire. À la lecture,
// d->nb vaut 0 si la recette n'en dit rien. Les trames sont celles du son
// (son_t.prise_trames) : à la carte de les traduire si le fichier compte
// autrement.
#define RECETTE_VERSION_PRISES 3
#define RECETTE_PRISES_MAX (RECETTE_MAX + 6 + PRISES_MAX * (4 + 2 * NB_REGLAGES_PRISE + 6 + 3 + 4 * (TRANCHES_MAX - 1)))
int son_recette_ecrire_prises(const son_t *s, const detail_prises_t *d, uint8_t *buf, int max);
bool son_recette_lire_prises(son_t *s, detail_prises_t *d, const uint8_t *buf, int n);

// Ce qu'un son garde pour ses types et qui n'est pas un réglage (fiche T00). Il
// vit dans modele/type.c (type_detail) ; ici, sa forme. Tout à zéro : rien.
//  - KIT : l'accord, le niveau et le groupe d'étouffement de chaque coup (R_KIT_TUNE,
//    R_KIT_LEVEL et R_KIT_CHOKE sont ceux du coup choisi ; ses bords sont les coupes
//    de la prise, coupes_t) ;
//  - le motif YOURS de BEAT, l'ordre YOURS d'une boucle, la phrase YOURS : les octets
//    de beat_yours_t et d'ordre_yours_t (modele/motif.h) et de phrase_yours_t
//    (modele/phrase_plus.h), tels quels ;
//  - TRACK : le fichier du projet (sans « .sds ») et la piste ;
//  - la prise « faite » (la nappe de PAD, la phrase aplatie de TALK) : une prise de
//    plus du son, la dernière, que les prises d'un instrument ne comptent pas
//    (prise_faite, modele/prise_cuite.h) ; ici, pour quel type elle a été faite
//    (le type plus un ; 0 : il n'y en a pas).
#define DETAIL_COUPS TRANCHES_MAX
#define DETAIL_MOTIF 128
#define DETAIL_ORDRE 16
#define DETAIL_PHRASE 388
#define DETAIL_PROJET 32
typedef struct
{
    struct
    {
        int8_t accord, niveau;          // en demi-tons, en décibels
        uint8_t groupe, reserve;        // 0 : aucun ; 1 : A ; 2 : B
    } coups[DETAIL_COUPS];
    uint8_t motif[DETAIL_MOTIF];
    uint8_t ordre[DETAIL_ORDRE];
    uint8_t phrase[DETAIL_PHRASE];
    char projet[DETAIL_PROJET];
    uint8_t piste;
    uint8_t faite;
    uint8_t reserve[2];
} __attribute__((aligned(4))) detail_types_t;       // (la phrase se lit sur place : des nombres de 16 bits)

// La recette 4 : les types. Comme la 3 (le nombre de réglages, les réglages
// jusqu'au micro), puis « PR » et le détail des prises (aucune : « PR », 0, 0),
// puis « TY » et le détail des types, morceau par morceau : une lettre (K : les
// coups, M : le motif, O : l'ordre, Y : la phrase, T : le projet et la piste,
// F : la prise faite), sa taille sur deux octets, ses octets ; un morceau tout à
// zéro ne s'écrit pas, une lettre inconnue se saute. R_TYPE y vaut 0 tant que le
// type n'est pas choisi, sinon le type plus un.
//
// Elle ne s'écrit que si le son dit quelque chose de ses types : un type choisi,
// un réglage d'un bloc hors de son départ, un détail (t non NULL et pas vide).
// Sinon, les mêmes octets que son_recette_ecrire_prises : un Lab d'avant rouvre
// le son, et un son d'avant se récrit à l'octet.
#define RECETTE_VERSION_TYPES 4
#define RECETTE_TYPES_MAX (RECETTE_PRISES_MAX + 3 + 6 * 3 + (int)sizeof(detail_types_t))
int son_recette_ecrire_types(const son_t *s, const detail_prises_t *d, const detail_types_t *t, uint8_t *buf, int max);
// À la lecture, *t est vide si la recette n'en dit rien.
bool son_recette_lire_types(son_t *s, detail_prises_t *d, detail_types_t *t, const uint8_t *buf, int n);

// Le son en cours

const son_t *son(void);
int son_valeur(int id);                         // son_lire(son(), id)
// Au démarrage : « Pad chaud », le premier son d'usine, chargé.
void son_demarrer(void);
// Ce qui n'est pas du son : le micro (LENGTH, START, GAIN) et les outils de la
// prise (R_TOOL_…) sont à la machine, PLAY à qui écoute. Aucun ne marque le son
// « EDITED » ; reglage_du_micro dit vrai pour les outils aussi.
static inline bool reglage_du_micro(int id) { return id >= R_MICRO_LENGTH && id < NB_REGLAGES; }
static inline bool reglage_de_play(int id)
{
    return (id >= R_PLAY_PHRASE && id <= R_PLAY_HOLD) || (id >= R_JEU && id < R_MICRO_LENGTH);
}
// Un son qui n'a pas de réglages de PLAY à lui (un son d'usine, INIT, une piste
// d'un projet, une prise) : la phrase, le tempo… restent ceux du son en cours. À
// appeler juste avant son_charger ; un fichier du Lab, lui, apporte les siens.
void son_garder_play(son_t *s);
// Remplacer le son en cours : un son chargé, tiré, une prise gardée. Le micro
// reste comme il est réglé, quoi que dise « s ». Le moteur le reçoit entier, l'historique repart (« quoi » : sa première ligne, par
// exemple « Pad chaud loaded »), le son n'est plus « EDITED ».
void son_charger(const son_t *s, const char *quoi);
// Le même son, une autre prise choisie, ajoutée ou ôtée (prise_cuite.c) :
// l'historique repart, puisqu'il ne sait revenir qu'avec la même prise, mais ce qui
// n'était pas enregistré ne l'est toujours pas. « altere » : ce geste-là change
// aussi le son (une prise de plus, de moins).
void son_changer_de_prise(const son_t *s, const char *quoi, bool altere);
// Quelque chose du son a changé qui n'est pas un réglage (une coupe, une prise) :
// il est « EDITED », et la question avant de perdre se pose, jusqu'à ce qu'il soit
// enregistré.
void son_alterer(void);
// Le remettre tel qu'il était (l'historique qui revient en arrière) : le
// moteur le reçoit, l'historique n'en sait rien.
void son_remettre(const son_t *s);
void son_nommer(const char *nom);
bool son_modifie(void);                         // « EDITED »
void son_marquer(bool modifie);                 // enregistré (faux), ou revenu au départ

// Les gestes. Un geste : tout ce qui change entre le stylet posé et levé, ou
// pendant que A est tenu ; il fait une ligne de l'historique. son_regler hors
// d'un geste en fait un à lui seul.
#define GESTE_MAX 8
typedef struct
{
    uint8_t n;
    struct
    {
        int16_t id, avant, apres;
    } r[GESTE_MAX];
} geste_t;
void son_geste_debut(void);
bool son_regler(int id, int valeur);            // vrai si la valeur a changé
// Le même, sans ce que la case d'un réglage retient : R_TYPE prend aussi un type
// pas encore livré (type_changer, modele/type.h).
bool son_regler_tout(int id, int valeur);
void son_geste_fin(void);
bool son_geste_en_cours(void);
// Pendant un geste : la valeur d'avant lui (« Was 552 Hz ») ; sinon la valeur.
int son_avant(int id);

#endif
