// TakoTakt Lab : les motifs de PLAY (fiche T03). Sans libnds ni écran : compilé
// aussi sur le Mac.
//
//  - BEAT, pour un kit : seize pas par coup, quatre motifs tout faits, et YOURS,
//    ce qu'on tape sur les pads, calé au pas ;
//  - LOOP, pour une boucle en tranches : l'ordre où elles passent, le saut, le
//    bégaiement d'une tranche tenue.
//
// Ces modules ne lisent ni le son en cours ni la table : l'appelant donne les
// réglages (R_PLAY_…), les coups, les tranches et le tempo. Ils n'appellent pas
// le synthé non plus : chaque bloc rend les notes à jouer, dans l'ordre, chacune
// à sa trame du bloc.
//
//     static a_jouer_t notes[A_JOUER_MAX];
//     int n = beat_bloc(&reglages, &yours, notes);    // avant chaque bloc du son
//     a_jouer_faire(notes, n);
//
// Un seul de chaque joue à la fois. Quand le Lab se tait (rendu, micro ouvert),
// l'appelant arrête ce qui jouait, comme phrase_bloc.

#ifndef MODELE_MOTIF_H
#define MODELE_MOTIF_H

#include "labo.h"

// ---------------------------------------------------------------------------
// Les notes à jouer

enum { JOUER_OFF, JOUER_ON, JOUER_CLIC, JOUER_CLIC_FORT };
typedef struct
{
    uint8_t trame;          // dans le bloc, 0 à BLOC − 1
    uint8_t quoi;           // JOUER_…
    uint8_t note, velocite; // un clic n'en a pas
} a_jouer_t;
#define A_JOUER_MAX 80      // un tableau de cette taille suffit toujours

// Les donner au moteur (labo_note_on, labo_note_off), au début du bloc : la trame
// n'y sert pas. Les clics ne font rien : à l'appelant.
void a_jouer_faire(const a_jouer_t *notes, int n);

// ---------------------------------------------------------------------------
// L'horloge et les notes tenues, dont se sert aussi phrase_plus.c.
//
// Le temps se compte en tics, 2400 par double croche (un centième de SWING y
// tombe juste) ; une trame en vaut TOPS_PAR_TRAME × tempo × 9600 sur
// 60 × HORLOGE_BUS. Tout est en entiers : un tic tombe sur la première trame qui
// ne le précède pas, sans dérive, et un tempo changé continue d'où il en est.

#define TICS_PAS 2400u
#define TICS_NOIRE (4 * TICS_PAS)
#define TICS_MESURE (16 * TICS_PAS)

#define JOUEUR_TENUES 32
typedef struct
{
    bool joue;
    bool lie;               // au même tic, la note neuve avant la fin de l'autre (le mono lié)
    uint32_t tic, reste;    // le temps au début du bloc, le reste en 1/(60 × HORLOGE_BUS) de tic
    uint32_t de, nb;        // les tics du bloc : de « de » à « de + nb − 1 »
    uint32_t vitesse;       // d'une trame, dans la même unité que « reste »
    uint8_t nb_tenues;
    struct
    {
        uint32_t debut, fin;
        uint8_t note;
        bool sans_fin;      // jusqu'à ce qu'elle reparte, ou qu'on la lâche
    } tenues[JOUEUR_TENUES];
} joueur_t;

void joueur_lancer(joueur_t *j, bool lie);
// Un bloc : l'ouvrir, y poser ce qui y commence (des tics de j->de à
// j->de + j->nb − 1), le fermer, qui rend les notes à jouer et avance le temps.
void joueur_ouvrir(joueur_t *j, int tempo);
#define JOUEUR_SANS_FIN 0
void joueur_note(joueur_t *j, uint32_t tic, int note, int velocite, uint32_t duree);
void joueur_lacher(joueur_t *j, uint32_t tic, int note);
void joueur_clic(joueur_t *j, uint32_t tic, bool fort);
int joueur_fermer(joueur_t *j, a_jouer_t notes[A_JOUER_MAX]);
// Arrêter : rend les fins de tout ce qui est tenu.
int joueur_arreter(joueur_t *j, a_jouer_t notes[A_JOUER_MAX]);
// Des trames en tics, à ce tempo (le retard de ce qu'on entend).
uint32_t joueur_tics(uint32_t trames, int tempo);

// ---------------------------------------------------------------------------
// BEAT (Kit-Beat, Kit-Pads)

enum { BEAT_FOUR, BEAT_BREAK, BEAT_TEK, BEAT_HALF, BEAT_YOURS, NB_BEATS };
#define BEAT_COUPS 16
#define BEAT_PAS_MAX 32
// STEPS, par rang : 8, 16 ou 32 pas. À 32, les motifs tout faits varient à la
// seconde mesure.
static inline int beat_pas(int choix) { return 8 << borner(choix, 0, 2); }

// La force d'un pas : rien, doux, moyen, fort (40, 70 et 100 % de VELOCITY).
enum { FORCE_RIEN, FORCE_DOUX, FORCE_MOYEN, FORCE_FORT };

// YOURS, à garder avec le son : 128 octets, tout à zéro un motif vide. Deux bits
// par pas ; n'importe quels octets sont valables.
typedef struct { uint8_t forces[BEAT_COUPS][BEAT_PAS_MAX / 4]; } beat_yours_t;
_Static_assert(sizeof(beat_yours_t) == 128, "YOURS de BEAT dans la recette");

typedef struct
{
    int motif;              // BEAT_…
    int pas;                // 8, 16 ou 32 (beat_pas)
    int swing;              // 0 à 100 : à 100, le pas impair tombe aux trois quarts de sa paire (75 % de TakoTakt DS)
    int tempo;              // 40 à 240
    int velocite;           // 1 à 127
    int coups;              // ceux du kit ; les rangs au-delà se taisent
    int note;               // celle du premier coup, les autres à la suite
} beat_t;

void beat_lancer(void);
int beat_arreter(a_jouer_t notes[A_JOUER_MAX]);
bool beat_joue(void);
// Un coup va jusqu'à son bout, ou jusqu'à ce qu'il soit refrappé : sa note reste
// tenue d'ici là.
int beat_bloc(const beat_t *b, const beat_yours_t *y, a_jouer_t notes[A_JOUER_MAX]);
int beat_place(void);       // le dernier pas joué, de 0 ; −1 : rien ne joue

// Ce que joue un motif (la grille du haut, les seize pas du bas). « y » ne sert
// qu'à YOURS.
int beat_force(int motif, const beat_yours_t *y, int coup, int pas);
void beat_poser(beat_yours_t *y, int coup, int pas, int force);
bool beat_basculer(beat_yours_t *y, int coup, int pas);     // un pas touché : fort, ou rien ; rend s'il joue
void beat_effacer(beat_yours_t *y);
bool beat_vide(const beat_yours_t *y);
// Un motif tout fait recopié dans YOURS : toucher un pas de TEK, c'est
// beat_copier, passer à YOURS, puis beat_basculer.
void beat_copier(beat_yours_t *y, int motif);
// RECORD de PADS : un pad frappé, posé au pas le plus proche de ce qu'on
// entendait. Le doigt fait déjà sonner ce coup : le motif ne le redit pas s'il
// tombait juste après. Rien ne joue : le motif part de ce coup, au premier pas.
// « b » dit YOURS. « retard » : les trames calculées et pas encore entendues (sur
// la DS, le tampon du flux : 1024). Rend le pas ; −1 : pas de coup de ce rang.
int beat_taper(const beat_t *b, beat_yours_t *y, int coup, int velocite, int retard);

// ---------------------------------------------------------------------------
// L'ordre d'une boucle (Loop-Play, Loop-Slices)
//
// La boucle a autant de cases que de tranches, chacune à sa place dans la
// mesure ; un ordre dit la tranche que joue chaque case :
//  - STRAIGHT  1 2 3 4 5 6 7 8
//  - HALF      1 1 2 2 3 3 4 4, puis 5 5 6 6 7 7 8 8 au tour suivant
//  - DOUBLE    1 3 5 7 1 3 5 7
//  - BACK      8 7 6 5 4 3 2 1
//  - YOURS     ce qu'on a tapé dans SLICES
// Un pad touché prend la case suivante, au temps ; la boucle, dessous, garde sa
// place : la case d'après joue la sienne. Tenu, il garde la boucle et bégaie :
// deux fois par case, puis quatre dès la seconde.

enum { ORDRE_DROIT, ORDRE_DEMI, ORDRE_DOUBLE, ORDRE_ENVERS, ORDRE_YOURS, NB_ORDRES };
#define BOUCLE_TRANCHES 16

// YOURS, à garder avec le son : 16 octets. La tranche de chaque case, de 1 ; 0, ou
// une tranche qui n'existe plus : celle de la case. Tout à zéro : STRAIGHT.
typedef struct { uint8_t tranches[BOUCLE_TRANCHES]; } ordre_yours_t;
_Static_assert(sizeof(ordre_yours_t) == 16, "YOURS de LOOP dans la recette");

typedef struct
{
    int ordre;              // ORDRE_…
    int gate;               // 10 à 100 % de la case
    int swing;              // 0 à 100 : à 100, une case paire (la 2e, la 4e…) part de la moitié de sa durée plus tard
    int tempo, velocite;
    int note;               // celle de la première tranche, les autres à la suite
    bool prise;             // RECORD : ce qu'on touche s'écrit dans YOURS
} boucle_t;

// La coupe : les bords des n tranches (n + 1, en trames de la prise, comme
// prise_tranches) et les mesures que dure la boucle. À appeler avant de lancer,
// puis dès qu'elle change (la même ne fait rien) ; en lecture, la place est gardée.
void boucle_couper(const uint32_t *bords, int n, int mesures);
int boucle_cases(void);

void boucle_lancer(void);
int boucle_arreter(a_jouer_t notes[A_JOUER_MAX]);
bool boucle_joue(void);
int boucle_bloc(const boucle_t *b, ordre_yours_t *y, a_jouer_t notes[A_JOUER_MAX]);
// La case en cours, et la tranche qu'elle joue (NULL : sans) ; −1 : rien ne joue.
int boucle_place(int *tranche);
int boucle_tete(void);      // où en est la boucle, en millièmes ; −1

// Un pad de SLICES posé (de 0), levé. Faux : la boucle ne joue pas, la tranche se
// joue alors comme une touche.
bool boucle_toucher(int tranche);
void boucle_lever(void);

// La tranche d'une case, pour le dessin ; « tour » : celui de boucle_passe, 0 à l'arrêt.
int boucle_tranche(int ordre, const ordre_yours_t *y, int la_case, int n, int tour);
int boucle_passe(void);
// Un ordre recopié dans YOURS : au départ de RECORD, ce qu'on ne touche pas reste.
void boucle_copier(ordre_yours_t *y, int ordre, int n);
bool boucle_notee(void);    // YOURS a changé depuis la dernière fois qu'on l'a demandé

#endif
