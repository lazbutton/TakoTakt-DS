// Les dessins de la pieuvre, en C. La marche à suivre pour en porter un : LISEZMOI.md, à côté ; le modèle : iris.c.
#ifndef DESSINS_H
#define DESSINS_H
#include "../trait/lettres.h"

// Le temps du morceau, et tout âge : en 1/256 de pas (seize pas par mesure).
#define PAS(p) ECHELLE(p, 256)

// Ce qui joue vraiment, relevé une fois par image dans le séquenceur (dans la maquette : `musique.js`, un morceau de démonstration).
// À l'arrêt, rien n'a d'âge : `JAMAIS`, et `position` reste où elle est.
#define JAMAIS PAS(99)
typedef struct { int32_t age; uint8_t note, force, longueur; bool tenue; } note_jouee_t;    // force : 0 à 127 ; longueur : en pas
typedef struct { int32_t age, dans; uint8_t force, prochaine; } coup_t;                      // le dernier coup d'un fût, et le suivant
typedef struct
{
    uint32_t position;          // où en est le morceau
    uint32_t horloge;           // un temps qui avance toujours, même à l'arrêt (une recherche, un moment qui passe)
    note_jouee_t note[4];       // la dernière note des quatre pistes d'instruments
    coup_t coup[3];             // le dernier coup des trois fûts
    uint8_t niveau[5];          // le niveau de chaque piste, de 0 à 255
} musique_t;

// Ce qu'un dessin montre.
typedef struct
{
    int16_t v[4];               // ses quatre valeurs, dans les unités de sa FICHE : ce qui donne sa forme au dessin
    const char *dits[4];        // les mêmes, telles que l'écran du bas les écrit (« 3.2K ») ; 0 : le nombre de `v`
    int8_t actif;               // celle qu'on règle (0 à 3) ; -1 : aucune, tout est au repos
    int8_t piste;               // la piste qui le fait vivre (0 à 3 ; 4 : la batterie) ; -1 : aucune
    uint8_t cachette;           // la pieuvre s'y montre, de 0 à 255 ; un dessin que le jeu ne cache jamais l'ignore
    const char *nom;            // le texte qu'il écrit, s'il en a un ; 0 : aucun
    const void *plus;           // ce qui n'est qu'à lui : sa structure est dans son .h
} etat_t;

// La signature, la même pour tous. Il dessine dans `V` (128 × 64 points, déjà vidée), sans rien garder d'une image à l'autre que ce
// qui ne change pas. Même état, même musique : même image.
typedef void dessin_t(const vue_t *V, const etat_t *E, const musique_t *M);

dessin_t dessin_accueil;        // l'allumage ; ne lit rien
dessin_t dessin_iris;           // Son : Filtre. v : CUTOFF, RESO, DRIVE, NOISE, de 0 à 100
dessin_t dessin_bouteille;      // l'envoi au Mac. v[0] : ce qui est fait, de 0 à 100 ; v[1] : c'est lui qui envoie ; nom : le morceau. Vit d'horloge
dessin_t dessin_yoyo;           // UNDO, REDO, un moment. v[0] : -1 ou 1 ; nom : quoi. Vit d'horloge, depuis son début

// Posés vides, chacun pour sa fiche ; `v` : ce que la page de la maquette lui donne (pages.js), à garder ou à préciser ici. Ce qui n'y
// tient pas (un motif, des noms) va dans `plus`, une structure déclarée dans un .h à son nom.
// P05
dessin_t dessin_tulipes;        // Pas : Accords. v : le pas (1 à 16), VEL, LENGTH, CHANCE
dessin_t dessin_oiseaux;        // Pas : Basse, Mélodie. v : le pas, la note (MIDI), LENGTH, VEL
dessin_t dessin_grenouille;     // Pas : Arpège. v : ORDER (0 à 3), RANGE, -, -
dessin_t dessin_vague;          // Pas : Batterie. v : le pas, le fût, VEL, ROLLS
dessin_t dessin_escargot;       // Pas : la piste entière. v : LENGTH (1 à 64), -, SWING, OCTAVE
// P10
dessin_t dessin_flute;          // Accords : l'accord et la progression. v : son rang (1…), ROOT, TYPE, INVERT
dessin_t dessin_poteau;         // Accords : ce qui vient souvent ensuite. Tout est dans `plus`
// P11
dessin_t dessin_metronome;      // Lecture : TEMPO, SWING. v : TEMPO, SWING, la tonique, le mode
dessin_t dessin_coucou;         // Lecture : CLOCK, SEND. v : CLOCK (0, 1), SEND, -, -
dessin_t dessin_ricochets;      // Lecture : l'écho. v : le temps (ms), RETURN, -, LEVEL
dessin_t dessin_noeud;          // Lecture : la charge du processeur. v : la charge, de 0 à 100
dessin_t dessin_chef;           // Pistes : qui joue. Tout est dans `plus`
// P12
dessin_t dessin_ficelle;        // MIDI : la session du Mac. v : 0 personne, 1 le Wi-Fi, 2 la session
dessin_t dessin_coquillages;    // MIDI, Réseaux ; la clé d'un réseau. Tout est dans `plus`
dessin_t dessin_canetons;       // Groupe. Tout est dans `plus`
// P13
dessin_t dessin_disques;        // Projet : ceux de la carte. v : le morceau choisi
dessin_t dessin_crayons;        // Écran : l'accent. v : l'accent (0 à 3)
dessin_t dessin_plume;          // le clavier. v : le nombre de signes, le dernier, minuscule, sa place
// P14
dessin_t dessin_roue;           // Live : Jouer, Scènes, Mixage. Tout est dans `plus` (roue.h)
// P15
dessin_t dessin_tenus;          // Live : Tenir. Tout est dans `plus` (tenus.h)
dessin_t dessin_kaleidoscope;   // Live : Tenir, une table ou un nuage. v : 1 pour un nuage, la place (0 à 100) ; nom : la piste ; plus : kaleidoscope.h
// P20
dessin_t dessin_balance;        // Son : OSC, et TONE. v : OSC 1, OSC 2, SEMI, DETUNE ; plus : son.h, comme les quatre qui suivent
dessin_t dessin_patineur;       // Son : GLIDE et MODE. v : MODE, GLIDE (en ms), -, -
dessin_t dessin_spirographe;    // Son : VOICE, SUB. v : OSC 1, UNISON, SPREAD, SUB
dessin_t dessin_colline;        // Son : LO-FI. v : les bits, la fréquence (en centaines de Hz), -, la dose
dessin_t dessin_ampoule;        // Son : CLIP. v : la sorte, DRIVE, -, -
// P21
dessin_t dessin_montagnes;      // Son : ENV. Tout est dans `plus` (env.h)
dessin_t dessin_bateau;         // Son : LFO. Tout est dans `plus` (env.h)
dessin_t dessin_phare;          // Son : STEREO, VOLUME, PAN, ECHO. v : PAN (-64 à 63), STEREO, ECHO, VOLUME (0 à 127)
// P22
dessin_t dessin_ciel;           // Son : la vue des sons. v : la figure, le rang, combien ; dits[0] : son nom écrit ; nom : le son
dessin_t dessin_cactus;         // Son : la carte vide, ou absente. v[0] : ça joue ; nom : les grands mots ; dits[0] : les petits
dessin_t dessin_piano;          // Son : le piano. dits[0] : la piste ; nom : le son ; plus : un piano_t (piano.h)
// P23
dessin_t dessin_goutte;         // Son : un fût. v : TUNE, TONE, DECAY, LEVEL ; plus : un fut_t (futs.h)
dessin_t dessin_ciseaux;        // Son : un sample, un fût en sample. v : les deux coupes (0 à 100), à l'envers, - ; plus : un ruban_t (futs.h)

// La feuille de brouillon : les points d'un trait, le temps de le tracer. La même pour tous les dessins (un `static` à soi prend sa place
// pour toujours) ; `mini_pieuvre` et les tampons n'y écrivent que pendant leur propre appel : ne rien y garder d'un appel à l'autre.
#define BROUILLON 256
extern pt_t brouillon[BROUILLON];

// Rendre la main au son entre deux traits : un dessin qui peut dépasser 6 ms souffle au milieu (jamais plus de 10 ms sans).
static inline void souffler(void) { if (dessin_pause) dessin_pause(); }

// Une valeur telle qu'on la lit : ce que l'écran du bas en dit, sinon son nombre, écrit dans `t`
static inline const char *dit(const etat_t *E, int i, char t[8]) { return E->dits[i] ? E->dits[i] : nombre(t, E->v[i], false); }

// Le gris d'un libellé et celui d'une valeur, pour la molette i (`grisMot`, `grisNombre` de lettres.js)
static inline int gris_mot(int actif, int i) { return actif < 0 ? GRIS(7) : actif == i ? GRIS(15) : GRIS(3); }
static inline int gris_nombre(int actif, int i) { return actif < 0 || actif == i ? GRIS(15) : GRIS(6); }

#endif
