// TakoTakt DS : le moteur de grains.
//
// Un son n'est plus lu d'un trait mais en nuage : des grains de quelques
// millisecondes, chacun pris quelque part dans le son, à sa hauteur, sous son
// enveloppe, qui se recouvrent. La place où ils naissent (la tête de lecture)
// avance à sa vitesse, sans que la hauteur bouge : on étire, on gèle, on
// disperse.
//
// Deux étages :
//  - le bloc d'un nuage, ses réglages : GRAIN_OCTETS octets, les mêmes dans le
//    projet, dans le fichier .son et dans le Lab. Compilé partout, la DS
//    comprise (elle garde et recopie un nuage qu'elle ne sait pas jouer) ;
//  - le moteur (grain_nuage_t), sur une machine forte seulement (MACHINE_FORTE) :
//    du calcul flottant, chaque grain lu finement comme par lire_fin de
//    rendu.itcm.arm.c. Il lit un sample, ou un anneau qu'on remplit à mesure.
//
// Dans le synthé, rien à faire que donner le bloc : synthe_grain (synthe.h).
// Hors du synthé (GRAIN de PUSH, le micro, l'écho, le bégaiement) : grain_effet.

#ifndef GRAIN_H
#define GRAIN_H

#include "commun.h"
#include "sample.h"

#ifndef GRAIN_OCTETS
#define GRAIN_OCTETS 32
#endif

// Les octets du bloc. Des zéros partout : la lecture d'un trait. Un nuage se
// commence par grain_defaut ou grain_prereglage, jamais par des zéros (64 est
// le « rien » des quatre poussées, 127 la fin de la fenêtre).
enum
{
    G_LECTURE,      // LECTURE_… : d'un trait, par grains, en table d'ondes
    G_TAILLE,       // un grain, de 5 à 500 ms (grain_taille_dms)
    G_DENSITE,      // de 1 à 100 naissances par seconde (grain_densite_c) ; G_EPAIS les multiplie
    G_PLACE,        // le milieu des grains dans la fenêtre : 0 son début, 127 sa fin
    G_VITESSE,      // la tête : 0 à 200 pour −200 à +200 % ; 100 à l'arrêt, 150 la vitesse du son
    G_GEL,          // 1 : la tête s'arrête, et ce qui pousse la place aussi
    G_D_PLACE,      // les hasards : autour de la tête, de 1 ms à la demi-fenêtre (grain_ecart_ms) ;
                    //   il dérègle aussi l'intervalle entre deux naissances
    G_D_HAUTEUR,    //   de ±3 centièmes à ±1 octave (grain_hauteur_c)
    G_D_PAN,        //   0 tous au centre, 127 d'un bord à l'autre, à puissance égale
    G_D_NIVEAU,     //   ce qu'un grain peut perdre de son niveau, 127 : tout
    G_FORME,        // GRAIN_CLOCHE…
    G_FENETRE_DE,   // la part du son d'où le nuage ne sort pas, de 0 (le début)…
    G_FENETRE_A,    //   … à 127 (la fin) ; dans l'ordre qu'on veut
    G_INTERVALLE,   // INTERVALLE_…
    G_INT_PART,     // la part des grains qui sautent de cet intervalle, en %
    G_ENVERS,       // la part des grains lus à rebours, en %
    G_TEMPO,        // 0 : la densité ; sinon une naissance par division (TEMPO_…)
    G_LFO_PLACE,    // les poussées, 64 : rien. Le LFO sur la place : ± la demi-fenêtre
    G_LFO_TAILLE,   //   le LFO sur la taille : ± deux octaves
    G_ENV_PLACE,    //   l'enveloppe de modulation sur la place : ± la fenêtre
    G_VEL_PLACE,    //   la vélocité (64 au milieu) sur la place : ± la demi-fenêtre
    G_NUAGE,        // 0 : un nuage par note ; 1 : un seul pour la piste, que ses notes se partagent
    G_EPAIS,        // 0 à 3 : 16, 48, 100 ou 200 grains à la fois, pour 1, 3, 6 ou 12 fois la densité
    G_MELANGE,      // la part du second sample, 127 : lui seul
    G_SUIVRE,       // 1 : la vitesse suit le tempo du projet (synthe_grain_boucle)
    NB_G            // 25 à 31 : réserve, à 0
};
enum { LECTURE_TRAIT, LECTURE_GRAINS, LECTURE_TABLE, NB_LECTURES };
// L'enveloppe d'un grain : douce (Hann) ; triangle ; une attaque de 1 ms puis
// un déclin ; la même retournée.
enum { GRAIN_CLOCHE, GRAIN_TRIANGLE, GRAIN_PERCUSSIVE, GRAIN_INVERSE, NB_FORMES_GRAIN };
enum { INTERVALLE_AUCUN, INTERVALLE_AIGU, INTERVALLE_GRAVE, INTERVALLE_QUINTE, INTERVALLE_QUARTE, INTERVALLE_DEUX,
       NB_INTERVALLES };
enum { TEMPO_LIBRE, TEMPO_NOIRE, TEMPO_CROCHE, TEMPO_CROCHE_T, TEMPO_DOUBLE, TEMPO_DOUBLE_T, TEMPO_TRIPLE, NB_TEMPOS };

// La plus haute valeur d'un octet (la plus basse est 0), et celle qui ne fait
// rien pour un réglage à deux sens (100 pour la vitesse, 64 pour les
// poussées), −1 pour les autres. 0 pour un octet de la réserve.
int grain_borne(int octet);
int grain_centre(int octet);
void grain_borner(uint8_t bloc[GRAIN_OCTETS]);  // chaque octet dans ses bornes, la réserve à 0

// Le nuage de départ : à la racine du son il le redonne, tel quel (100 ms,
// 25 par seconde, à la vitesse du son, sans hasard).
void grain_defaut(uint8_t bloc[GRAIN_OCTETS]);
// Les nuages tout faits. Un bloc qui est déjà un nuage garde sa place, sa
// fenêtre et son second sample ; le reste est écrit. Rend faux (et ne touche à
// rien) pour un numéro inconnu.
enum { NUAGE_GEL, NUAGE_PLUIE, NUAGE_ESSAIM, NUAGE_NAPPE, NUAGE_BEGAIEMENT, NB_NUAGES };
extern const char *const NOMS_NUAGES[NB_NUAGES];
bool grain_prereglage(int n, uint8_t bloc[GRAIN_OCTETS]);

// Les lois des octets, pour les afficher.
int grain_taille_dms(int v);    // dixièmes de ms : 50 à 5000
int grain_densite_c(int v);     // centièmes de naissance par seconde : 100 à 10000 (G_EPAIS à 0)
int grain_hauteur_c(int v);     // centièmes de demi-ton : 0, puis 3 à 1200
int grain_ecart_ms(int v, int fenetre_ms);  // le hasard de la place, dans une fenêtre de cette durée
#define GRAINS_MAX 200          // dans un nuage
int grain_a_la_fois(int epais); // 16, 48, 100, GRAINS_MAX
int grain_couches(int epais);   // 1, 3, 6, 12 : ce qui multiplie la densité

#if MACHINE_FORTE
// Le moteur

// Ce que lit un nuage : un son d'un seul tenant (une zone de sample), ou un
// anneau.
typedef struct
{
    const int16_t *ech;         // trames × canaux ; en stéréo, gauche et droite alternés. NULL : rien
    uint8_t canaux;             // 1 ou 2
    bool anneau;
    bool vivant;                // un anneau qu'on remplit : son présent avance avec le son
    uint32_t trames;
    uint32_t boucle;            // les dernières trames, relues en boucle (0 : le son finit)
    double vitesse;             // ses trames par trame du son, à sa hauteur : 1, ou 1/2 à la demi-fréquence
    int64_t ecrites;            // un anneau : tout ce qu'on y a écrit depuis qu'il existe
} grain_source_t;

grain_source_t grain_source_zone(const sample_t *s, int zone);

// Un anneau : la mémoire de ce qui vient de passer. Le nuage le lit comme un
// son dont la fin est maintenant : la place 127 est le présent (à 0,5 ms près,
// et ce qu'il faut de plus aux grains plus aigus, qui le rattraperaient), la
// place 0 ce qu'il a de plus vieux. La vitesse 150 garde la tête à sa distance
// du présent ; à 100, elle reste sur place pendant que le présent s'en va. Pour
// le geler puis le dégeler sans que rien ne claque : deux fois plus long que ses
// grains, au moins.
typedef struct
{
    int16_t *ech;               // trames × canaux, à celui qui l'appelle
    uint32_t trames;
    uint8_t canaux;
    int64_t ecrites;
} grain_anneau_t;

void grain_anneau_vider(grain_anneau_t *a, int16_t *memoire, uint32_t trames, int canaux);
void grain_anneau_ecrire(grain_anneau_t *a, const int16_t *ech, int trames);
// « vivant » : on y écrit encore (à chaque bloc, avant de lire). Gelé, on n'y
// écrit plus : ce qu'il tient reste.
grain_source_t grain_source_anneau(const grain_anneau_t *a, bool vivant);

// Le temps du projet, pour G_TEMPO : la place dans la mesure, en pas (double
// croches), au début du bloc, et les trames d'un pas.
typedef struct
{
    double pas, trames;
} grain_temps_t;

// Ce qui entoure un nuage pendant un bloc.
typedef struct
{
    grain_source_t source[2];   // la seconde : ech NULL s'il n'y en a pas
    double pas[2];              // la hauteur : les trames de la source lues par trame du son (1 : telle qu'elle est)
    double allure;              // multiplie la vitesse de la tête (1 : rien)
    double place;               // pousse la place, en part de la fenêtre (0 : rien)
    double taille;              // pousse la taille, en octaves (0 : rien)
    bool place_tenue;           // la place du bloc telle quelle : ni l'avance de la tête ni ce qui la pousse (un doigt)
    int max;                    // les grains permis (0 : ceux de G_EPAIS)
    const grain_temps_t *temps; // NULL : 120 à la noire, depuis que le nuage est parti
} grain_entree_t;

// La tête d'un nuage : où il en est, quand naît le prochain grain, son hasard.
typedef struct
{
    double avance[2];           // le chemin de la tête dans chaque source, en trames
    double attente;             // les trames d'ici la prochaine naissance
    double poussee;             // ce qui pousse la place (tenu quand elle est gelée)
    int64_t coup;               // la dernière division du tempo où il est né un grain
    double pas_libres;          // le temps qui passe, sans celui du projet
    float vue[2];               // la tête dans la fenêtre, de 0 à 1, pour l'écran
    uint32_t hasard;
    uint32_t nes;               // les naissances, comptées
    bool neuf;                  // il part au prochain bloc
} grain_tete_t;

typedef struct
{
    const int16_t *ech;         // un sample : ses trames (un anneau : celles de la source)
    double pos;                 // la place dans la source, dans un son qu'on prolonge au-delà de ses bords
    double rapport;             // sa hauteur contre celle du nuage ; négatif : à rebours
    int64_t de, a, retour;      // d'où il ne sort pas ; retour < a : après a, il reprend là (un anneau : a seul, où il a rejoint le présent)
    int32_t depart;             // la trame du bloc où il naît
    int32_t age, duree;         // en trames du son
    float ensemble;             // combien se recouvraient quand il est né : son niveau en dépend
    float niveau;               // et ce niveau, au bloc précédent (négatif : aucun)
    float part, g, d;           // ce que le hasard lui en laisse, et de chaque côté
    uint32_t numero;
    uint8_t source, canaux, forme;
} grain_t;

// Les sortes de grains, qui ne se calent qu'entre elles : la source, l'intervalle
// (aucun, au-dessus, en dessous), le sens.
#define GRAIN_SORTES (2 * 3 * 2)
typedef struct
{
    grain_tete_t tete;
    int nb;
    uint32_t numero;            // celui du dernier né
    uint32_t dernier[GRAIN_SORTES];     // et du dernier de chaque sorte, sur lequel se cale le suivant (0 : aucun)
    // Ce qu'on entend des grains ensemble, contre ce qu'ils font chacun (mesurer) :
    // l'accord dit combien ils s'ajoutent en phase, 1 tout à fait, 0 pas du tout,
    // en dessous ils se gênent.
    float accord, en_plus, en_phase;
    bool commence;              // ses premiers grains, nés ensemble : à écouter avant de les faire entendre
    uint32_t blocs;
    grain_t grains[GRAINS_MAX];
} grain_nuage_t;

// Une naissance décidée par la tête, à donner au nuage. L'une ne va pas sans
// l'autre que pour un nuage que plusieurs voix se partagent (le synthé) ; sinon
// grain_bloc fait tout.
typedef struct
{
    int trame;                  // dans le bloc
    int age;                    // un grain déjà commencé : le nuage part au milieu de sa vie, sans se lever
    int taille;                 // en trames du son
    float ensemble;             // les grains qui se recouvrent, d'après la densité et la taille
    double tete[2];             // la tête dans la fenêtre de chaque source, de 0 à 1
    double allure[2];           // et son pas, en trames de la source par trame du son
    uint32_t rang;              // son numéro dans le nuage
    float hasard[8];
} grain_naissance_t;
#define GRAIN_NAISSANCES (GRAINS_MAX + 16)

// Les tables du lecteur et des enveloppes ; synthe_init l'appelle. Une fois
// suffit, les suivantes ne font rien.
void grain_init(void);

// Le nuage repart de rien : plus un grain, la tête à sa place, son hasard d'après
// cette graine (la même graine et les mêmes blocs : les mêmes échantillons).
void grain_partir(grain_nuage_t *n, uint32_t graine);
void grain_tete_partir(grain_tete_t *t, uint32_t graine);
// Le hasard seul repart, sous les grains qui sonnent.
void grain_graine(grain_tete_t *t, uint32_t graine);

// BLOC trames du nuage, à la suite : g et d sont écrits (pas ajoutés), sur
// l'échelle de la source (±32 768 pour un son plein ; un hasard de plus peut
// les dépasser). Le bloc doit être borné (grain_borner).
void grain_bloc(grain_nuage_t *n, const uint8_t *bloc, const grain_entree_t *e, float g[BLOC], float d[BLOC]);

// Les étages de grain_bloc. La tête avance d'un bloc et dit ce qui naît
// (« nais » : GRAIN_NAISSANCES places) ; chaque naissance entre dans un nuage ;
// le nuage se lit.
int grain_tete_bloc(grain_tete_t *t, const uint8_t *bloc, const grain_entree_t *e, grain_naissance_t *nais);
void grain_naitre(grain_nuage_t *n, const uint8_t *bloc, const grain_entree_t *e, const grain_naissance_t *q);
void grain_lire(grain_nuage_t *n, const grain_entree_t *e, float g[BLOC], float d[BLOC]);
// Un nuage de plus rejoint celui de cette tête, après son grain_tete_bloc : une
// naissance à mi-vie, à son plein niveau, là où en était la tête.
void grain_rejoindre(grain_tete_t *t, const uint8_t *bloc, const grain_entree_t *e, grain_naissance_t *q);
// Plus un grain de cette source (0 ou 1) : ses échantillons peuvent disparaître.
void grain_oublier(grain_nuage_t *n, int source);
// La tête avance d'un bloc sans qu'on l'entende ; elle repartira avec un nuage plein.
void grain_tete_muette(grain_tete_t *t, const uint8_t *bloc, const grain_entree_t *e);

// L'effet : BLOC trames entrent dans l'anneau (sauf gelé), le nuage en sort.
// Le reste (le mélange, le retour) est à celui qui l'appelle.
void grain_effet(grain_nuage_t *n, grain_anneau_t *a, const uint8_t *bloc, const int16_t *entre, float g[BLOC],
                 float d[BLOC]);
#endif

#endif
