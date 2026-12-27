// TakoTakt DS : le moteur de synthèse.
//
// Soustractif, 12 voix partagées par les 4 pistes (14 pour un projet à un
// seul instrument), chaque piste a son patch : deux oscillateurs (scie, carré
// à largeur variable, triangle, sinus, bruit) sans repliement (polyBLEP),
// mélangés, synchronisés, en FM ou en anneau, un sous-oscillateur, bruit,
// saturation, lo-fi, filtre d'état résonant (passe-bas à 12 ou 24 dB, passe-bande,
// passe-haut, coupe-bande), trois enveloppes (volume, filtre, et hauteur ou
// indice de FM : attaque, tenue, déclin, maintien, relâche, et leur courbe), deux
// LFO, libres ou calés au tempo, glisse, jeu poly, mono ou legato, unisson de 1 à
// 4 voix par note, désaccordées et étalées en stéréo. Une piste peut jouer un
// sample à la place de ses deux oscillateurs (sample.h). Puis un écho
// ping-pong commun et une saturation douce en sortie. Tout est en virgule fixe : l'ARM9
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
    // Les suivants sont nés avec la version 10 des projets (patch_depuis_v9).
    // La troisième enveloppe, celle de la hauteur (ou de l'esclave en Sync, de
    // l'indice en FM), dont P_ENV_MOD dose l'effet : elle prenait celle du filtre
    P_HA, P_HD, P_HS, P_HR,
    // Les trois enveloppes : la tenue en haut, avant le déclin (0 : aucune), et la
    // courbe (COURBE_DROITE : telle quelle ; plus haut : ronde ; plus bas : sèche)
    P_FT, P_FC, P_AT, P_AC, P_HT, P_HC,
    // La vélocité sur le filtre (P_VELOCITE n'agit plus que sur le volume), et sur
    // l'effet de l'enveloppe de hauteur
    P_VEL_FILTRE, P_VEL_HAUTEUR,
    // Le LFO : calé au tempo (0 : libre, à P_LFO_VITESSE ; sinon LFO_TEMPOS), et son
    // départ (0 : il tourne sans fin ; 1 : il repart à chaque note ; de 2 à 127 : il
    // repart et entre en fondu)
    P_LFO_TEMPO, P_LFO_DEPART,
    // Le second LFO, le même
    P_LFO2_FORME, P_LFO2_VITESSE, P_LFO2_TEMPO, P_LFO2_DEPART,
    P_LFO2_HAUTEUR, P_LFO2_FILTRE, P_LFO2_VOLUME, P_LFO2_TIMBRE,
    // Le sub (SUB_…), la saturation (SATUR_…), le bruit qui suit l'enveloppe du
    // filtre, le lo-fi, le désaccord au hasard de chaque note, le départ des ondes
    // (0 : libre ; 1 : ensemble)
    P_SUB_SORTE, P_SATUR_SORTE, P_BRUIT_ENV, P_LOFI, P_DERIVE, P_PHASE,
    NB_PARAMS
};
// Ceux d'un patch d'avant la version 10 (un projet, un fichier .son).
#define NB_PARAMS_V9 40
#define COURBE_DROITE 64

// Modes des oscillateurs (P_MODE)
enum { MODE_MIX, MODE_SYNC, MODE_FM, MODE_ANNEAU, NB_MODES_OSC };

// Ce que mène la quatrième case d'un LFO (P_LFO_LARGEUR, P_LFO2_TIMBRE), selon le
// son : la largeur de ses carrés ; sans carré, l'indice en FM ; sinon le pano.
enum { TIMBRE_LARGEUR, TIMBRE_FM, TIMBRE_PANO };
enum { SUB_CARRE, SUB_SINUS, SUB_CARRE_2, SUB_SINUS_2, NB_SUBS };       // « _2 » : deux octaves dessous
enum { SATUR_DOUCE, SATUR_DURE, SATUR_PLI, NB_SATURS };
// Les temps d'un LFO calé (P_LFO_TEMPO, de 1 à NB_LFO_TEMPOS − 1) : de quatre
// mesures à la triple croche. LFO_TEMPOS dit ses tours en LFO_CYCLE pas.
#define NB_LFO_TEMPOS 14
#define LFO_CYCLE 192
extern const uint16_t LFO_TEMPOS[NB_LFO_TEMPOS];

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
// Un patch d'avant la version 10 (ses NB_PARAMS_V9 premiers réglages) : les autres
// y prennent ce qui sonne comme avant, et la saturation et le bruit, dont la course
// a changé, la valeur qui donne le même son.
void patch_depuis_v9(patch_t *p);
// Ce que mène la quatrième case de ses LFO (TIMBRE_…) ; « sample » : la piste en joue un.
int patch_timbre(const patch_t *p, bool sample);

void synthe_init(void);

// Le patch d'une piste : le modifier par synthe_param() (ou synthe_patch()
// pour tout remplacer), qui recalcule ce que le rendu lit. Son volume, son
// pano, son étalement stéréo et son envoi d'écho réglés par synthe_param()
// glissent vers leur valeur (≈ 15 ms), comme le volume général : un réglage
// en jouant ne craque pas. Le jeu changé sous des notes tenues (le réglage
// seul ou un son entier) : vers mono ou legato, la dernière note jouée
// continue et les autres se relâchent (elles reviennent si la dernière est
// lâchée avant elles) ; vers poly, la note entendue continue seule.
void synthe_param(int piste, int id, int valeur);
void synthe_patch(int piste, const patch_t *patch);
const patch_t *synthe_lire_patch(int piste);

#if SAMPLES
#include "sample.h"

// Un sample pour source d'une piste, à la place de ses deux oscillateurs ;
// NULL : les oscillateurs reviennent. Le sub, le bruit, la saturation, le
// filtre, les enveloppes, le LFO, l'unisson et la glisse du patch agissent
// dessus comme avant. L'enveloppe de modulation mène sa hauteur en Mix et en
// Anneau, et rien en Sync ni en FM, où elle allait à l'esclave ou à l'indice.
//
// Ce qui réglait les oscillateurs n'a plus d'objet (formes, largeur, mode,
// FM), sauf dans TakoTakt DS, où trois réglages le mènent :
//   P_DEMITONS, P_DESACCORD   le transposent en entier, sub compris ; la zone
//                             d'une note est celle de la hauteur demandée ;
//   P_MIX                     à DEPART_BOUCLE, une note part au début de la
//                             boucle, sans la tête (une zone sans boucle n'en
//                             tient pas compte) ; à toute autre valeur, de la tête.
// Pas dans le Lab, qui joue une prise sans regarder ce qu'il reste des
// oscillateurs dans son patch : à remettre au neutre quand on en prend le
// fichier (24, 50 et 0).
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
#define DEPART_BOUCLE 127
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
// La carte se lit : la demi-seconde en cours ne dit rien du son (un processeur
// qui semble plein, un décrochage à l'ouverture du fichier). Le garde-fou la
// passe, la première fois qu'il est appelé ensuite.
void synthe_garde_fou_passer(void);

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

// Le grain : une piste à sample lue par un nuage (grain.h dit les octets de son
// bloc, et leurs lois). Sur une machine forte seulement (MACHINE_FORTE) ; ailleurs
// ces entrées existent, sans effet : le sample se lit d'un trait.
// Sauf la table d'ondes (LECTURE_TABLE, pour un sample qui en est une : sample.h ;
// tout autre s'y lit d'un trait), que la DS joue aussi. La voix relit sans fin un
// cycle, à la hauteur de sa note d'après la racine de la première zone, mêlé au
// suivant : G_PLACE dit lequel, du premier (0) au dernier (127) ; G_LFO_PLACE,
// G_ENV_PLACE et G_VEL_PLACE le poussent comme la place d'un nuage, le doigt
// (synthe_grain_geste) et la place d'une note (synthe_grain_place) l'emportent de même,
// G_GEL le tient où il est. Il glisse vers sa place d'un quart de l'écart par bloc
// (quelques millisecondes). Les autres octets n'y font rien, la fenêtre comprise.
//
// Le nuage remplace le lecteur, rien d'autre : le sub, le bruit, la saturation,
// le filtre, les enveloppes, le LFO, le vibrato, la glisse, l'unisson (un nuage
// par voix) et l'écho agissent dessus comme avant. Il ne finit pas de lui-même,
// même sur un son sans boucle : sa tête repart du début de sa fenêtre. Départ
// (P_MIX) ne lui dit rien : c'est G_PLACE.
//
// Le nuage d'une piste, GRAIN_OCTETS octets, copiés et bornés ; NULL : des zéros,
// la lecture d'un trait. À changer autant qu'on veut sous des notes tenues : les
// grains à naître le suivent, sans clic. (Passer d'un trait aux grains, ou d'un
// nuage par note à un seul, fait repartir la lecture, raccordée.)
void synthe_grain(int piste, const uint8_t *bloc);
// Par-dessus, sans toucher au bloc, tant que c'est là : la place (0 à 127, sans
// l'avance de la tête ni rien de ce qui la pousse), la taille, le gel ; −1 : celui
// du bloc. Trois −1 : plus rien, la tête reprend d'où elle était.
void synthe_grain_geste(int piste, int place, int taille, int gel);
// La place d'où partent les notes à venir de cette piste ; −1 : celle du bloc. Une
// note garde la sienne jusqu'à sa fin. (Un nuage pour toute la piste : une note
// qui a une place y ramène la tête, pour toutes.)
void synthe_grain_place(int piste, int place);
// Le tempo du projet, pour G_TEMPO et G_SUIVRE : les trames d'un pas (une double
// croche) ; 0 : 120 à la noire. Il peut changer à chaque pas (le swing).
void synthe_grain_tempo(int trames_par_pas);
// Un pas commence : le « rang » de la mesure (0 : le premier temps), à cette trame
// du prochain bloc. Les divisions de G_TEMPO tombent dessus ; sans cet appel, elles
// courent toutes seules, au tempo.
void synthe_grain_pas(int rang, int trame);
// Les LFO calés au tempo vont à celui de synthe_grain_tempo. Le pas « k » depuis le
// départ de la lecture commence à cette trame du prochain bloc : ceux qui tournent
// sans fin tombent dessus (un quart de tour ne dérive pas du kick) ; sans cet appel,
// ils courent tout seuls.
void synthe_lfo_pas(uint32_t k, int trame);
// Ce que dure le son d'une piste à sa vitesse, pour G_SUIVRE : « trames » trames du
// son qui sort pour « pas » doubles croches (sa boucle, d'après son tempo). 0 : on
// ne sait pas, G_SUIVRE n'y fait rien.
void synthe_grain_boucle(int piste, uint32_t trames, int pas);
// Le hasard des nuages repart d'ici, ceux qui sonnent compris : la même graine et
// les mêmes notes donnent les mêmes échantillons. (synthe_init le fait aussi.)
void synthe_grain_graine(uint32_t graine);
// Pour l'écran : la tête du dernier nuage de la piste, dans sa fenêtre, de 0 à
// 65 535 (−1 : aucun ne sonne), et les grains de toute la piste. En table d'ondes : la
// place dans la table, et 0 grain.
int synthe_grain_tete(int piste, int *grains);

// Le sens d'un sample lu d'un trait : 0 à l'endroit ; 1 à l'envers, de sa dernière
// trame à la première ; 2 un pas sur deux, le sens change à chaque note de la piste
// (la première à l'endroit, et de nouveau après synthe_relacher_tout ou
// synthe_silence ; celles d'un même bloc, un accord, vont ensemble ; une note liée
// garde le sien). Avec une boucle, l'envers part de sa fin et y tourne : la tête ne
// s'entend pas, et Départ (P_MIX) n'y dit rien. Pris à la note : celles qui sonnent
// gardent leur sens, et le redire ne change rien. Un nuage (G_ENVERS) et une table ne
// l'écoutent pas. La DS comprise.
void synthe_envers(int piste, int mode);

// Le bégaiement : les « trames » dernières trames sorties se répètent, tout de suite et
// jusqu'à 0, sans clic (4 ms de fondu à l'entrée, à chaque couture et à la sortie) ; le
// synthé continue dessous, et se retrouve à sa place. Redit avec moins de trames, la même
// boucle se raccourcit en gardant son début ; avec le même nombre, rien ne change. De 512
// à 16 256 trames. Le clic d'horloge ne bégaie pas. Sur une machine forte seulement, hors
// du Lab ; ailleurs, sans effet.
void synthe_begayer(int trames);

// L'étouffement : une frappe coupe, à sa trame et en 4 ms, les fûts du même groupe ;
// 0 : aucun. La DS comprise.
void synthe_etouffe(int fut, int groupe);
// L'écho en grains : quatre octets (EG_… de projet.h) ; des zéros (ou NULL) : l'écho
// d'avant, à l'échantillon. Ses répétitions repassent par un nuage qui lit son tampon.
// Sur une machine forte seulement, hors du Lab ; ailleurs, sans effet.
void synthe_echo_grain(const uint8_t *reglages);
#if SAMPLES
// Le second sample d'une piste, où son nuage prend une part de ses grains
// (G_MELANGE) : la zone de la note, à sa hauteur. Les mêmes règles que
// synthe_sample : le synthé garde sa copie de « sample », pas des échantillons,
// et ne lit plus ceux d'avant au retour. Hors d'un nuage, il ne s'entend pas. Rend
// faux pour un sample illisible (il n'y en a alors plus).
bool synthe_sample2(int piste, const sample_t *sample);
bool synthe_fut_sample(int fut, const sample_t *sample);    // E13 : un sample à la place du modèle d'un fût ; NULL : son modèle
#endif

#if LABO
// TakoTakt Lab (labo/) : ce que lui seul demande au synthé. TakoTakt DS se
// compile sans LABO, et n'en a rien.
//
// Les voix : le Lab en a NB_VOIX_MAX (32), que permettent le processeur normal
// (les oscillateurs de la DS) comme le maximum (le calcul fin). En direct, le
// garde-fou en garde ce qui tient ; hors du direct (le rendu en sample),
// synthe_limiter_voix(NB_VOIX_MAX) les donne toutes.

// STACK : l'unisson étendu, jusqu'à sept voix par note, à la place de celui du
// patch (P_UNISSON, P_ECART, P_STEREO ne servent plus tant qu'elle est là).
// Les voix se rangent en diagonale, la plus basse à gauche, la plus haute à
// droite. Sous une note tenue s'entendent aussitôt l'écart, la largeur, la
// dérive et le niveau des octaves ; à la note suivante, le nombre de voix, une
// octave qui n'y était pas et la phase.
#define PILE_MAX 7
#define PILE_ECART_MAX 50
enum { PHASE_LIBRE, PHASE_CALEE, NB_PHASES };
typedef struct
{
    uint8_t voix;       // VOICES : 1 à PILE_MAX
    uint8_t ecart;      // DETUNE : celui des deux voix du bord, 0 à PILE_ECART_MAX centièmes ; les autres se répartissent
    uint8_t largeur;    // WIDTH : 0 (tout au centre) à 100 (les bords tout à gauche et tout à droite)
    uint8_t derive;     // DRIFT : 0 à 100, une hauteur qui flotte lentement (±15 centièmes à 100), propre à chaque voix
    uint8_t grave;      // LOW OCT : une voix de plus à l'octave du dessous, 0 (aucune) à 100 (aussi forte que la pile)
    uint8_t aigu;       // HIGH OCT : la même à l'octave du dessus
    uint8_t phase;      // PHASE_LIBRE : chaque voix part où elle veut ; PHASE_CALEE : toutes ensemble, chaque note pareille
} pile_t;
// NULL : plus de pile, l'unisson du patch revient. Une seule voix, sans rien
// d'autre : le son du patch sans unisson, à l'octet.
void synthe_pile(int piste, const pile_t *pile);

// MOTION : ce qui s'ajoute au son d'une piste jusqu'au prochain appel, à donner
// avant chaque bloc. Le patch ne change pas : synthe_lire_patch rend le sien, et
// tout à zéro le remet tel quel. Une valeur qui déborde s'arrête à la borne du
// réglage.
typedef struct
{
    int32_t coupure;    // demi-tons × 256
    int32_t hauteur;    // demi-tons × 256
    int32_t pano;       // −32 768 (du centre au bord gauche) à 32 768 (au bord droit)
    int32_t largeur;    // de la pile ou, sans elle, de l'unisson du patch : ±32 768, toute la course
    int32_t niveau;     // ce qu'on ôte du volume : 0 (rien) à 32 768 (tout)
} decalage_t;
void synthe_decaler(int piste, const decalage_t *d);    // NULL : rien

// Fermer la boucle, pour le rendu en sample : dès le prochain bloc, tout ce qui
// tourne dans le synthé fait un nombre entier de tours en « blocs » blocs (de 2
// à BOUCLE_MAX ; 0 : éteint, comme en direct), et ainsi de boucle en boucle. La
// fréquence de chaque oscillateur va au tour entier le plus proche (à 4 s, un
// huitième de hertz au plus : 2 centièmes à 110 Hz), vibrato, dérive, enveloppe
// et mouvement de hauteur compris : la phase de la fin est celle du début, à
// l'unité près. Le LFO et la dérive font au moins un tour, le bruit recommence.
// À appeler quand la boucle commence, la note déjà tenue : rien n'y saute. Une
// note jouée plus tard garde sa hauteur jusqu'à la boucle suivante.
//
// « hauteur » : ce que synthe_decaler donnera à la piste dans tant de blocs (0 :
// le bloc qui se calcule), s'il mène la hauteur ; NULL : elle ne bougera pas.
#define BOUCLE_MAX 32768
void synthe_boucle(int blocs, int32_t (*hauteur)(int piste, int blocs));
// La vitesse du LFO d'une piste dans une boucle de « blocs » blocs, en millièmes
// de la sienne (1000 : la même).
int synthe_boucle_lfo(int piste, int blocs);

#if SAMPLES
// TAPE : un sample lu d'un trait devient une bande qui défile sous une tête. Sa
// vitesse s'ajoute à celle de la note : à 100 %, le lecteur d'un trait, à
// l'échantillon ; négative, elle recule. Le Lab ne lui parle que par
// labo/source/moteur/bande.h.
//
// La note part du bout d'où va sa vitesse : du début, ou de la fin si elle recule.
// Sous une note tenue, la bande qui change de sens se retourne où elle est : elle
// ralentit, s'arrête, repart de l'autre côté, sans jamais sauter à l'autre bout. Au
// bout où la mène sa vitesse, la note finit, comme un sample sans boucle ; à l'autre
// (tirée ou lancée à contresens), elle bute et attend. Avec une boucle, elle ne finit
// pas : elle y tourne dans les deux sens ; tirée avant le début de la tête, elle
// passe à la fin de la boucle, raccordée.
//
// SPIN : une note part à l'arrêt et atteint sa vitesse au bout de « spin » blocs, en
// ligne droite ; relâchée, elle ralentit d'autant, et ses enveloppes ne se relâchent
// qu'une fois la bande arrêtée. Tout changement de vitesse (SPEED, le frein, la main
// qui lâche) prend ce temps aussi, quel que soit l'écart. À 0 : d'un coup, sans clic.
//
// Rien ne claque : la place ne saute jamais, et la vitesse va d'un bloc à l'autre en
// ligne droite. synthe_envers et un nuage (synthe_grain) n'y disent rien : une piste
// lue par grains ou en table d'ondes ne lit pas la bande.
#define BANDE_UN 65536                  // 100 %
#define BANDE_VITE (8 * BANDE_UN)       // au plus, d'un côté comme de l'autre, main comprise
#define BANDE_SPIN_MAX 16384            // en blocs : 16 s
typedef struct
{
    int32_t vitesse;    // sur BANDE_UN, de −BANDE_VITE à BANDE_VITE ; 0 : elle ne bouge que tirée
    int32_t spin;       // en blocs, 0 à BANDE_SPIN_MAX
    uint8_t usure;      // AGE, 0 à 100 : les aigus s'en vont (12 dB par octave, de 16 à 1,8 kHz), un souffle vient
} synthe_bande_t;
// NULL : plus de bande. Redire les mêmes réglages ne change rien. Une note qui sonne
// devient une bande, ou cesse d'en être une, à la même trame.
void synthe_bande(int piste, const synthe_bande_t *b);

// La main sur la bande. Rien de cela n'est un réglage : synthe_silence lâche tout.
// Les touches : le frein (elle s'arrête en « spin » ; lâché, elle repart de même),
// à rebours, à demi-vitesse.
enum { BANDE_FREIN = 1, BANDE_RENVERSE = 2, BANDE_DEMI = 4 };
void synthe_bande_main(int piste, int touches);
int synthe_bande_main_lue(int piste);
// Le stylet : elle s'arrête sous lui, puis avance de ce qu'il demande, en trames du
// sample (négatif : elle recule), à dire à chaque image tant qu'il est posé, 0
// compris. C'est la bande de la dernière note qui suit, à la trame ; les autres
// notes gardent leur intervalle avec elle.
void synthe_bande_tirer(int piste, int32_t trames);
// Levé : de la vitesse qu'elle a, elle revient à la sienne en « spin » (au moins un
// dixième de seconde : une bande lancée file).
void synthe_bande_lacher(int piste);
bool synthe_bande_est(int piste);       // elle a une bande (synthe_bande)
bool synthe_bande_tenue(int piste);     // le stylet la tient
// Pour l'écran : la vitesse de la dernière note, sur BANDE_UN, SPIN compris (0 : rien
// ne sonne).
int32_t synthe_bande_vitesse(int piste);
#endif
#endif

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
