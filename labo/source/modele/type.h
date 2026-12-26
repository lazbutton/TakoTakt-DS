// TakoTakt Lab : le type de sampling d'un son (PLAN-TYPES.md, fiche T00). Sans
// libnds : compilé aussi sur le Mac.
//
// Le type dit ce qu'on fait de la prise : NOTE, KIT, LOOP (jouée telle quelle),
// WAVE, PLUCK, TALK (un instrument de synthèse), CLOUD, PAD, TAPE (une matière,
// un geste). C'est un réglage, R_TYPE : il se lit par son_lire et se change par
// type_changer (ou par sa case, qui n'offre que les types livrés).
//
// TANT QU'ON NE L'A PAS CHOISI, IL SE DÉDUIT du son (type_deduire) : un son
// d'avant les types garde son sens, et se récrit à l'octet. Choisi, il est dit
// dans la recette (version 4) et dans le fichier (« TYPE »).
//
// CHANGER DE TYPE NE PERD RIEN : seul R_TYPE change. Chaque type a son bloc de
// réglages (R_<TYPE>_…, labo.h), qui reste dans le son, et la prise gardée ne
// change jamais ; ce que le type en tire se recuit.
//
// UN TYPE TIENT DANS TROIS FICHIERS, que sa fiche remplit sans ouvrir ceux du
// socle :
//   modele/cuire_<type>.c    cuire_<type> (ce qu'il fait du sample cuit),
//                            nuage_<type> (ce qu'il fait du bloc du nuage)
//   moteur/jeu_<type>.c      jeu_<type>_note, _fin, _bloc (moteur/jeu.h), et les
//                            gestes de ses pages
//   ui/pages/synth_<type>.c  sa page ; tant qu'elle n'a pas de dessin, le type
//                            n'est pas livré : ni la grille ni la case TYPE ne
//                            l'offrent
// Posés par le socle, ils rendent d'abord ce que le sampler sait déjà faire de
// plus proche : KIT, la prise coupée à ses attaques ; LOOP, en parts égales ;
// WAVE, la table d'ondes ; CLOUD, le nuage ; les autres, la note.

#ifndef MODELE_TYPE_H
#define MODELE_TYPE_H

#include "coeur/sample.h"
#include "labo.h"
#include "modele/son.h"

// Les mots d'un type : celui du rail et de la grille (« KIT »), celui de sa case
// (« Kit »), le nom de sa page dans SYNTH (« synth_kit »), et l'étiquette de
// l'écran du haut à la place de SAMPLE (« KIT », « LOOP », « WAVE », « PLUCK »… ; NULL
// pour NOTE : SAMPLE reste). Dans EXPORT, qui dit ce qui sort, PLUCK et PAD redeviennent
// SAMPLE (type_sort_en_sample).
const char *type_mot(int type);
const char *type_nom(int type);
const char *type_page(int type);
const char *type_etiquette(int type);
bool type_sort_en_sample(int type);

// Le type d'un son, que R_TYPE le dise ou non : son_lire(s, R_TYPE). Une source
// d'oscillateurs : TYPE_NOTE.
int type_de(const son_t *s);
// Ce qu'un son vaut sans qu'on le lui ait dit, d'après ce qu'il règle : des
// tranches aux attaques, KIT ; des parts égales et un tempo, LOOP ; une table
// d'ondes, WAVE ; des grains, CLOUD ; sinon NOTE. (Le tempo est celui de la
// prise gardée : il ne compte que si elle est celle de ce son.)
int type_deduire(const son_t *s);
// Le son dit lui-même son type (on l'a choisi, et ce n'est pas celui qu'il aurait
// de toute façon) : la recette et le fichier le gardent.
bool type_choisi(const son_t *s);

// Changer le type du son en cours : par le chemin du modèle (une ligne de
// l'historique, « EDITED »), le sample se recuit, rien d'autre ne change. Tous
// les types, livrés ou non : à qui appelle de le demander (type_livre). Faux :
// c'était déjà celui-là.
bool type_changer(int type);

// Un type est livré quand sa page a un dessin (NOTE l'est toujours : la page de
// REC la tient d'ici la sienne). L'interface le dit au démarrage ; sans elle,
// NOTE seul.
bool type_livre(int type);
void type_livres_poser(uint32_t masque);    // un bit par type
int type_dernier_livre(void);
// Ce que la case TYPE fait d'une valeur demandée : le type livré le plus proche
// dans le sens où l'on va ; « avant » s'il n'y en a pas.
int type_offert(int avant, int voulu);

// Ce que les tranches et le nuage valent pour ce son, le type compris : un KIT
// que SLICES ne coupe pas se coupe à ses attaques, une LOOP en parts égales ; un
// CLOUD que MODE lit d'un trait se lit par grains, une WAVE en table d'ondes.
int type_tranches(const son_t *s);          // SLICE_…
int type_lecture(const son_t *s);           // CLOUD_STRAIGHT, CLOUD_GRAINS, CLOUD_TABLE

// ---------------------------------------------------------------------------
// Le détail des types : ce qu'un son garde pour eux et qui n'est pas un réglage
// (detail_types_t, son.h). Il est au son en cours ; l'historique ne le défait
// pas. La recette 4 le garde, la carte le pose en rouvrant le son.

// Le lire ; l'écrire : type_detail_ecrire rend de quoi le changer sur place,
// puis type_detail_change() (le son est « EDITED », le sample se recuit).
const detail_types_t *type_detail(void);
detail_types_t *type_detail_ecrire(void);
void type_detail_change(void);
// Tout à zéro (une prise neuve, un son sans détail), ou celui d'un fichier.
void type_detail_poser(const detail_types_t *d);    // NULL : vide
bool type_detail_vide(const detail_types_t *d);

// ---------------------------------------------------------------------------
// Les accroches du modèle (modele/cuire_<type>.c)

// La cuisson. Le socle (prise_cuite.c) a cuit la prise comme le sampler le fait
// pour ce type : la note (sa tête, sa boucle cousue), ses tranches, ou une zone
// par prise. cuire_<type> reçoit ce sample et le retouche sur place, ou le
// refait : ses zones (leurs échantillons peuvent être à lui : ils doivent vivre
// jusqu'à la cuisson suivante), sa table (cycle, nb_cycles), et les bords des
// tranches s'il coupe autrement. Un sample que le lecteur refuserait
// (sample_valide) est jeté : celui du socle joue.
//
// Elle ne dépend que de la prise et des réglages : les mêmes redonnent les
// mêmes échantillons, à l'octet. Ce qui est long ne se fait pas ici : par
// étapes, ailleurs, puis prise_recuire() (prise_cuite.h) quand c'est prêt.
//
// Appelée quand le son arrive (id : R_AUCUN) et à chaque réglage qui recuit
// (REC, les tranches, les prises, R_TYPE, les blocs des types). Quand
// c->son == son(), elle peut entraîner d'autres réglages par son_regler (le
// coup choisi qui change montre ses réglages) : ils sont du même geste, et ne
// relancent pas de cuisson.
typedef struct
{
    const son_t *son;           // le son qu'on cuit
    int id;                     // le réglage qui vient de changer ; R_AUCUN : le son arrive
    const int16_t *prise;       // la prise gardée, intacte, à prise_freq()
    uint32_t trames;
    const int16_t *jouee;       // ce que lisent les zones du socle : la prise dans le sens où on la joue, sa boucle cousue
    bool envers;                // jouee[i] est prise[trames − 1 − i] (REVERSE)
    sample_t *sample;           // ce que le socle a cuit : à retoucher, ou à refaire
    uint32_t *bords;            // les tranches du socle, en trames de la prise : bords[0] … bords[n] (TRANCHES_MAX + 1 places)
    int *nb_tranches;           // n ; 0 : pas de tranches
} cuisson_t;

void cuire_note(cuisson_t *c);
void cuire_kit(cuisson_t *c);
void cuire_loop(cuisson_t *c);
void cuire_wave(cuisson_t *c);
void cuire_pluck(cuisson_t *c);
void cuire_talk(cuisson_t *c);
void cuire_cloud(cuisson_t *c);
void cuire_pad(cuisson_t *c);
void cuire_tape(cuisson_t *c);
// Celle du type de c->son (prise_cuite.c l'appelle, et lui seul).
void type_cuire(cuisson_t *c);

// Ce qu'un type calcule encore par étapes pour le son en cours (la corde de PLUCK, la table de
// WAVE sur la DS, la nappe que MAKE étire) : le finir d'un trait et le donner au synthé ; et ce
// qu'il garde avec le son (la phrase à plat de TALK) : le poser. À appeler avant de lire ce qui
// part sur la carte ; rien en route, rien ne se fait. (Sous X tenu non plus : ce serait le départ.)
void type_finir(void);
// Où il en est : 0 à 100 ; −1 : rien en route.
int type_avance(void);
// Le faire avancer : une fois par image (ui_tache), quelle que soit la page.
void type_avancer(void);
// Ce réglage change ce qui est cuit. (La vitesse d'une bande, la place dans une table se
// jouent : les recuire coûterait des millisecondes à chaque cran.)
bool type_recuit(const son_t *s, int id);

// Le nuage. « bloc » arrive avec les réglages du nuage de la prise (l'octet k :
// R_CLOUD_MODE + k), d'un trait ou non ; nuage_<type> y écrit ce que le type en
// fait (source/coeur/grain.h nomme chaque octet). Au retour, un bloc lu d'un
// trait (G_LECTURE à LECTURE_TRAIT) devient des zéros partout. Appelée par
// son_nuage : le moteur, la carte (« GRAI ») et le rendu lisent tous ce bloc-là.
void nuage_note(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_kit(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_loop(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_wave(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_pluck(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_talk(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_cloud(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_pad(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
void nuage_tape(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);
// Celui du type de s (son_nuage l'appelle, et lui seul).
void type_nuage(const son_t *s, uint8_t bloc[GRAIN_OCTETS]);

#endif
