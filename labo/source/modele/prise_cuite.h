// TakoTakt Lab : la prise gardée, et le sample qu'on en cuit (fiche L20).
//
// Une prise gardée (KEEP) vit ici, telle que le micro l'a donnée : c'est elle
// que le fichier .son garde (« PRIS »), et rien ne l'abîme. Les réglages de REC
// (START, END, ROOT, FINE, REVERSE, LOOP, LOOP AT, XFADE) disent quoi en
// jouer ; ils se cuisent en un sample que lit le cœur : une tête puis une
// boucle, vers l'avant.
//
// La cuisson ne dépend que de la prise et de ces réglages : les mêmes redonnent
// les mêmes échantillons, à l'octet. Un son rouvert joue donc le sien.
//
// Ce que veulent dire les réglages :
//  - les places (START, END, LOOP AT) sont celles de la prise, au centième de
//    seconde, telle qu'elle est dessinée, REVERSE ou non ;
//  - à l'endroit, on lit de START à END, puis de LOOP AT à END ;
//  - à l'envers, de END à START, puis de LOOP AT à START : « la fin » que
//    XFADE fond dans LOOP AT est alors du côté de START ;
//  - LOOP Ping : de LOOP AT au bout, et retour. Il n'y a pas de couture à
//    fondre : XFADE n'y fait rien ;
//  - LOOP AT se cale tout seul à 10 ms près, là où la boucle se referme en
//    phase : un centième de seconde est plus long qu'une période.

//
// Un son peut garder plusieurs prises (fiche E23, « Les prises d'un son ») et
// couper celle qu'on règle en tranches (« Les tranches ») : le sample cuit a alors
// une zone par prise, ou par tranche.

#ifndef PRISE_CUITE_H
#define PRISE_CUITE_H

#include "coeur/sample.h"
#include "labo.h"
#include "modele/prise.h"
#include "modele/son.h"

// La prise gardée est toujours à prise_freq(), sur chaque machine : qui la lit
// n'a pas à se demander d'où elle vient. Un fichier fait à l'autre fréquence
// change de fréquence en entrant (prise_a_lire, prise_lue).
//
// Sa mémoire : sur la DS, deux tampons fixes à la plus longue prise. Sur une
// machine forte, réservée à la taille de chaque prise et rendue quand une autre
// la remplace : 2 octets par trame pour elle, 4 pour la copie que lit le synthé
// (et le retour de LOOP Ping). 60 s : 3,9 Mo et 7,9 Mo.

// La plus longue prise gardée, en trames : prise_secondes_max(), comme END et la
// recette. (Une prise à START Sound peut avoir un quart de seconde de plus : on
// perd son début, qui est du silence. prise_trames_max(), lui, le compte.)
uint32_t prise_gardee_max(void);
// La plus courte : deux centièmes de seconde.
uint32_t prise_gardee_min(void);
// Celles de la DS, et la taille de ses tampons.
#define GARDEE_MAX (PRISE_SECONDES * PRISE_FREQ)
#define GARDEE_MIN (2 * PRISE_FREQ / 100)

// KEEP. Copie la prise ici, et écrit dans s, que l'appelant a préparé
// (son_init, son_nommer…), la source et les réglages de REC proposés : le
// silence coupé, la note, et, si la prise en a une, la boucle. Reste à
// l'appelant à charger s (son_charger) : la prise d'avant s'entend jusque-là.
// Faux, et rien n'a changé : la prise est trop courte, ou la mémoire manque.
//
// Seuls les réglages de REC (R_REC_START à R_REC_XFADE) sont écrits. Le nuage
// (R_CLOUD_…) et les tranches (R_SLICE_…, R_TAKES_…) restent ceux de s, donc à
// l'appelant : KEEP prépare un son neuf (son_init), où ils sont à leur départ.
// Une prise neuve n'a pas de tempo (prise_tempo).
bool prise_garder(const prise_t *p, son_t *s);
// Après prise_garder, pour un fichier : une boucle qui n'en garderait pas la moitié
// (la première note d'une phrase, d'un break accordé) ne s'allume pas, et END reste
// au bout. Allumer LOOP y mène quand même.
void prise_garder_entiere(son_t *s);

// Une prise neuve faite ailleurs qu'au micro, à prise_freq() (un fichier
// importé) : où l'écrire, pour nb trames ; puis prise_posee(nb) et charger un
// son dont la source est la prise et prise_trames vaut nb. NULL, et rien n'a
// changé : plus longue que prise_gardee_max(), ou la mémoire manque. Sur la DS,
// c'est la place de la prise gardée : celle d'avant est perdue dès la première
// trame. Ailleurs, elle reste jusqu'à prise_posee.
int16_t *prise_neuve(uint32_t nb);
void prise_posee(uint32_t nb);
// Plus aucune prise, et toute leur mémoire rendue : on quitte le Lab pour l'autre ROM
// (ui/tako.c), et elle ne tenait pas à côté. Le son en cours n'en joue déjà plus.
void prises_rendre(void);
// Les échantillons gardés, à retoucher sur place (puis prise_posee, la même
// longueur) ; sur la DS, GARDEE_MAX trames.
int16_t *prise_place(void);

// Une prise relue de la carte, à sa fréquence à elle (16 364 ou 32 728 Hz) : où
// lire ses trames, puis prise_lue(les mêmes) la met à prise_freq() et la pose.
// prise_lue(0, 0) : la lecture a échoué, il n'y a plus de prise. La prise
// d'avant est perdue (sur la DS, dès la première trame lue) : vérifier le
// fichier d'abord (fson_verifier). À 32 kHz sur la DS, elle perd ce qui est
// au-dessus de 7 kHz.
uint32_t prise_trames_ici(uint32_t trames, uint32_t frequence);    // ce qu'elle fera à prise_freq()
int16_t *prise_a_lire(uint32_t trames, uint32_t frequence);        // NULL : comme prise_neuve
void prise_lue(uint32_t trames, uint32_t frequence);
// La même pour l'écrire : ses échantillons, leur nombre et leur fréquence.
// Une prise venue d'un fichier à 16 kHz, que rien n'a retouchée, en ressort à
// l'octet, à 16 kHz : une DS la rouvre. Vaut jusqu'à la prise suivante.
const int16_t *prise_a_ecrire(uint32_t *trames, uint32_t *frequence);

// Un outil a récrit la prise gardée du son en cours (TOOLS : étirer, transposer,
// caler, nettoyer) : elle devient ces nb trames, à prise_freq(), recopiées. Leur
// nombre peut changer ; START, END et LOOP AT restent où ils sont, ramenés dans
// la nouvelle longueur s'il le faut ; ROOT, FINE, le nuage et le tempo ne bougent
// pas (à l'outil de les reposer). prise_version avance, le son se recuit, il est
// « EDITED ». Faux, et rien n'a changé : le son en cours ne joue pas la prise
// gardée, moins de prise_gardee_min() ou plus de prise_gardee_max() trames, ou
// la mémoire manque.
//
// L'historique n'en sait rien : le geste d'avant y porte l'ancienne longueur. À
// l'outil d'y noter la prise d'avant.
bool prise_remplacer(const int16_t *pcm, uint32_t nb);

// Le tempo de la prise gardée, si c'est une boucle : en millièmes de battement
// par minute, et les temps (les noires) qu'elle dure. Écrit avec elle dans le
// fichier (« TEMP »), relu à l'ouverture ; une prise neuve l'oublie,
// prise_remplacer le garde. 0 : aucun ; hors de ce que le fichier sait dire
// (FSON_TEMPO_MIN à FSON_TEMPO_MAX, 1 à FSON_TEMPS_MAX temps) : aucun non plus.
void prise_tempo_poser(uint32_t milli_bpm, uint16_t temps);
bool prise_tempo(uint32_t *milli_bpm, uint16_t *temps);    // faux, et des zéros : aucun

// Appelée quand les échantillons de la prise gardée viennent de changer (KEEP,
// une prise relue), avant que le son qui la joue soit chargé : l'écran du haut
// les montre d'ailleurs que de la page REC. NULL : personne.
extern void (*prise_changee)(void);

// La prise gardée, telle quelle, à prise_freq() ; NULL et 0 : aucune. Elle
// change de place d'une prise à l'autre : ne pas garder l'adresse.
const int16_t *prise_gardee(uint32_t *nb);
// Elle est bien celle de ce son.
bool prise_de(const son_t *s);
// Change dès que ses échantillons changent : un rendu fait de la prise d'avant ne
// vaut plus (rendu_de), même si l'autre a la même longueur.
uint32_t prise_version(void);
// Son onde : la crête (0 à 255) de chacune de ses PRISE_TRAITS parts, un trait
// tous les deux pixels. Tout à zéro sans prise.
#define PRISE_TRAITS CAPTURE_BARRES
const uint8_t *prise_traits(void);

// Le sample cuit, celui qui joue (et celui qu'enregistre une prise que rien ne
// pousse, avec le patch entier) ; NULL : la source n'est pas une prise. Ses
// échantillons sont ici : ils changent à la prochaine cuisson.
const sample_t *prise_cuite(void);

// Recuire le son en cours : ce qu'un type tire de la prise vient de changer sans
// qu'un réglage l'ait dit (un calcul par étapes est fini, son détail a changé).
// prise_version avance. Sous X tenu, rien : on entend le départ.
void prise_recuire(void);

// La zone de prise_cuite() que montre une page qui n'en montre qu'une : celle de la
// prise choisie ; en tranches, la dernière entendue (la première d'abord). Et ses
// bords dans la prise gardée, en trames. −1 : pas de sample.
int prise_zone(uint32_t *de, uint32_t *a);

// Où en est la dernière note jouée, en trames de la prise gardée ; −1 : rien ne
// joue, une autre prise du son, ou ce que son type en a fait (la table de WAVE, la corde de PLUCK). (Le trait blanc de la planche Synth-Rec, sur l'écran du haut.)
int prise_tete(void);

// ---------------------------------------------------------------------------
// Les tranches (R_SLICE_MODE, R_SLICE_COUNT ; la page SLICE)
//
// La prise choisie, de START à END, coupée à ses attaques (Hits : les COUNT − 1 plus
// fortes, moins s'il y en a moins) ou en parts égales (Equal). Chaque tranche est
// une zone sur sa note, jouée telle quelle, sans boucle : la première sur ROOT, les
// autres à la suite, dans l'ordre où elles sont dessinées ; à l'envers, chacune sur
// sa touche est lue à rebours. Les tranches l'emportent sur les autres prises du
// son : elles se taisent tant que SLICES n'est pas Off.
//
// Retouchées à la main, les coupes ne sont pas des réglages : l'historique ne les
// connaît pas (il ne défait que SLICES et COUNT), la recette les garde. Elles valent
// pour les SLICES et COUNT où elles ont été posées, tant qu'elles tiennent entre
// START et END ; ailleurs, les coupes calculées reviennent, sans que les autres
// soient oubliées.

// Les bords des tranches de ce son, en trames de la prise gardée : bords[0] est
// START, bords[n] END. Rend n (1 : pas de tranches) ; 0 : pas de prise.
int prise_tranches(uint32_t bords[TRANCHES_MAX + 1]);
int prise_tranche_note(int k);                  // la note de la tranche k (de 0)
// Les mêmes bords pour une autre façon de couper (SLICE_HITS, SLICE_EQUAL) en
// « compte » tranches au plus, sans les coupes de la main ni rien changer : pour un
// type qui coupe d'après ses propres réglages (cuire_<type>, modele/type.h).
int prise_decouper(int mode, int compte, uint32_t bords[TRANCHES_MAX + 1]);
// Déplacer la coupe k (1 à n − 1), entre ses voisines ; faux : rien n'a bougé.
bool prise_coupe_poser(int k, uint32_t trame);
// Les poser toutes d'un coup : n tranches, bords[1] à bords[n − 1] (START et END ne
// bougent pas), quel que soit le nombre de celles qui se calculent. Faux : elles ne
// tiennent pas (un centième de seconde au moins entre deux), rien n'a changé.
bool prise_coupes_poser(const uint32_t *bords, int n);
bool prise_coupes_retouchees(void);             // les coupes qui jouent ont été posées à la main
void prise_coupes_oublier(void);                // revenir à celles qui se calculent

// ---------------------------------------------------------------------------
// Les prises d'un son (R_TAKES_LAYOUT ; la page TAKES)
//
// Jusqu'à PRISES_MAX prises. La prise gardée est celle qu'on a choisie : c'est elle
// que règle REC, que coupe SLICE, que récrit prise_remplacer, et elle seule a ses
// réglages dans le son en cours. Les autres dorment ici, chacune avec les siens
// (REC, son tempo, ses coupes retouchées) et ce qui en est cuit.
//
//  - Pitch : chacune une zone à sa note (ROOT, FINE), transposée jusqu'à mi-chemin
//    de ses voisines. Plusieurs d'une même note, ou presque, gardent chacune au moins
//    une touche, dans l'ordre de leur hauteur puis de leur rang : trois A3 jouent
//    l'une jusqu'à G#3, l'autre A3, la dernière à partir de A#3 ;
//  - Kit : chacune sur sa touche, telle quelle : la première sur KIT_NOTE, les autres
//    à la suite. ROOT et FINE n'y font rien.
//
// Choisir, ajouter ou ôter une prise fait repartir l'historique (il ne sait pas
// changer de prise), mais ce qui n'était pas enregistré le reste (« EDITED »).
// prise_garder, prise_posee et prise_lue font un son neuf, à une prise.
//
// La mémoire, par prise qui dort : 2 octets par trame, et autant pour ce qu'on en
// joue si elle boucle ou se lit à l'envers (sinon le synthé lit la prise même). Toutes
// ensemble, elles tiennent dans le poids d'un sample (rendu_poids_max).
#define KIT_NOTE 60

int prises_nb(const son_t *s);      // combien en a ce son ; 0 : sa prise n'est pas ici
int prises_choisie(void);           // son rang, de 0

typedef struct
{
    uint32_t trames;                // ce qu'on en joue, de START à END
    int racine, centiemes;          // ROOT et FINE
    int note;                       // la touche où l'entendre : telle quelle, sauf si une autre de sa note l'a prise
    const uint8_t *traits;          // son onde entière, en PRISE_PETITS crêtes (0 à 255)
} prise_vue_t;
#define PRISE_PETITS 12
bool prises_vue(int i, prise_vue_t *v);     // faux : il n'y en a pas

// Régler celle-ci. Faux : elle n'existe pas, un rendu est en cours, ou X tenu montre
// une autre prise (historique_prise_ailleurs) ; de même pour ajouter et ôter.
bool prises_choisir(int i);
// Ajouter une prise traitée au son en cours, choisie aussitôt, avec le découpage et
// la note que proposerait KEEP. Sinon, rien n'a changé.
enum { PRISE_AJOUTEE, PRISE_COURTE, PRISES_PLEINES, PRISES_LOURDES, PRISES_IMPOSSIBLE };
int prises_ajouter(const prise_t *p);
// Ôter celle qu'on règle ; la suivante est choisie. Faux : c'est la seule.
bool prises_oter(void);

// ---------------------------------------------------------------------------
// La prise « faite » (fiche T00) : ce qu'un type a calculé une fois de la prise et
// qu'il garde (la nappe de PAD, la phrase aplatie de TALK). C'est une prise de plus
// du son, la dernière : elle s'écrit et se relit avec les autres (« PRnn »), compte
// dans PRISES_MAX et dans le poids des prises, mais personne ne la règle ni ne la
// choisit, et les prises d'un instrument ne la comptent pas (prises_nb, TAKES, le
// sample de Pitch et de Kit). Une prise neuve l'oublie.
//
// La poser (recopiée ; celle d'avant s'en va) : faux, et rien n'a changé, sans prise,
// sous X, pendant un rendu, hors de prise_gardee_min() à prise_gardee_max() trames, ou
// si la mémoire manque. Le son est « EDITED » ; reste à recuire (prise_recuire).
// Ses échantillons, à prise_freq() : NULL s'il n'y en a pas ; ils vivent jusqu'à ce
// qu'on la repose, l'ôte, ou change de son, et jusqu'à la cuisson suivante au moins.
bool prise_faite_poser(const int16_t *pcm, uint32_t nb, int type);
const int16_t *prise_faite(uint32_t *nb, int *type);
void prise_faite_oter(void);
// Pour la carte, après prises_lire_fin et type_detail_poser : la dernière prise
// relue est la faite, si le détail des types le dit.
void prise_faite_marquer(void);

// Pour le modèle et la carte. Le poids de ce que cuisent les autres prises.
uint32_t prises_poids_autres(const son_t *s);
// Ce que la recette en garde ; faux : rien à en dire (une prise, ses coupes calculées).
bool prises_detail(const son_t *s, detail_prises_t *d);
const int16_t *prises_a_ecrire(int i, uint32_t *trames, uint32_t *frequence);   // comme prise_a_ecrire
// Relire celles d'un fichier, sans toucher à celles d'ici : prises_lire_debut, pour
// chacune où lire ses trames (NULL : trop longue, ou pas de mémoire), puis
// prises_lire_fin, qui les met à prise_freq() et les pose toutes d'un coup, d'après
// le détail de la recette (en trames d'ici) ; faux, ou prises_lire_oublier : rien n'a
// changé. Reste à l'appelant à charger le son.
void prises_lire_debut(void);
int16_t *prises_lire_place(int i, uint32_t trames, uint32_t frequence);
bool prises_lire_fin(const detail_prises_t *d);
void prises_lire_oublier(void);

#endif
