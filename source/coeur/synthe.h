// TakoTakt DS : le moteur de synthèse.
//
// Soustractif, 12 voix partagées par les 4 pistes (14 pour un projet à un
// seul instrument), chaque piste a son patch : deux oscillateurs (scie, carré
// à largeur variable, triangle, sinus, bruit) sans repliement (polyBLEP),
// mélangés, synchronisés, en FM ou en anneau, un sous-oscillateur, bruit,
// saturation, filtre d'état résonant (passe-bas, passe-bande, passe-haut),
// deux enveloppes ADSR (celle du filtre peut aussi mener la hauteur ou
// l'indice de FM), un LFO, glisse, jeu poly, mono ou legato, unisson de 1 à
// 4 voix par note, désaccordées et étalées en stéréo. Puis un écho ping-pong
// commun et une saturation douce en sortie. Tout est en virgule fixe : l'ARM9
// n'a pas de flottants.

#ifndef SYNTHE_H
#define SYNTHE_H

#include "commun.h"

// Les réglages d'un patch, chacun de 0 à 127 (ou un choix), par groupes de 8
// comme les pages de l'écran Son. On n'en change jamais l'ordre : un projet
// enregistré les garde dans cet ordre.
enum
{
    // Oscillateurs
    P_FORME1, P_FORME2, P_DEMITONS, P_DESACCORD, P_MIX, P_LARGEUR, P_GLISSE, P_JEU,
    // Filtre
    P_FILTRE, P_COUPURE, P_RESO, P_ENV_FILTRE, P_SUIVI, P_VELOCITE, P_SATURATION, P_BRUIT,
    // Enveloppes : filtre puis ampli
    P_FA, P_FD, P_FS, P_FR, P_AA, P_AD, P_AS, P_AR,
    // LFO et sortie
    P_LFO_FORME, P_LFO_VITESSE, P_LFO_HAUTEUR, P_LFO_FILTRE, P_LFO_LARGEUR, P_VOLUME, P_PAN, P_ECHO,
    // Plus : mode des oscillateurs, FM, enveloppe de modulation, sous-oscillateur,
    // unisson et son étalement, trémolo
    P_MODE, P_FM, P_ENV_MOD, P_SUB, P_UNISSON, P_ECART, P_STEREO, P_TREMOLO,
    NB_PARAMS
};

// Modes des oscillateurs (P_MODE)
enum { MODE_MIX, MODE_SYNC, MODE_FM, MODE_ANNEAU, NB_MODES_OSC };

#define NB_GROUPES 5
extern const char *const NOMS_GROUPES[NB_GROUPES];

typedef struct
{
    uint8_t p[NB_PARAMS];
} patch_t;

typedef struct
{
    const char *nom;    // 7 caractères au plus
    uint8_t max;        // valeur la plus haute (la plus basse est 0)
    uint8_t genre;      // façon d'afficher la valeur
} param_info_t;

extern const param_info_t PARAMS[NB_PARAMS];

// Préréglages d'usine
typedef struct
{
    const char *nom;
    patch_t patch;
} prereglage_t;

extern const prereglage_t PREREGLAGES[];
extern const int NB_PREREGLAGES;
// Le rang d'un préréglage d'après son nom, 0 s'il n'existe pas.
int prereglage_nomme(const char *nom);

// Les réglages « Plus » d'un patch d'avant (version 2 des projets, 32 réglages).
void patch_completer(patch_t *p);

void synthe_init(void);

// Le patch d'une piste : le modifier par synthe_param() (ou synthe_patch()
// pour tout remplacer), qui recalcule ce que le rendu lit. Son volume, son
// pano, son étalement stéréo et son envoi d'écho réglés par synthe_param()
// glissent vers leur valeur (≈ 15 ms), comme le volume général : un réglage
// en jouant ne craque pas.
void synthe_param(int piste, int id, int valeur);
void synthe_patch(int piste, const patch_t *patch);
const patch_t *synthe_lire_patch(int piste);

#if SAMPLES
#include "sample.h"

// Un sample pour source d'une piste, à la place de ses deux oscillateurs ;
// NULL : les oscillateurs reviennent. Le sub, le bruit, la saturation, le
// filtre, les enveloppes, le LFO, l'unisson et la glisse du patch agissent
// dessus comme avant ; ce qui réglait les oscillateurs (formes, demi-tons,
// désaccord, mix, largeur, mode, FM) n'a plus d'objet. L'enveloppe de
// modulation mène sa hauteur en Mix et en Anneau, et rien en Sync ni en FM,
// où elle allait à l'esclave ou à l'indice.
//
// Le synthé garde sa copie de « sample », pas des échantillons : ils doivent
// rester en place tant qu'il les joue. Au retour de cette fonction, il ne lit
// plus ceux d'avant : on peut les libérer, ou les avoir déjà réécrits. Une
// note qui sonne passe sans clic à la nouvelle source, à la même trame (au
// début si elle jouait les oscillateurs). Rend faux, et remet les
// oscillateurs, pour un sample que le lecteur ne peut pas lire
// (sample_valide). Le patch et le sample se changent chacun sans l'autre ;
// synthe_init() oublie les deux.
bool synthe_sample(int piste, const sample_t *sample);
#endif

// Un seul instrument : toutes les pistes jouent le patch de la piste 0, avec
// NB_VOIX_SOLO voix au lieu de NB_VOIX.
void synthe_solo(bool solo);
bool synthe_est_solo(void);
// Le garde-fou du processeur : les voix permises (au plus celles du mode).
// Celles en trop s'éteignent en un bloc, les plus faibles d'abord.
void synthe_limiter_voix(int n);
int synthe_voix_permises(void);     // ce que permettent le mode et le garde-fou
int synthe_voix_du_mode(void);      // celles du processeur, selon un son par piste ou un seul
// Le processeur (PROC_… de commun.h) : léger, normal, ou au maximum là où
// il y a des voix en plus (VOIX_EN_PLUS) ; normal pour toute autre valeur.
void synthe_processeur(int proc);
int synthe_processeur_lu(void);
// Toutes les demi-secondes : la part libre du processeur et celle du son
// (en %), et si le son a décroché depuis la dernière fois. Peu de temps
// libre (ou un décrochage) quand le son en prend beaucoup : une voix de
// moins (deux après un décrochage), jamais moins de VOIX_PLANCHER ; de
// nouveau du temps libre : une de plus, jusqu'à ce que le mode permet.
#define VOIX_PLANCHER 4
void synthe_garde_fou(int libre, int son, bool decroche);

// Réglages communs : écho (temps en trames), volume général 0-127. Le
// retour et le niveau de l'écho, et le volume, glissent vers leur valeur
// (≈ 15 ms) ; la lecture de l'écho passe de l'ancien temps au nouveau par un
// fondu (31 ms), et un temps changé pendant un fondu attend sa fin.
void synthe_echo(int trames, int retour, int niveau);
void synthe_volume(int volume);

// La sortie casque :
// - CASQUE_STEREO : le mélange en stéréo ;
// - CASQUE_CLIC (pour qu'un logiciel se cale sur la DS par une entrée audio) :
//   le son en mono à gauche, à droite une impulsion par double croche, de
//   CLIC_DUREE trames, pleine au premier temps de la mesure, à moitié aux
//   autres ; pas d'impulsion à l'arrêt ;
// - CASQUE_SEPARE (pour enregistrer la batterie sur sa propre entrée) : le
//   synthé et son écho en mono à gauche, la batterie seule en mono à droite,
//   sèche (ses envois d'écho sont ignorés, pour une séparation nette).
// Les valeurs sont celles de config_t.sortie_jack.
typedef enum
{
    CASQUE_STEREO,
    CASQUE_CLIC,
    CASQUE_SEPARE,
    NB_CASQUES
} casque_t;
#define CLIC_DUREE 66           // 2 ms
#define CLIC_FORT 32000
#define CLIC_FAIBLE 16000
void synthe_casque(casque_t mode);      // hors bornes : stéréo
casque_t synthe_casque_mode(void);
void synthe_clic(int decalage, int niveau);     // une impulsion à cette trame du prochain bloc
// Au repos : aucune voix, l'écho éteint ; un bloc ne coûte alors presque rien.
bool synthe_au_repos(void);

// La batterie (batterie.h) : chaque fût rejoue son son calculé d'avance,
// sans prendre de voix. synthe_batterie() le recalcule si son modèle ou ses
// réglages ont changé (le volume seul ne demande pas de calcul) ; pendant le calcul, le
// fût se tait, et synthe_attente (si elle est donnée) est appelée toutes les
// 1024 trames.
extern void (*synthe_attente)(void);
void synthe_batterie(int fut, int modele, const uint8_t son[NB_SONS_FUT]);
// Une frappe : le son repart du début (la précédente s'arrête), à la trame
// « decalage » du prochain bloc.
void synthe_frappe(int fut, int velocite, int decalage);
// L'envoi d'un fût vers l'écho, 0 à 127 (0 : sec, rien de plus à calculer),
// pris à la frappe suivante, comme le volume.
void synthe_batterie_echo(int fut, int envoi);
// Toute la batterie : son volume et son envoi vers l'écho, 0 à 127 (100 :
// ceux des fûts tels quels), pris aux frappes suivantes.
void synthe_batterie_kit(int volume, int envoi);
bool synthe_frappe_en_cours(int fut);
// Le son calculé d'un fût, pour le dessiner ; rend sa longueur en trames.
const int16_t *synthe_son_batterie(int fut, int *longueur);

// Jeu
void synthe_note_on(int piste, int note, int velocite);
void synthe_note_off(int piste, int note);
void synthe_relacher_tout(void);    // toutes les notes passent en relâche
void synthe_silence(void);          // tout se tait tout de suite

// Calcule BLOC trames stéréo entrelacées (gauche, droite).
void synthe_bloc(int16_t *sortie);

// Le son joué ailleurs (un miroir le joue, Réglages › Ensemble › Son ici
// éteint) : synthe_bloc ne calcule plus rien et sort du silence (le clic
// continue). Les notes, les frappes et les voix avancent comme si : une voix
// relâchée se libère à son heure, l'écran les montre comme avant ; les
// niveaux restent à zéro. Le son revenu repart du silence, l'écho vidé.
void synthe_muet(bool muet);
bool synthe_est_muet(void);

#ifdef ESSAI_HOTE
// Les essais : chaque note commencée ou finie, chaque frappe, chaque relâché
// de toutes les notes (quoi : 0 à 3), avec la piste ou le fût, la note, la
// vélocité.
enum { ESPION_ON, ESPION_OFF, ESPION_FRAPPE, ESPION_RELACHER };
extern void (*synthe_espion)(int quoi, int a, int b, int c);
// Les blocs calculés (des voix, des frappes ou l'écho à mélanger).
extern uint32_t synthe_blocs_calcules;
#endif

// Pour l'affichage : pour chaque note MIDI, 0 ou la piste + 1 qui la joue.
void synthe_notes(uint8_t notes[128]);
int synthe_voix_actives(void);
// Les voix prises (tenues ou en relâche), piste par piste ; rend leur total.
int synthe_voix_par_piste(int n[NB_PISTES]);

// Pour l'affichage : la forme de la sortie (n points, un toutes les « pas »
// trames, calés sur une montée ; rend 1 si calée) et les crêtes gauche et
// droite depuis la dernière lecture (0 à 32767).
void synthe_cretes(int *g, int *d);

// La valeur « zéro » d'un réglage bipolaire (pano, demi-tons…), −1 sinon.
int synthe_param_centre(int id);

// Texte d'une valeur de réglage (8 octets au plus).
void synthe_texte_valeur(int id, int valeur, char *buf);

#endif
