// TakoTakt DS : le séquenceur, l'horloge et le MIDI.
//
// Le séquenceur avance avec le son : seq_bloc() est appelé avant chaque bloc
// de BLOC trames (ou plus tôt : seq_midi_ouvert), donc les notes tombent à la
// milliseconde près. Le temps se compte en vraies trames du son (commun.h). L'horloge est
// interne (le tempo du projet) ou externe (l'horloge MIDI reçue, 24 impulsions
// par noire, lissée). Les notes et l'horloge à envoyer en MIDI attendent dans
// une file que la partie réseau vide.

#ifndef SEQUENCEUR_H
#define SEQUENCEUR_H

#include "projet.h"

void seq_init(projet_t *projet);
// Un autre morceau a pris la place du projet, à l'arrêt : on repartira de son début, dans la scène où il était (projet_t.scene).
void seq_projet_change(void);
void seq_appliquer(void);           // après un changement de tempo, d'écho, de patch…

// Transport
void seq_lecture(void);
void seq_arret(void);
bool seq_joue(void);

// Avance d'un bloc (appelé par moteur_rendre).
void seq_bloc(void);

// État pour l'affichage
int seq_pas(int piste);             // pas en cours de la piste (ou PISTE_BATTERIE), −1 à l'arrêt
// La progression d'accords qu'on entend : celle de la scène qu'on entend ; à l'arrêt, celle d'où l'on repartira. C'est elle
// que l'écran montre et qu'on écrit. Un membre d'un ensemble : celle de son chef, qui n'est pas dans son projet.
int seq_progression(void);
const accord_t *seq_accords(int *nb);       // ses accords, et combien
uint32_t seq_progression_impulsions(void);  // entendues depuis qu'elle a commencé (A : depuis le début du morceau)
int seq_accord(void);               // l'accord en cours (ou celui du départ), son rang dans seq_progression()
const accord_t *seq_accord_entendu(void);   // et lui-même
int seq_tempo_x10(void);            // tempo effectif ×10 (externe : mesuré)
bool seq_horloge_recue(void);       // une horloge externe arrive
uint32_t seq_impulsion(void);

// Jouer à la main (pavés tactiles, clavier MIDI) : la note sonne sur le
// synthé de la piste (et part en MIDI si la piste y sort).
void seq_note_directe(int piste, int note, int vel);
// Relâche toutes les notes jouées à la main (changement de page, de piste…).
void seq_lacher_directes(void);
// Écouter un accord ou une note pendant une demi-seconde.
void seq_ecouter_accord(const accord_t *a);
void seq_ecouter_note(int piste, int note, int vel);
// Frapper un fût de la batterie (et sa note MIDI, si la batterie y sort).
void seq_frapper(int fut, int vel);

// Couper ou rétablir une piste (0 à 3, ou PISTE_BATTERIE) ou un fût
// (COUPURE_FUT + fût) : tout de suite, ou au premier temps de la mesure
// suivante, avant ses notes (à l'arrêt : tout de suite). Une coupure en
// attente redemandée s'annule ; celles qui attendent se font toutes au même
// temps, ou à l'arrêt de la lecture.
#define COUPURE_FUT (PISTE_BATTERIE + 1)
#define NB_COUPURES (COUPURE_FUT + NB_FUTS)
void seq_couper(int cible, bool a_la_mesure);
uint32_t seq_coupures_en_attente(void);     // bits des cibles en attente

// Le set (Live). Une scène part au premier temps d'une mesure, avant ses
// notes : la première pas encore décidée dont le rang dans la scène qui joue
// est un multiple de « mesures » (1 : la suivante ; 4 ; son cycle). Ce
// qu'elle joue (scene_t.jouent) remplace alors les coupures ; à l'arrêt,
// tout de suite. SCENE_FIN : plus aucune note à ce moment-là (seq_fini le
// dit quand on l'entend ; à l'interface d'arrêter). La scène qui attend,
// redemandée, s'annule ; une autre la remplace. Ce que montre l'écran suit
// le son (l'avance du MIDI).
#define SCENE_AUCUNE (-1)
#define SCENE_FIN NB_SCENES
void seq_scene(int scene, int mesures);
void seq_scene_annuler(void);
int seq_scene_jouee(void);              // celle qu'on entend (à l'arrêt : la dernière lancée)
int seq_scene_en_attente(void);         // SCENE_AUCUNE, une scène ou SCENE_FIN
uint32_t seq_scene_impulsions(void);    // entendues depuis le départ de la scène (0 à l'arrêt)
uint32_t seq_scene_depart(void);        // l'impulsion où elle a commencé (0 à l'arrêt)
uint32_t seq_scene_reste(void);         // avant le départ de celle qui attend (0 : aucune)
bool seq_fini(void);
// Solo : seule cette cible joue (une piste, la batterie, ou un fût et lui
// seul), même coupée ; −1, plus de solo.
void seq_solo(int cible);
int seq_solo_cible(void);
// Le roulement : tant qu'il est tenu, la caisse à chaque double croche, de
// plus en plus fort, même coupée ou hors de la scène.
void seq_roulement(bool tenu);
// Le nuage (ou la table d'ondes) d'une piste au doigt, par-dessus le projet :
// synthe_grain_geste, tout de suite, un miroir compris. À redire tant qu'on le tient ;
// le même ne se fait qu'une fois. Trois −1 : lâché.
void seq_nuage(int piste, int place, int taille, int gel);
// Le bégaiement tenu (synthe_begayer) : en lecture, il part à la double croche qui vient ;
// elle se répète pendant un temps, puis son début en triolets un temps, puis en triples
// croches. Lâché, ce qui joue dessous revient tout de suite.
void seq_begayer(bool tenu);

// La note d'un pas de basse sur un accord (choix BASSE_…).
int seq_note_basse(const accord_t *a, int choix, int octave);
// Les notes que joue le pas i d'une piste sur un accord (octave de la piste
// comprise), sans tenir compte de sa chance. Pour l'arpège, « rang » est le
// nombre de pas joués depuis le début de l'accord (le sens Hasard est montré
// comme Haut). Rend leur nombre ; « notes » en reçoit NOTES_ACCORD_MAX au plus.
int seq_notes_du_pas(int piste, int i, const accord_t *a, int rang, uint8_t *notes);
// Le « rang » de chaque pas de la passe en cours d'une piste, tel que la
// lecture le donnera (ou l'a donné) quand chaque pas joue à coup sûr : les
// pas allumés depuis le début de l'accord en cours, qui peut avoir commencé
// une passe plus tôt (un accord de deux mesures). Un pas d'avant le début de
// l'accord dans la passe compte depuis le début de la passe ; à l'arrêt,
// l'accord commence avec la passe. Ceux d'une page : les NB_PAS pas à partir
// du pas « debut » (0 pour le premier) ; ceux d'après la longueur valent 0.
void seq_rangs_arpege(int piste, int debut, int rangs[NB_PAS]);

// MIDI reçu (messages complets : statut et données).
void seq_midi_recu(const uint8_t *msg, int len);
// Le même, avec la trame du son où il tombe chez le Mac (date : le Mac a daté
// son paquet et la DS l'a converti). L'horloge et le transport datés sont
// joués à cette trame plus une marge ; le reste comme seq_midi_recu.
void seq_midi_recu_a(const uint8_t *msg, int len, bool date, uint32_t trame);
int seq_horloge_marge_ms(void);     // la marge de l'horloge datée, -1 sans
uint32_t seq_horloge_en_retard(void);   // impulsions datées jouées en retard depuis le départ
// La piste que joue le clavier MIDI quand aucun canal ne correspond. La
// batterie : chaque note frappe un fût (fut_de_note), les CC sont ignorés.
void seq_piste_clavier(int piste);
// Le Pupitre est au bout de la session (la) : lui dire le bras montré et les réglages que ses molettes mènent (CONTROLES), dès qu'ils
// changent et une fois par seconde. À appeler à chaque image. Un contrôle qui arrive alors sur le canal 2 à 6 est pour le bras 1 à 4, ou
// la batterie, montrés ou non.
void seq_dire_son(bool la);
// Les notes tenues au clavier MIDI (pour apprendre un accord).
int seq_notes_tenues(uint8_t *notes, int max);

// Journal : les derniers messages reçus et envoyés (l'horloge est seulement
// comptée), du plus récent au plus ancien.
typedef struct
{
    uint8_t envoye;
    uint8_t len;
    uint8_t msg[3];
} midi_vu_t;
int seq_journal(midi_vu_t *dest, int max);
void seq_compteurs(uint32_t *recus, uint32_t *envoyes, uint32_t *horloges_recues, uint32_t *horloges_envoyees);
void texte_midi(const midi_vu_t *v, char *buf);     // « C3 · 100 · can 1 »
int seq_horloge_ecart_us(void);     // écart moyen des impulsions reçues, en µs

// File MIDI à envoyer. Chaque message porte la trame du son où il tombe
// (moteur_trames_sorties) : l'impulsion d'horloge à sa trame exacte, une note
// au début du bloc où elle commence à sonner.
typedef struct
{
    uint32_t trame;
    uint8_t n;
    uint8_t m[3];
} midi_horodate_t;
int seq_midi_horodate(midi_horodate_t *e);          // 1 si un message est rendu
// Les mêmes, sans leur trame : copie des messages complets, rend le nombre d'octets.
int seq_midi_a_envoyer(uint8_t *buf, int max);

// Une session MIDI réseau est ouverte : ce qui part en MIDI arrive quelque
// part. En horloge interne, le séquenceur décide alors en avance (62 ms) ce
// qui sort en MIDI : ses messages partent plus tôt, datés de l'heure où ils
// sonnent, et le Wi-Fi a d'autant plus de temps pour les porter ; le synthé
// les joue à leur trame, comme sans avance. Rend l'avance en trames.
void seq_midi_ouvert(bool ouvert);
uint32_t seq_avance(void);

// Jouer à plusieurs DS (ensemble.h). Le chef mène : son tempo, ses départs,
// ses arrêts et sa position. Il décide alors en avance (comme avec une
// session MIDI, 62 ms) : un membre apprend un départ avant de devoir le
// jouer. Un membre suit les repères du chef : l'impulsion « tick » tombe à
// la trame « trame » de son propre flux du son (l'heure du chef convertie),
// et les suivantes au tempo « tempo ». À chaque bloc, son impulsion suivante
// est ramenée vers la place que lui donne le dernier repère qui la précède
// (un écart de plus de 20 ms : il y saute). Ni l'un ni l'autre ne suit
// l'horloge externe du projet.
//
// Le miroir (ENS_MIROIR) est un membre qui ne décide rien : il rejoue ce que
// le chef fait jouer à son synthé (seq_miroir_jouer), à la même heure.
enum { ENS_SEUL, ENS_CHEF, ENS_MEMBRE, ENS_MIROIR };
typedef struct
{
    bool joue;
    uint8_t departs;        // les départs du chef, comptés : un nouveau fait repartir les membres
    uint16_t tempo;
    uint32_t tick, trame;
    // La dernière impulsion d'avant le tempo actuel, s'il a changé depuis le
    // départ : le tempo vaut depuis elle (un membre qui a perdu la trame du
    // changement l'apprend ainsi à la suivante).
    bool change;
    uint32_t tick_change, trame_change;
    // La progression de la scène décidée, et l'impulsion où cette scène commence : ses accords valent depuis elle.
    uint8_t progression;
    uint32_t scene_debut;
} seq_repere_t;
void seq_ensemble(int role);
int seq_role(void);
// Le chef : sa dernière impulsion décidée et sa trame (« joue » est faux à
// l'arrêt, et tant qu'aucune impulsion n'est décidée depuis le départ).
void seq_repere(seq_repere_t *r);
// Le membre : un repère du chef, sa trame dans le flux de cette DS (les 16
// derniers d'un même départ sont gardés). Le tempo du chef devient celui du
// projet quand il le joue ; un arrêt se fait aussitôt.
void seq_suivre(const seq_repere_t *r);
// Le membre : les accords que joue son chef, ceux de sa progression g. Ils valent depuis l'impulsion « des », où commence la
// scène du chef : si le membre n'y est pas encore (le chef décide en avance), ils l'attendent. Ceux de A, la progression du
// morceau, remplacent celle de son projet ; les autres se jouent sans s'y écrire. Rend vrai s'ils ne sont pas ceux qu'il avait.
bool seq_accords_du_chef(const accord_t accords[NB_ACCORDS], int nb, int g, uint32_t des);
// Le membre : l'écart de son impulsion suivante à sa place, au dernier bloc,
// en trames × 65536 (positif : en retard sur le chef).
int32_t seq_ecart_chef(void);

// Le miroir. Le chef, quand un miroir le suit, garde ce qu'il fait jouer au
// synthé : ses décisions (une note, une frappe, un clic, et pour l'écran le
// pas, la position et la scène qu'on entend), datées de la trame du son où
// elles se font quand il les prend en avance (sinon : tout de suite, une
// note jouée à la main) ; l'oubli de celles qui attendaient et le relâché de
// toutes les notes (l'arrêt). Le miroir les rejoue : une décision datée,
// convertie à la trame de son propre flux, attend son bloc ; les autres (ou
// trop tard) se font tout de suite.
enum
{
    SEQ_M_ON, SEQ_M_OFF, SEQ_M_FRAPPE, SEQ_M_CLIC, SEQ_M_PAS, SEQ_M_POSITION, SEQ_M_SCENE,
    SEQ_M_OUBLIER,          // les décisions qui attendaient s'oublient
    SEQ_M_RELACHER,         // toutes les notes passent en relâche
    SEQ_M_NUAGE,            // le nuage au doigt : a, la piste ; b, la place ; c, la taille (255 : pas tenue) ;
                            // v1 : le gel + 1 (0 : pas tenu)
    SEQ_M_BEGAYER,          // v1 : les trames qui se répètent (0 : arrêter)
    SEQ_M_NB
};
typedef struct
{
    uint8_t type;           // SEQ_M_…
    uint8_t a, b, c;        // ceux de la décision (la frappe : c, le clic : a, son décalage dans le bloc)
                            // Pour les nuages (0 : rien) : la note dit la place de son pas (v1 : la place + 1) ;
                            // le pas de la première piste, le temps (v1 : ses trames, v2 : son rang, c : son décalage)
    bool date;
    uint32_t trame;         // date : la trame exacte (décalage compris)
    uint32_t v1, v2;
} seq_miroir_t;
#define SEQ_MIROIR_FILE 512     // décisions gardées pour le miroir (puissance de 2)
void seq_miroir_capter(bool oui);       // le chef : garder ce qu'il fait jouer (non : tout s'oublie)
int seq_miroir_lire(seq_miroir_t *m);   // 1 si une est rendue
uint32_t seq_miroir_perdues(void);      // gardées de trop (la file pleine) depuis le démarrage
// Rend vrai si elle attend sa trame (faux : faite tout de suite).
bool seq_miroir_jouer(const seq_miroir_t *m);
// Le miroir : l'heure du chef a reculé chez lui de « trames » (un émulateur
// arrêté un moment) ; ce qui attend recule d'autant (au bloc près), et se
// fait aussitôt si son heure est passée. Une note, une frappe ou un clic qui
// passent ainsi bien trop en retard (50 ms) s'oublient : rend leur nombre.
uint32_t seq_miroir_reculer(uint32_t trames);
// L'état du Live que montre l'écran (lecture, scène entendue et attendue,
// coupures en attente, solo, roulement) : le chef l'écrit, le miroir le prend.
#define SEQ_MIROIR_ETAT 16
void seq_miroir_etat(uint8_t b[SEQ_MIROIR_ETAT]);
void seq_miroir_appliquer(const uint8_t b[SEQ_MIROIR_ETAT]);
// Le miroir : tout ce qui attendait s'oublie, toutes les notes se relâchent
// (il rejoint, ou le flot du chef reprend ailleurs).
void seq_miroir_oublier(void);

// Rend des trames stéréo entrelacées (n quelconque) : séquenceur + synthé.
void moteur_rendre(int16_t *sortie, int trames);
uint32_t moteur_trames(void);       // trames calculées depuis le départ de la lecture
uint32_t moteur_trames_sorties(void);   // trames rendues depuis le démarrage (jamais remis à zéro)

// Un second moteur, à part, pour rendre un projet sans l'entendre
// (source/ds/rendu_projet.c) : sur une machine forte seulement, hors du Lab.
// moteur_echanger met l'état du séquenceur et du flux du son à la place de
// celui qui est mis de côté, et l'inverse : entre deux échanges, l'heure des
// trames, la file MIDI, la session et l'ensemble de l'autre ne bougent pas.
// (Le synthé a le sien, S : à qui rend de l'échanger aussi.)
#if MACHINE_FORTE && !LABO
void moteur_echanger(void);
// Le moteur en place repart de rien : la trame 0, à l'arrêt, sur ce projet.
void moteur_neuf(projet_t *projet);
// La trame où tombe l'impulsion n d'une lecture partie à la trame 0, au tempo
// du projet (une mesure : 4 × PPQN impulsions).
uint32_t moteur_trame_impulsion(uint32_t n);
#endif

#endif
