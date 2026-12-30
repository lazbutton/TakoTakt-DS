// TakoTakt Lab : le rendu d'un son en sample (fiche L22).
//
// Pour chaque zone, une note tenue en son milieu, hors du direct : la pile
// entière, le mouvement, les effets, à la vélocité de PLAY. Sa tête, puis sa
// boucle : la boucle se rend plusieurs fois (deux au moins, le temps que la
// queue de SPACE et les enveloppes se posent), la dernière est gardée. Elle se
// referme : les oscillateurs, les LFO, MOTION et CHORUS y font des tours
// entiers ; puis la couture se mesure, et, là où elle sauterait encore, la fin
// se fond dans ce qui précédait le début.
//
// - Un son qui s'éteint tout seul (AMP S à 0, une prise sans boucle) n'a rien à
//   boucler : la tête prend toute la place, et le sample finit (boucle à 0).
// - Une prise qui boucle : la boucle du rendu en fait un nombre entier de tours,
//   à la trame près (de la moitié de LOOP à un peu plus ; la tête prend ou rend
//   la différence). STACK lit chaque voix à sa vitesse : là, c'est le fondu.
// - Une prise lue en nuage (R_CLOUD_MODE à Grains, sur une machine forte) : même
//   sans boucle, elle ne finit pas, et rien ne la fait revenir au même grain. Sa
//   boucle est celle d'EXPORT ; elle part de la fin de la tête (d'un tour de plus
//   seulement si le son n'est pas encore posé : ses enveloppes, la queue de ses
//   grains et celle des effets) et se referme par le fondu, calé là où les deux
//   bouts se ressemblent (rendu_refermer).
// - Le poids est celui de rendu_poids, à l'octet : la boucle s'écarte d'un rien
//   d'EXPORT › LOOP (un nombre entier de blocs, et de tours pour la note
//   rendue), la tête prend le reste.
// - Le pano et l'écho du patch ne sont pas dans le sample : le patch qui
//   l'accompagne les garde (rendu_patch), avec le volume, la glisse, le jeu, la
//   relâche et la vélocité. Le reste y est neutre : le sample porte déjà le
//   filtre et les enveloppes.
// - Le niveau : celui du Lab. TONE › LEVEL Auto : celui des sons d'usine
//   (RENDU_NIVEAU_USINE).
// - Deux rendus du même son sont les mêmes, à l'octet.
//
// Le rendu avance par tranches, une par image, pour que l'écran suive et que
// CANCEL réponde ; le Lab se tait pendant ce temps (labo_muet), et n'écoute
// plus ni les notes ni les réglages.

#ifndef RENDU_SAMPLE_H
#define RENDU_SAMPLE_H

#include "labo.h"

// Ce son se rend : un module de PUSH est allumé, ou, sur une machine forte, sa
// prise se lit en nuage (la DS, qui n'en calcule pas, la joue alors rendue).
bool rendu_se_rend(const son_t *s);
// Ce que pèserait son rendu, en octets, d'après EXPORT (son_poids d'un son
// poussé ; celui d'une prise que rien ne pousse est celui de la prise).
uint32_t rendu_poids(const son_t *s);

enum { RENDU_REPOS, RENDU_EN_COURS, RENDU_FINI, RENDU_ANNULE };

typedef struct
{
    uint8_t etat;           // RENDU_…
    uint8_t zone, nb_zones; // la zone qui se rend (de 0), sur combien
    uint8_t note;           // la note rendue pour cette zone (« G2 »)
    uint16_t pour_mille;    // l'avancée du tout
    uint16_t reste_s;       // le temps qui reste, en secondes (arrondi par excès)
    uint32_t octets;        // le poids du sample, une fois fini
} rendu_t;

// La note rendue pour une zone, et la dernière qu'elle joue, d'après LOW, HIGH
// et ZONES du son : le milieu de chaque part de l'étendue.
int rendu_note_zone(const son_t *s, int zone);
int rendu_derniere_zone(const son_t *s, int zone);

// Commence à rendre ce son. Faux : il ne se rend pas (rendu_se_rend : un patch,
// une prise d'un trait que rien ne pousse), il est trop lourd (rendu_poids au-delà
// de rendu_poids_max), la
// mémoire manque, ou un rendu est déjà en cours. Le sample d'avant est perdu,
// sauf dans ce dernier cas.
#define SAMPLES_MAX 1024000     // le plafond d'un projet (SAMPLES_OCTETS_MAX de sample.h, que L31 comptera)
// Sur une machine forte (labo_puissance) : tout ce que permettent les réglages
// d'EXPORT, et de la marge (huit zones, 4 s de tête et 8 s de boucle, stéréo, à
// 32 kHz : 12 567 552 octets). Au-delà de SAMPLES_MAX, une DS ne le lit pas.
#define SAMPLES_MAX_FORTE 16000000
uint32_t rendu_poids_max(void);     // SAMPLES_MAX, ou SAMPLES_MAX_FORTE
// Ce qu'un projet de TakoTakt DS tient de samples sur cette machine
// (SAMPLES_OCTETS_DS ou SAMPLES_OCTETS_FORTE de sample.h).
uint32_t rendu_poids_projet(void);
bool rendu_commencer(const son_t *s);
// Une tranche, à appeler à chaque image tant que l'état est RENDU_EN_COURS.
void rendu_avancer(void);
void rendu_annuler(void);       // tout est rendu à l'état de repos, le Lab rejoue
void rendu_oublier(void);       // le sample rendu ne sert plus : sa mémoire est rendue
const rendu_t *rendu(void);
// Le rendu fini est celui de ce son, tel qu'il est : son sample et son patch
// peuvent s'écouter et s'enregistrer. Faux dès qu'un réglage qui change l'un ou
// l'autre a bougé, ou que la prise n'est plus la même. Le nom, le micro et PLAY,
// moins la vélocité, n'y changent rien. Le socle (ui_tache) oublie un rendu qui
// n'est plus celui du son en cours ; la carte le demande avant d'écrire.
bool rendu_de(const son_t *s);

// Le sample rendu, à lire par le lecteur du cœur ; NULL tant que rien n'est
// fini. (Là seulement où le cœur a sample.h : fiche L01.)
#if defined(__has_include)
#if __has_include("coeur/sample.h")
#include "coeur/sample.h"
const sample_t *rendu_sample(void);

// Les rendus que fait un outil et non le moteur (la page CLOUD, fiche E24)
//
// « a » devient le rendu fini de ce son : il s'écoute, se montre et s'enregistre
// comme un autre. Ses échantillons sont d'un seul bloc réservé par malloc, zone
// après zone, qui commence à a->zones[0].ech : ils sont désormais au rendu, qui
// les libérera. Faux, et ils restent à l'appelant : un sample illisible ou trop
// lourd, un rendu en cours, un son poussé (l'outil ne passe pas par PUSH) ou dont
// la source n'est pas une prise.
//
// Il ne porte ni le filtre ni les enveloppes : le patch qui l'accompagne est celui
// du son, entier (rendu_patch), et rendu_de reste vrai quand on le règle. Il ne vaut
// que pour cette prise, sa coupe (REC) et son MODE.
//
// Une table d'ondes (a->cycle) : le son doit être en MODE Table ; elle part avec
// « TABL » et le nuage du son (« GRAI » : POSITION et ce qui la pousse).
bool rendu_adopter(const son_t *s, const sample_t *a, int couture);
// Le direct joue la table du rendu fini à la place de la prise, tant que la page qui
// l'a faite le redemande (à chaque image) ; rien si le rendu n'en est pas une. Pour
// en sortir : labo_son(son()).
void rendu_jouer_table(void);

// Refermer une boucle : « ech » est une tête puis une boucle, d'un seul tenant. Le
// début de la boucle avance (20 ms au plus, que prend la tête) jusqu'où ce qui le
// précède ressemble le plus à sa fin, puis cette fin s'y fond, à puissance égale.
// Rend COUTURE_….
int rendu_refermer(int16_t *ech, int canaux, uint32_t frequence, uint32_t *tete, uint32_t *boucle);

// Le second son du nuage (R_CLOUD_BLEND : la part de ses grains) : le nuage le
// prend aussitôt, en direct comme au rendu. Ses échantillons, d'un seul bloc réservé
// par malloc qui commence à a->zones[0].ech, sont désormais ici ; faux, et ils
// restent à l'appelant : illisible, ou pas une machine forte. a NULL : plus de second
// son. Il va avec la prise : une autre prise l'oublie. Le fichier .son n'en garde
// rien, seul un rendu le garde.
bool rendu_second(const sample_t *a, const char *nom);
const char *rendu_second_nom(void);     // NULL : aucun
#endif
#endif

// Le patch qui accompagne le sample fini, à lire avec lui (rendu_sample) ; NULL
// tant que rien n'est fini. Son volume est celui du son, sauf si les crêtes n'y
// tenaient pas : alors plus haut, et le sample d'autant plus bas.
const patch_t *rendu_patch(void);

// Comment la boucle se referme, une fois fini : toute seule partout, par un
// fondu dans une zone au moins, ou pas de boucle du tout (le son finit).
enum { COUTURE_FERMEE, COUTURE_FONDUE, COUTURE_AUCUNE };
int rendu_couture(void);

// Ce dont le sample est plus fort que le Lab, sur 4096 (4096 : pareil). LEVEL
// Auto : le Lab l'a déjà pris (labo_gain_auto, qui va jusqu'à 8 fois), et le
// garde jusqu'à rendu_oublier : l'un et l'autre s'écoutent au même niveau. Sans Auto, il
// n'est sous 4096 que si le son est plus fort que ce qu'un sample peut rendre.
int rendu_gain(void);

// Avant de rendre. Le temps que cela prendra, en secondes : une estimation (le
// coût compté de chaque module, pas mesuré), que reste_s corrige en rendant.
int rendu_duree_s(const son_t *s);
// La vitesse du LFO de ce son dans la boucle, en millièmes de la sienne : il y
// fait des tours entiers. 1000 : la même, ou un LFO que rien n'écoute. Hors de
// 950 à 1050, la page le dit.
int rendu_lfo(const son_t *s);

// L'onde de la zone en cours, la tête puis la boucle, en RENDU_BARRES parts :
// la crête de chacune (0 à 255), 0 pour ce qui n'est pas encore calculé. (Une
// fois fini : les échantillons de rendu_sample.)
#define RENDU_BARRES 120
const uint8_t *rendu_barres(void);

// Le niveau des sons d'usine, que vise LEVEL Auto : la médiane des 159, mesurés
// par labo/essais/rendu.c comme le rendu se mesure. L'efficace (sur 32 768) des
// 100 ms les plus fortes d'une note tenue à la vélocité 100, en moyenne sur les
// notes des quatre zones d'un sample neuf : G1, G2, G3, G4.
#define RENDU_NIVEAU_USINE 2921

#ifdef ESSAI_HOTE
// Les essais : chaque bloc que calcule le Lab pour une zone, tel qu'il sort.
extern void (*rendu_espion)(int zone, uint32_t bloc, const int16_t *son);
// Vrai : la mémoire manque au prochain rendu.
extern bool rendu_sans_memoire;
#endif

#endif
