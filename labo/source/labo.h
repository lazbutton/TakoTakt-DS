// TakoTakt Lab : les types communs.
//
// Le Lab est une ROM à part : un éditeur de sons. Il compile le cœur de
// TakoTakt DS tel quel (../../source/coeur, avec -DLABO -DSAMPLES
// -DNB_VOIX_MAX=32) et joue toujours la piste 0 du synthé, en un seul
// instrument. Le mode d'emploi du socle, qui fait foi : labo/LISEZMOI.md.
//
// Ce fichier ne dépend que du cœur : le modèle (modele/) et le moteur
// (moteur/) se compilent aussi sur le Mac pour les essais (labo/essais/).

#ifndef LABO_H
#define LABO_H

#include <stdbool.h>
#include <stdint.h>

#include "coeur/commun.h"
#include "coeur/projet.h"
#include "coeur/synthe.h"

// La piste du synthé que joue le Lab.
#define PISTE_LABO 0

// Les réglages. Chacun a un numéro dans la table (REGLAGES, modele/reglages.c) :
// ceux du synthé gardent leur P_… (0 à NB_PARAMS − 1 ; 40 jusqu'à la version 9
// des projets, 68 depuis : la recette, qui compte à partir d'eux, n'en sait rien),
// ceux du Lab suivent,
// dans l'ordre de la planche « Où va quoi ». On n'en change jamais l'ordre (la
// recette d'un fichier .son les garde dans cet ordre) : un réglage ajouté va à
// la fin de ceux de la recette (avant R_MICRO_LENGTH, avec une version de
// recette de plus), ou, s'il est à la machine, tout à la fin.
//
// Le sampler (PLAN-SAMPLER.md, fiche E02) a réservé d'un coup tout ce que ses
// fiches règlent, pour qu'aucune n'ait à toucher à cette liste ni à la table :
//  - GRAIN, le sixième module de PUSH (E15) : R_GRAIN_… ;
//  - le nuage de la prise (E16) : R_CLOUD_…, un réglage par octet utile du bloc
//    d'un nuage, dans l'ordre du bloc (source/coeur/grain.h : l'octet k est
//    R_CLOUD_MODE + k, à la même valeur) ; son_nuage (modele/son.h) fait le bloc ;
//  - les tranches et les prises d'un son (E23) : R_SLICE_…, R_TAKES_LAYOUT ;
//  - les outils de la prise (E17, E24) : R_TOOL_…, à la machine comme le micro.
//
// Les types de sampling (PLAN-TYPES.md, fiche T00) : R_TYPE, puis un bloc de
// BLOC_TYPE (seize) numéros par type, dans l'ordre des types, puis un bloc de
// BLOC_JEU (vingt-quatre) pour ce que PLAY y gagne. Un bloc commence par les
// cases des planches ; le reste est sa réserve, que la table tient à zéro
// (RESERVE). Une fiche à qui il manque un réglage prend le premier numéro libre
// de la réserve de son type (R_<TYPE> + le nombre de ses cases), lui donne son
// nom ici et sa ligne dans la table, et le dit : ni les numéros d'après ni la
// version de la recette ne bougent.
#define BLOC_TYPE 16
#define BLOC_JEU 24
enum
{
    // REC : la prise au micro comme source, à la place des oscillateurs
    R_REC_START = NB_PARAMS, R_REC_END, R_REC_ROOT, R_REC_FINE, R_REC_REVERSE, R_REC_LOOP, R_REC_LOOP_AT,
    R_REC_XFADE,
    // PUSH : cinq modules, chacun son interrupteur puis ses réglages
    R_STACK_ON, R_STACK_VOICES, R_STACK_DETUNE, R_STACK_WIDTH, R_STACK_DRIFT, R_STACK_LOW_OCT, R_STACK_HIGH_OCT,
    R_STACK_PHASE,
    R_MOTION_ON, R_MOTION_1_TO, R_MOTION_1_SHAPE, R_MOTION_1_TURNS, R_MOTION_1_DEPTH, R_MOTION_2_TO,
    R_MOTION_2_SHAPE, R_MOTION_2_TURNS, R_MOTION_2_DEPTH,
    R_CHORUS_ON, R_CHORUS_TYPE, R_CHORUS_RATE, R_CHORUS_DEPTH, R_CHORUS_WIDTH, R_CHORUS_MIX,
    R_SPACE_ON, R_SPACE_TYPE, R_SPACE_SIZE, R_SPACE_DECAY, R_SPACE_DAMP, R_SPACE_PRE, R_SPACE_MIX,
    R_TONE_ON, R_TONE_LOW, R_TONE_MID, R_TONE_MID_AT, R_TONE_HIGH, R_TONE_DRIVE, R_TONE_LEVEL,
    // PLAY : ce qui joue pendant qu'on règle
    R_PLAY_PHRASE, R_PLAY_KEY, R_PLAY_OCTAVE, R_PLAY_TEMPO, R_PLAY_VELOCITY, R_PLAY_LENGTH, R_PLAY_HOLD,
    // EXPORT : la forme du sample rendu
    R_EXPORT_LOW, R_EXPORT_HIGH, R_EXPORT_ZONES, R_EXPORT_HEAD, R_EXPORT_LOOP, R_EXPORT_STEREO, R_EXPORT_RATE,
    // La recette 2 commence ici.
    // PUSH · GRAIN, le sixième module : son interrupteur puis ses huit réglages
    R_GRAIN_ON, R_GRAIN_SIZE, R_GRAIN_DENSITY, R_GRAIN_SPRAY, R_GRAIN_INTERVAL, R_GRAIN_WIDTH, R_GRAIN_FREEZE,
    R_GRAIN_FEEDBACK, R_GRAIN_MIX,
    // REC · le nuage de la prise : les octets 0 à 24 du bloc d'un nuage, dans leur ordre
    R_CLOUD_MODE, R_CLOUD_SIZE, R_CLOUD_DENSITY, R_CLOUD_POSITION, R_CLOUD_SPEED, R_CLOUD_FREEZE,
    R_CLOUD_SPRAY_POS, R_CLOUD_SPRAY_PITCH, R_CLOUD_SPRAY_PAN, R_CLOUD_SPRAY_LEVEL,
    R_CLOUD_SHAPE, R_CLOUD_WINDOW_FROM, R_CLOUD_WINDOW_TO, R_CLOUD_INTERVAL, R_CLOUD_INT_PART, R_CLOUD_REVERSE,
    R_CLOUD_SYNC, R_CLOUD_LFO_POS, R_CLOUD_LFO_SIZE, R_CLOUD_ENV_POS, R_CLOUD_VEL_POS,
    R_CLOUD_CLOUDS, R_CLOUD_THICK, R_CLOUD_BLEND, R_CLOUD_FOLLOW,
    // REC · les tranches (aux attaques ou en parts égales, leur nombre) et les prises d'un son
    R_SLICE_MODE, R_SLICE_COUNT, R_TAKES_LAYOUT,
    // La recette 4 commence ici : les types.
    // Le type de sampling (TYPE_… ; ce qu'il vaut se lit par son_lire : tant qu'on
    // ne l'a pas choisi, il se déduit du son, modele/type.h)
    R_TYPE,
    // NOTE : la prise choisie (avec START, END, ROOT, LOOP, LOOP AT, XFADE de REC)
    R_NOTE,
    R_NOTE_TAKE = R_NOTE,
    // KIT : les cases du coup choisi (le son garde celles de chaque coup : detail_types_t)
    R_KIT = R_NOTE + BLOC_TYPE,
    R_KIT_HIT = R_KIT, R_KIT_START, R_KIT_END, R_KIT_TUNE, R_KIT_LEVEL, R_KIT_CHOKE, R_KIT_CUTS,
    // LOOP (avec START, END, REVERSE de REC)
    R_LOOP = R_KIT + BLOC_TYPE,
    R_LOOP_TEMPO = R_LOOP, R_LOOP_BARS, R_LOOP_CUTS, R_LOOP_FOLLOW,
    // WAVE (avec ROOT de REC ; KEPT : ce que SCAN emprunte au patch, modele/cuire_wave.h)
    R_WAVE = R_LOOP + BLOC_TYPE,
    R_WAVE_POSITION = R_WAVE, R_WAVE_SCAN, R_WAVE_DEPTH, R_WAVE_RATE, R_WAVE_CYCLES, R_WAVE_SMOOTH,
    R_WAVE_KEPT,
    // PLUCK
    R_PLUCK = R_WAVE + BLOC_TYPE,
    R_PLUCK_HIT = R_PLUCK, R_PLUCK_DECAY, R_PLUCK_DAMP, R_PLUCK_PICK, R_PLUCK_STIFF, R_PLUCK_BODY, R_PLUCK_FEED,
    // TALK (avec START, END, REVERSE, ROOT de REC ; HAND et les sept suivants : les coupes
    // posées à la main, deux par numéro, modele/parole.h)
    R_TALK = R_PLUCK + BLOC_TYPE,
    R_TALK_FLATTEN = R_TALK, R_TALK_FORMANT, R_TALK_ADVANCE, R_TALK_SPEED, R_TALK_GLIDE, R_TALK_BREATH, R_TALK_CUTS,
    R_TALK_HAND,
    // CLOUD (avec POSITION, SIZE, DENSITY, SPRAY du nuage de la prise)
    R_CLOUD = R_TALK + BLOC_TYPE,
    R_CLOUD_PRESET = R_CLOUD, R_CLOUD_WINDOW, R_CLOUD_DRIFT,
    // PAD
    R_PAD = R_CLOUD + BLOC_TYPE,
    R_PAD_FROM = R_PAD, R_PAD_SPAN, R_PAD_SMEAR, R_PAD_LENGTH, R_PAD_TONE, R_PAD_TUNE,
    // TAPE (avec START, END, LOOP de REC)
    R_TAPE = R_PAD + BLOC_TYPE,
    R_TAPE_SPEED = R_TAPE, R_TAPE_SPIN, R_TAPE_WOW, R_TAPE_AGE,
    // PLAY, ce que les types y ajoutent (à qui écoute, comme R_PLAY_PHRASE … R_PLAY_HOLD)
    R_JEU = R_TAPE + BLOC_TYPE,
    R_PLAY_BEAT = R_JEU, R_PLAY_SWING, R_PLAY_STEPS, R_PLAY_ORDER, R_PLAY_GATE, R_PLAY_PITCH, R_PLAY_GRID, R_PLAY_BARS,
    R_PLAY_CLICK, R_PLAY_PROJECT, R_PLAY_TRACK, R_PLAY_CHORD, R_PLAY_FADE,
    // RECORD : le micro (des réglages de la machine : pas dans la recette d'un son)
    R_MICRO_LENGTH = R_JEU + BLOC_JEU, R_MICRO_START, R_MICRO_GAIN,
    // TOOLS, CLOUD : ce qu'un outil fera de la prise (à la machine aussi)
    R_TOOL_STRETCH, R_TOOL_PITCH, R_TOOL_BARS, R_TOOL_CLEAN, R_TOOL_SMEAR,
    // Le micro, réglé pour le type qu'on va enregistrer (T10 ; à la machine aussi)
    R_MICRO_TYPE, R_MICRO_BARS, R_MICRO_COUNT, R_MICRO_GUIDE,
    NB_REGLAGES
};
#define R_AUCUN (-1)            // une case vide dans la liste d'une page
#define NB_REGLAGES_LAB (NB_REGLAGES - NB_PARAMS)
// Ceux que garde la recette : tout sauf le micro et les outils. La recette 1
// (le Lab d'avant le sampler) s'arrêtait à R_EXPORT_RATE ; les recettes 2 et 3
// (le sampler), à R_TAKES_LAYOUT ; la 4 (les types) va jusqu'au micro.
#define NB_REGLAGES_RECETTE (R_MICRO_LENGTH - NB_PARAMS)
#define NB_REGLAGES_RECETTE_1 (R_GRAIN_ON - NB_PARAMS)
#define NB_REGLAGES_RECETTE_2 (R_TYPE - NB_PARAMS)
// Le bloc d'un nuage (commun.h, fiche E00) : GRAIN_OCTETS octets, dont les
// NB_REGLAGES_CLOUD premiers ont un réglage ; le reste est sa réserve, à zéro.
#ifndef GRAIN_OCTETS
#define GRAIN_OCTETS 32
#endif
#define NB_REGLAGES_CLOUD (R_CLOUD_FOLLOW - R_CLOUD_MODE + 1)

// La chaîne : six modules du synthé, six de PUSH. L et R la parcourent dans
// cet ordre ; l'écran du haut la montre en six carrés et six. GRAIN, le
// sixième de PUSH, est au bout : les cinq d'avant gardent leur rang (0 à 4),
// même si le moteur le calcule avant CHORUS et SPACE.
enum
{
    MODULE_OSC, MODULE_MIX, MODULE_FILTER, MODULE_ENV, MODULE_LFO, MODULE_AMP,
    MODULE_STACK, MODULE_MOTION, MODULE_CHORUS, MODULE_SPACE, MODULE_TONE, MODULE_GRAIN,
    NB_MODULES
};
#define MODULE_AUCUN (-1)
#define NB_MODULES_SYNTH 6
#define NB_MODULES_PUSH 6
// L'interrupteur d'un module de PUSH (0 à 5).
static inline int reglage_inter(int push)
{
    static const int16_t R[NB_MODULES_PUSH] = { R_STACK_ON, R_MOTION_ON, R_CHORUS_ON, R_SPACE_ON, R_TONE_ON, R_GRAIN_ON };
    return R[push];
}

// D'où part le son : deux oscillateurs, ou une prise au micro.
enum { SOURCE_OSC, SOURCE_PRISE, NB_SOURCES };
// Ce qu'il devient sur la carte. Cela se calcule (son_forme), cela ne se
// choisit pas : un patch tant que la source est faite d'oscillateurs et
// qu'aucun module de PUSH n'est allumé ; sinon un sample.
enum { FORME_PATCH, FORME_SAMPLE };

// Les choix de quelques réglages, pour qui les lit.
enum { REC_LOOP_OFF, REC_LOOP_ON, REC_LOOP_PING };
enum { MOTION_CUTOFF, MOTION_PAN, MOTION_PITCH, MOTION_WIDTH, MOTION_LEVEL, NB_MOTION_TO };
enum { PHRASE_CHORD, PHRASE_CHORDS, PHRASE_ARP, PHRASE_BASS, PHRASE_LEAD, NB_PHRASES };
// Celles que les types ajoutent (fiche T22) : offertes quand elle le dit (reglage_phrases_poser).
enum { PHRASE_YOURS = NB_PHRASES, PHRASE_TRACK, PHRASE_DRONE, NB_PHRASES_TYPES };
enum { MICRO_HOLD, MICRO_SOUND };
enum { CLOUD_STRAIGHT, CLOUD_GRAINS, CLOUD_TABLE };     // R_CLOUD_MODE : G_LECTURE du bloc
enum { SLICE_OFF, SLICE_HITS, SLICE_EQUAL };            // R_SLICE_MODE
enum { TAKES_PITCH, TAKES_KIT };                        // R_TAKES_LAYOUT
// R_TYPE : ce qu'on fait de la prise. Trois rangs de trois : jouée telle quelle,
// devenue un instrument de synthèse, devenue une matière ou un geste.
enum { TYPE_NOTE, TYPE_KIT, TYPE_LOOP, TYPE_WAVE, TYPE_PLUCK, TYPE_TALK, TYPE_CLOUD, TYPE_PAD, TYPE_TAPE, NB_TYPES };
// Le premier réglage du bloc d'un type.
static inline int reglage_bloc(int type) { return R_NOTE + type * BLOC_TYPE; }

// Les fréquences d'un sample et de la prise : le bus divisé par 2048 ou 1024.
#define FREQ_16K 16364
#define FREQ_32K 32728
// Un patch sur la carte : ses 68 réglages et de quoi les reconnaître.
#define POIDS_PATCH 92

// Le son en cours. On ne l'écrit que par le chemin du modèle (modele/son.h :
// son_regler entre son_geste_debut et son_geste_fin, son_charger…) : c'est lui
// que l'historique écoute, et lui qui prévient le moteur.
typedef struct
{
    char nom[NOM_MAX];              // comme un projet : NOM_MAX octets, UTF-8
    uint8_t source;                 // SOURCE_…
    uint8_t reserve[3];
    patch_t patch;                  // les 68 réglages du synthé
    int16_t lab[NB_REGLAGES_LAB];   // ceux du Lab, dans l'ordre des R_…
    uint32_t prise_trames;          // la prise gardée, en trames à prise_freq() (0 : aucune)
} son_t;

#endif
