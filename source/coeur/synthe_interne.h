// TakoTakt DS : ce que partagent synthe.c (contrôle) et rendu.itcm.arm.c (le
// calcul du son, en mode ARM et dans la mémoire rapide ITCM sur la DS).

#ifndef SYNTHE_INTERNE_H
#define SYNTHE_INTERNE_H

#include "batterie.h"
#include "grain.h"
#include "synthe.h"

#define UN_Q24     (1 << 24)
#define ECHO_MAX   32768          // une seconde d'écho au plus
#define ECHO_FONDU 1024           // d'un temps d'écho à l'autre (31 ms), en trames : un multiple de BLOC
#define VOIX_MAX   NB_VOIX_MAX    // les voix qui existent ; le mode en permet moins

// Le processeur au maximum (VOIX_EN_PLUS : l'iPhone) calcule les oscillateurs
// de chaque voix à deux fois la fréquence, puis les ramène à celle de la DS
// par un filtre demi-bande de DECIM_L coefficients (oscillateurs_fins) ; leurs
// sinus lisent une table de 2^SINUS_FIN_BITS points. Rien de cela sur la DS.
#if VOIX_EN_PLUS
#define DECIM_L 95                  // 4 × 23 + 3 : un filtre demi-bande
#define DECIM_M ((DECIM_L - 1) / 2) // son centre
#define SINUS_FIN_BITS 14
#endif
// Sur une machine forte, au processeur maximum, un sample se lit par un sinus
// cardinal fenêtré (lire_fin) : NOYAU_DEMI trames de chaque côté à la racine,
// davantage au-dessus (le noyau s'étire pour couper ce qui se replierait).
// Sa table : NOYAU_PAR points par trame, un seul côté (il est symétrique).
#if MACHINE_FORTE
#define NOYAU_DEMI 16
#define NOYAU_PAR 512
#endif
// Une piste à sample peut s'y lire par grains (grain.h) : un nuage par voix. Tous
// ensemble, au plus GRAINS_SYNTHE grains à la fois : au-delà, chaque nuage
// s'éclaircit (moins de naissances, à intervalles toujours égaux).
#if MACHINE_FORTE && SAMPLES
#define AVEC_GRAINS 1
#define GRAINS_SYNTHE 400
#else
#define AVEC_GRAINS 0
#endif

// Le bégaiement (synthe_begayer), à la sortie : sur une machine forte, et pas dans
// le Lab, qui n'a pas ce geste. BEGAIE_ANNEAU trames sorties gardées (une demi-seconde,
// puissance de 2) ; BEGAIE_FONDU, les trames d'une couture (4 ms, un multiple de BLOC).
#if MACHINE_FORTE && !LABO
#define AVEC_BEGAIEMENT 1
#define BEGAIE_ANNEAU 16384
#define BEGAIE_FONDU 128
#define BEGAIE_MAX (BEGAIE_ANNEAU - BEGAIE_FONDU)
#define BEGAIE_MIN (4 * BEGAIE_FONDU)
#else
#define AVEC_BEGAIEMENT 0
#endif

// L'écho granulaire (synthe_echo_grain) : ce qu'on entend de l'écho, et ce qui y
// retourne, sort d'un nuage qui lit son tampon comme un anneau. Le Lab n'en a pas.
#if AVEC_GRAINS && !LABO
#define AVEC_ECHO_GRAIN 1
#define ECHO_MELE 16384         // le nuage seul ; 0 : l'écho seul
#define ECHO_REPRISE 256        // trames (8 ms) : la couture, quand l'écho gelé se remet à écrire
#else
#define AVEC_ECHO_GRAIN 0
#endif

// En ETAPE_TENUE, le niveau va de UN_Q24 au double : il compte le temps, et s'entend
// plein (env_lue).
enum { ETAPE_ARRET, ETAPE_ATTAQUE, ETAPE_DECLIN, ETAPE_MAINTIEN, ETAPE_RELACHE, ETAPE_TENUE };
enum { VOIX_LIBRE, VOIX_TENUE, VOIX_RELACHEE };
enum { FORME_SCIE, FORME_CARRE, FORME_TRIANGLE, FORME_SINUS, FORME_BRUIT };
enum { FILTRE_BAS, FILTRE_BANDE, FILTRE_HAUT, FILTRE_BAS_24, FILTRE_CREUX };
enum { JEU_POLY, JEU_MONO, JEU_LEGATO };
// LFO_RAMPE monte (LFO_SCIE descend) ; LFO_DERIVE va d'une valeur au hasard à la
// suivante ; LFO_POMPE tombe d'un coup au plus bas et remonte vite, puis se pose (un
// volume qui s'écarte devant le kick).
enum { LFO_TRIANGLE, LFO_CARRE, LFO_SCIE, LFO_HASARD, LFO_SINUS, LFO_RAMPE, LFO_DERIVE, LFO_POMPE, NB_LFO_FORMES };
enum { LFO_PREMIER = 1, LFO_SECOND = 2 };   // cuit_t.lfo_sert
// Où va une voix : au centre, ou d'un côté (unisson étalé en stéréo).
#if SAMPLES
// Ou, pour une voix stéréo (un sample), sa gauche et sa droite, chacune dans
// son tampon, l'une après l'autre.
enum { COTE_CENTRE, COTE_GAUCHE, COTE_DROITE, COTE_STEREO_G, COTE_STEREO_D, NB_COTES };
#define NB_COTES_MONO COTE_STEREO_G

// voix_t.zone : 0 pour les oscillateurs, le rang de la zone + 1, ou un sample
// lu jusqu'au bout.
#define ZONE_FINIE 255
// voix_t.raccord : les blocs qui restent (16 ms en tout) pour passer sans clic
// d'une source à l'autre, ou d'une place du sample à une autre. RACCORD_NEUF :
// l'écart se prend au prochain bloc.
#define RACCORD_NEUF 16
// voix_t.sens : comment la voix lit sa zone, pris à sa note. D'un trait, de sa
// première trame ; d'un trait, de sa dernière (synthe_envers) ; un cycle de sa table
// d'ondes, relu sans fin (LECTURE_TABLE). Une voix en nuage ne le regarde pas.
enum { SENS_ENDROIT, SENS_ENVERS, SENS_TABLE };
// voix_t.cycle : la place dans la table se prend d'un coup au prochain bloc.
#define CYCLE_NEUF (-1)
#else
enum { COTE_CENTRE, COTE_GAUCHE, COTE_DROITE, NB_COTES };
#define NB_COTES_MONO NB_COTES
#endif

#if LABO
// Le rang (voix_t.uni) d'une voix de la pile : 0 à PILE_MAX − 1, puis ses octaves.
enum { RANG_GRAVE = PILE_MAX, RANG_AIGU };
#endif

// La bande du Lab (synthe_bande) : un sens de plus pour une voix lue d'un trait.
// Il n'est pas SENS_ENDROIT : la voix passe donc par source_rare, hors de la mémoire
// rapide, et les autres ne paient rien.
#if LABO && SAMPLES
#define AVEC_BANDE 1
enum { SENS_BANDE = SENS_TABLE + 1 };
#define BANDE_OUVERTE 32767     // le passe-bas de l'usure, grand ouvert : il ne se calcule pas

// La bande d'une piste : ses réglages, puis ce qui avance en jouant.
typedef struct
{
    bool marche;            // les notes d'un trait se lisent comme une bande
    bool doigt;             // le stylet la tient
    uint8_t main;           // BANDE_FREIN, BANDE_RENVERSE, BANDE_DEMI
    uint8_t usure;          // AGE
    int32_t propre;         // SPEED, sur BANDE_UN
    int32_t spin;           // SPIN, en blocs (0 : lancée et arrêtée d'un coup)
    int32_t passe_voulu, souffle;   // l'usure : le passe-bas (Q15), le souffle (sa crête)

    uint32_t bloc;          // les blocs qu'elle a tournés (bande_avancer)
    int32_t vitesse;        // celle qu'on entend, sur BANDE_UN, par-dessus la note
    int32_t reste;          // les blocs qui lui restent pour rejoindre bande_cible()
    int32_t passe;          // le passe-bas entendu : glisse vers passe_voulu
    // Sous le doigt : ce que le stylet a demandé et qui n'est pas encore déroulé,
    // en trames du sample, Q16. « a_venir » y entre en « etale » blocs, le temps
    // d'une image ; « depuis » : les blocs depuis la dernière.
    int64_t manque, a_venir;
    int32_t etale, image, depuis;
} bande_piste_t;

// Ce qu'une voix en garde.
typedef struct
{
    uint32_t bloc;          // celui de sa piste qu'elle a lu en dernier
    int32_t elan;           // de 0 (arrêtée) à UN_Q24 (lancée) : la part de la vitesse de la piste
    int32_t pas;            // son avance à la fin du bloc d'avant, Q16, négative en reculant
    bool neuve;             // elle n'en a pas encore
    bool butee;             // au début de la tête, en reculant : elle passe à la fin de la boucle
    int32_t passe[2][2];    // les états du passe-bas (gauche, droite), Q4
} bande_voix_t;
#else
#define AVEC_BANDE 0
#endif

typedef struct
{
    uint8_t etat;
    uint8_t piste;          // la piste qui joue la note
    uint8_t note;
    uint8_t vel;
    uint8_t uni;            // rang dans l'unisson de la note
    uint8_t cote;
    uint8_t coupee;         // éteinte par le garde-fou : silence en un bloc
#if SAMPLES
    int8_t nuage_place;     // la place de sa note, dans le nuage ou la table (−1 : celle du bloc)
#endif
    uint32_t age;
    int32_t hauteur;        // demi-tons × 256 (glisse comprise)
    int32_t cible;
    int32_t ecart;          // désaccord de l'unisson, demi-tons × 256
    uint32_t ph1, ph2, ph3; // phases des oscillateurs et du sous-oscillateur
    int32_t ic1, ic2;       // états du filtre
    int32_t env_a, env_f, env_h;    // niveaux des enveloppes (volume, filtre, hauteur), Q24 : lus par env_lue
    uint8_t etape_a, etape_f, etape_h;
#if SAMPLES
    uint8_t sens;           // SENS_… (rangé ici, il ne prend rien à la mémoire rapide)
#endif
    int32_t gain;           // gain du bloc précédent, Q15
    int32_t indice;         // indice de FM du bloc précédent
    uint32_t bruit;
    // Les hauteurs des oscillateurs au bloc précédent (INT32_MIN : aucune)
    // et leurs avances de phase (et 2^48 / avance) : gardées tant qu'elles
    // ne bougent pas.
    int32_t h1, h2;
    uint32_t inc1, inv1, inc2, inv2;
#if LABO
    // La pile : combien elles étaient au départ de la note (0 : une voix sans
    // pile), sa place de −256 (le bord gauche, la plus basse) à 256, et les deux
    // phases de sa dérive.
    uint8_t pile_nb;
    int16_t place;
    uint32_t derive[2], derive_pas[2], derive_depart[2];
    // La boucle fermée : ce qui manque à chaque oscillateur (1, 2, sub) pour un
    // tour entier, réparti sur ses blocs (tour_q par bloc, et tour_r blocs qui
    // en ont un de plus, comptés par tour_a) ; l'avance de phase du sub.
    int32_t tour_q[3], tour_r[3], tour_a[3];
    uint32_t inc3;
#endif
#if VOIX_EN_PLUS
    int32_t decim[DECIM_L - 1];     // le calcul fin : ce que le filtre demi-bande garde du bloc d'avant
#endif
#if SAMPLES
    // La lecture d'un sample : 44 octets de mémoire rapide par voix.
    uint8_t zone;           // 0 : les oscillateurs ; sinon voir ZONE_FINIE
    uint8_t stereo;         // elle sort par COTE_STEREO_G et _D, jusqu'à ce qu'elle se libère
    uint8_t raccord;        // voir RACCORD_NEUF
    uint32_t pos, frac;     // la place dans la zone : la trame (à l'envers, comptée depuis la fin ; dans
                            // une table, celle du cycle), et sa fraction en Q16
    uint32_t pas;           // l'avance par trame du son, Q16 (0 : à calculer)
    int32_t fin_g, fin_d;   // ce que la source a donné en dernier
    int32_t saut_g, saut_d; // l'écart que le raccord résorbe, Q8
    int32_t ic1_d, ic2_d;   // les états du filtre à droite
    int32_t cycle;          // une table d'ondes : le cycle entendu, Q16, entre deux voisins ; ou CYCLE_NEUF
#endif
#if AVEC_GRAINS
    uint8_t nuage;          // elle lit sa zone par grains (S.nuages, à son rang)
    uint8_t nuage_entre;    // elle rejoint celui de sa piste : un grain tout de suite
#endif
} voix_t;

// Ce que le rendu lit d'un patch, recalculé à chaque changement de réglage.
typedef struct
{
    uint8_t forme1, forme2, filtre, jeu, lfo_forme, mode, unisson;
    int32_t ecart2;         // écart de l'oscillateur 2, demi-tons × 256
    int32_t m1, m2;         // mélange, sur 128
    int32_t bruit;          // son niveau, sur 32 768
    int32_t bruit_env;      // la part de ce niveau qui suit l'enveloppe du filtre, sur 32 768
    int32_t largeur;        // rapport cyclique du carré, Q16
    int32_t coupure;        // demi-tons × 256
    int32_t k;              // amortissement du filtre (1/Q), Q16
    int32_t env_filtre;     // demi-tons × 256 pour une enveloppe pleine
    int32_t env_mod;        // enveloppe pleine → hauteur (demi-tons × 256) ou indice
    int32_t fm;             // indice de FM sans l'enveloppe
    int32_t sub;            // niveau du sous-oscillateur, sur 128
    int32_t ecart_uni;      // désaccord le plus large de l'unisson, demi-tons × 256
    int32_t stereo;         // étalement de l'unisson, sur 128
    int32_t gain_uni;       // gain d'une voix de l'unisson, sur 128
    int32_t suivi;          // part du suivi de clavier, sur 128
    int32_t vel, vel_f, vel_h;      // sensibilité à la vélocité du volume, du filtre, de la hauteur, 0-127
    int32_t sat;            // gain avant la saturation, ×256 (0 : aucune)
    uint8_t sat_sorte;      // SATUR_…
    uint8_t sub_sorte;      // SUB_…
    uint8_t phase;          // 1 : les ondes d'une note partent ensemble
    uint8_t timbre;         // ce que mène la quatrième case des LFO : TIMBRE_…
    int32_t lofi;           // la marche du lo-fi, sur 32 768 (0 : aucun)
    int32_t lofi_inv;       // 2^16 / elle
    int32_t lofi_tient;     // les trames que tient chaque valeur
    int32_t derive;         // désaccord au hasard d'une note, au plus, demi-tons × 256
    int32_t fa, fd, fr, fs, ft; // enveloppe du filtre : pas, coefficients, maintien, pas de la tenue (0 : aucune)
    int32_t aa, ad, ar, as, at; // enveloppe de l'ampli
    int32_t ha, hd, hr, hs, ht; // enveloppe de la hauteur
    int32_t fc, ac, hc;     // leurs courbes, −64 à 63 (0 : aucune)
    int32_t glisse;         // coefficient Q24 (0 : aucune)
    uint32_t lfo_pas;       // avance de phase du LFO par bloc
    int32_t lfo_hauteur, lfo_filtre, lfo_largeur;
    int32_t tremolo;        // part du LFO sur le volume, Q15
    int32_t lfo_indice, lfo_pano;   // selon « timbre », à la place de la largeur
    int32_t lfo_fondu;      // le pas de son fondu d'entrée, Q24 (0 : aucun, il ne repart pas des notes)
    uint8_t lfo_sert;       // LFO_PREMIER, LFO_SECOND : ceux qui poussent quelque chose
    // Le second
    uint8_t lfo2_forme;
    uint32_t lfo2_pas;
    int32_t lfo2_hauteur, lfo2_filtre, lfo2_largeur, tremolo2, lfo2_indice, lfo2_pano, lfo2_fondu;
    int32_t volume;         // Q15
    int32_t pan;            // la place, −128 (à gauche) à 128
    int32_t pan_g, pan_d;   // sur 128 (LFO compris)
    int32_t echo;           // envoi, sur 128
#if LABO
    // La pile : ses voix (0 : aucune pile), l'écart de ses bords (demi-tons ×
    // 256), sa dérive (demi-tons × 4096), sa largeur et ses octaves (sur 32 768).
    uint8_t pile, pile_phase;
    int32_t pile_ecart, pile_derive, pile_largeur, pile_grave, pile_aigu;
#endif
} cuit_t;

typedef struct
{
    patch_t patch;
    cuit_t c;
    uint32_t lfo_phase;
    int32_t lfo;            // valeur du LFO pour ce bloc, Q15
    int32_t lfo_tenu;       // valeur tirée du LFO « hasard » ; de la « dérive », celle où il va
    int32_t lfo_quitte;     // de la « dérive » : celle d'où il vient
    uint32_t lfo_hasard;
    int32_t lfo_monte;      // son fondu d'entrée, de 0 à UN_Q24
    // Le second LFO, le même
    uint32_t lfo2_phase;
    int32_t lfo2, lfo2_tenu, lfo2_quitte;
    uint32_t lfo2_hasard;
    int32_t lfo2_monte;
    // Ce que les deux poussent dans ce bloc, pour toutes les voix de la piste : la
    // hauteur et le filtre (demi-tons × 256), la largeur (Q16), l'indice de FM, et ce
    // qu'il reste du volume (Q15)
    int32_t m_hauteur, m_filtre, m_largeur, m_indice, m_volume;
    int32_t derniere;       // hauteur de la dernière note (glisse en poly)
    int32_t volume;         // le volume entendu, Q15 : glisse vers c.volume
#if LABO
    pile_t pile_reglee;     // voix = 0 : aucune
    decalage_t decalage;
    // Entendus dans ce bloc (et la largeur, dans le précédent) : ils glissent
    // vers ceux de c.
    int32_t pile_largeur, pile_largeur_avant, pile_grave, pile_aigu;
    uint32_t lfo_depart, lfo_hasard_depart;     // les LFO au début de la boucle fermée
    uint32_t lfo2_depart, lfo2_hasard_depart;
    int32_t lfo_tenu_depart, lfo_quitte_depart, lfo2_tenu_depart, lfo2_quitte_depart;   // et ce qu'ils tenaient
#endif
    int32_t mix[NB_COTES][3];   // gauche, droite, écho entendus, sur 16 384 : glissent vers mix_cible() << 7
    uint8_t pile[8];        // notes tenues, la dernière jouée à la fin (lue en mono et en legato)
    uint8_t nb_pile;
#if SAMPLES
    sample_t sample;        // nb_zones à 0 : les oscillateurs
    int32_t etale, etale_avant;     // l'étalement de l'unisson entendu dans ce bloc et le précédent, sur 16 384
    uint8_t grain[GRAIN_OCTETS];    // le bloc de son nuage, borné (la DS y lit la place dans une table)
    uint8_t envers;         // synthe_envers : 0 à l'endroit, 1 à l'envers, 2 un pas sur deux
    // De la piste elle-même, même sous un seul instrument (son_de).
    uint8_t envers_tour;    // un pas sur deux : le sens de sa dernière note
    int8_t geste_place, geste_taille, geste_gel;    // synthe_grain_geste
    int8_t place_suivante;                          // synthe_grain_place
#endif
#if AVEC_GRAINS
    sample_t sample2;               // nb_zones à 0 : aucun
    uint32_t boucle_trames;         // synthe_grain_boucle
    int boucle_pas;
    // De la piste elle-même, elles aussi.
    int8_t tete_place;      // un seul nuage pour la piste : sa place, donnée par la dernière note qui en avait une
    grain_tete_t tete;      // et sa tête, que ses voix se partagent
#endif
} piste_synthe_t;

typedef struct
{
    voix_t *voix;           // VOIX_MAX voix, en mémoire rapide (synthe.c)
    piste_synthe_t pistes[NB_PISTES];
    uint32_t horloge;       // âge des voix
    bool solo;              // un seul instrument : le son de la piste 0
    uint8_t proc;           // le processeur : PROC_LEGER, PROC_NORMAL ou PROC_MAX
    int32_t voix_limite;    // le garde-fou du processeur
    bool garde_fou_passe;   // il ne juge pas la demi-seconde en cours
    int32_t lfo_trames;     // le tempo des LFO calés : les trames d'un pas
#if LABO
    int32_t boucle;         // la boucle fermée, en blocs (0 : aucune)
    int32_t boucle_pos;     // le bloc de la boucle qui vient
    bool boucle_debut;      // celui qui se calcule est le premier
    int32_t (*boucle_hauteur)(int piste, int blocs);
#endif

    // L'écho, une trame par mot : la gauche dans les 16 bits du bas, la
    // droite dans ceux du haut (un seul accès à la mémoire par trame).
    uint32_t echo[ECHO_MAX];
    int32_t echo_pos, echo_long, echo_retour, echo_niveau;
    int32_t echo_entendu;   // le temps qu'on entend : rejoint echo_long par un fondu
    int32_t echo_quitte, echo_fondu;    // pendant un fondu : le temps qu'on quitte, les trames qui restent
    int32_t echo_retour_q, echo_niveau_q;   // entendus, sur 32 768 : glissent vers retour << 8, niveau << 8
    bool sonne[NB_PISTES][NB_COTES];        // au bloc d'avant : une voix de la piste, de ce côté
    int32_t echo_lp_g, echo_lp_d;
    int32_t volume;         // gain général, Q8
    int32_t gain_sortie;    // celui qu'on entend, sur 32 768 : glisse vers volume << 7
    int32_t dc_xg, dc_xd, dc_yg, dc_yd;     // le passe-haut de sortie (5 Hz), y en Q4

    // Pour les niveaux de l'écran
    int32_t crete_g, crete_d;
    // La sortie casque (casque_t)
    uint8_t casque;
    // Sortie « son + clic »
    int32_t clic_debut;     // trame du bloc où part la prochaine impulsion (-1 : aucune)
    int32_t clic_prochain;  // son niveau
    int32_t clic_reste, clic_niveau;
    // Trames de suite où l'écho n'a rien écrit d'audible : à ECHO_MAX, tout son
    // tampon est muet, et un bloc sans voix n'a rien à calculer.
    int32_t echo_calme;
    // Le son joué ailleurs (synthe_muet) : rien ne se calcule.
    bool muet;

    // La batterie : la frappe en cours de chaque fût, son calculé ou sample, finie
    // quand bat_pos ≥ bat_long. (La longueur du son calculé : FUTS.modele_long.)
    int16_t bat_son[NB_FUTS][BATTERIE_MAX];
    int32_t bat_long[NB_FUTS];
    int32_t bat_pos[NB_FUTS];
    int32_t bat_gain[NB_FUTS];      // de la frappe : vélocité × volume, sur 128
    int32_t bat_debut[NB_FUTS];     // trame du prochain bloc où elle part
    int32_t bat_volume[NB_FUTS];    // du fût, sur 256
    int32_t bat_echo[NB_FUTS];      // envoi vers l'écho, sur 128
    int32_t bat_envoi[NB_FUTS];     // celui de la frappe en cours (pris à la frappe)
    int32_t kit_gain, kit_envoi;    // toute la batterie, sur 4096 (pris à la frappe)
    uint8_t bat_reglages[NB_FUTS][NB_SONS_FUT];     // ceux du son calculé
    uint8_t bat_modele[NB_FUTS];                    // et son modèle
#if SAMPLES
    bool stereo_sonne;      // au bloc d'avant : une voix stéréo
    bool sample_stereo;     // une piste a un sample stéréo : l'étalement (etale) se suit
#endif
#if AVEC_GRAINS
    // Les nuages, un par voix ; le temps du projet, en pas : au début du bloc qui
    // se calcule, et du suivant ; leur hasard, et les nuages qu'il a fait partir.
    grain_temps_t grain_temps;
    double grain_suivant;
    uint32_t grain_graine, grain_partis;
    int nb_nuages;          // ceux qui sonnent dans ce bloc
    grain_nuage_t nuages[VOIX_MAX];
#endif
#if AVEC_BEGAIEMENT
    // Le bégaiement (begayer) : ce qui est sorti en dernier, et la boucle prise dedans.
    struct
    {
        int32_t voulu;          // ce que demande synthe_begayer ; 0 : rien
        int32_t longueur, pris; // la boucle qu'on entend, et les trames gardées pour elle
        int32_t pos;
        int32_t fondu;          // les trames qui restent du passage à la boucle, ou de son départ
        bool tient;
        uint32_t ecrites;
        int16_t anneau[BEGAIE_ANNEAU * 2];
        int16_t boucle[BEGAIE_ANNEAU * 2];      // BEGAIE_FONDU trames d'avant elle, puis elle
    } begaie;
#endif
#if AVEC_ECHO_GRAIN
    // L'écho granulaire (echo_en_nuage) : ses réglages, puis ce qui avance en jouant.
    struct
    {
        bool marche;            // un des quatre octets demande un nuage
        uint8_t bloc[GRAIN_OCTETS];
        int32_t mele;           // la part du nuage qu'on entend, sur ECHO_MELE : glisse vers tout ou rien
        bool neuf;              // le nuage repart de rien au prochain bloc
        bool gele;              // le tampon ne s'écrit plus, son présent est arrêté
        int64_t ecrites;        // les trames de l'anneau, congrues à echo_pos
        int reprise;            // les trames de couture qui restent
        int16_t avant[2 * ECHO_REPRISE];    // d'où elle part : la fin du tampon, à rebours
        grain_nuage_t nuage;
    } eg;
#endif
#if AVEC_BANDE
    // Tout au bout : rien d'autre ne change de place (ce que lit la mémoire rapide
    // s'adresse d'ici), et la photo de labo_son (labo/source/moteur/moteur.c) les prend.
    bande_piste_t bande[NB_PISTES];
    bande_voix_t bande_voix[VOIX_MAX];
#endif
} synthe_t;

extern synthe_t S;

#if LABO
// La voix à rendre quand elles ne tiennent pas toutes et qu'une pile sonne :
// dans la note qui en tient le plus (« combien »), la moins utile. NULL :
// aucune pile, la règle de TakoTakt DS (la plus ancienne).
voix_t *pile_victime(int *combien);
// Une avance de phase par bloc, au tour entier le plus proche dans la boucle.
uint32_t boucle_tour(uint32_t pas, int blocs);
#endif

// Le son d'une piste : le sien, ou celui de la piste 0 pour un seul instrument.
static inline piste_synthe_t *son_de(int piste)
{
    return &S.pistes[S.solo ? 0 : piste];
}

// Où va le son d'une piste par un côté, sur 128 : à gauche et à droite (le
// pano, l'étalement de l'unisson), et à l'écho.
static inline void mix_cible(const cuit_t *c, int cote, int32_t cible[3])
{
    int32_t pg = c->pan_g, pd = c->pan_d;
#if SAMPLES
    // Une moitié de voix stéréo : tout d'un côté (rendre_voix a déjà étalé
    // l'unisson), et la moitié de l'envoi à l'écho, qui est en mono. (Étalée,
    // la voix y perd ce qu'elle a perdu de son autre côté.)
    if (cote >= COTE_STEREO_G)
    {
        cible[0] = cote == COTE_STEREO_G ? pg : 0;
        cible[1] = cote == COTE_STEREO_D ? pd : 0;
        cible[2] = (c->echo + (cote == COTE_STEREO_G)) >> 1;
        return;
    }
#endif
    if (cote == COTE_GAUCHE)
        pd = (pd * (128 - c->stereo)) >> 7;
    else if (cote == COTE_DROITE)
        pg = (pg * (128 - c->stereo)) >> 7;
    cible[0] = pg;
    cible[1] = pd;
    cible[2] = c->echo;
}

// Ce qu'on entend d'un côté, mis d'un coup à sa valeur : personne ne
// l'entendait, ou le son entier vient de changer.
static inline void mix_figer(piste_synthe_t *ps, int cote)
{
    int32_t cible[3];
    mix_cible(&ps->c, cote, cible);
    for (int k = 0; k < 3; k++)
        ps->mix[cote][k] = cible[k] << 7;
}

// Le niveau qu'on entend d'une enveloppe : plein pendant sa tenue, puis sa courbe
// (e + c × e × (1 − e) : ronde, elle garde du corps avant de tomber ; sèche, elle
// tombe d'abord ; ses deux bouts ne bougent pas).
static inline int32_t env_lue(int32_t n, int32_t courbe)
{
    if (n > UN_Q24)
        n = UN_Q24;
    if (courbe)
    {
        int32_t e = n >> 9;
        n += ((e * (32768 - e)) >> 15) * courbe * 8;
    }
    return n;
}

// Les voix que permettent le processeur et le mode (un son par piste, ou
// un seul instrument) ; au maximum, toutes celles qui existent.
static inline int voix_du_mode(void)
{
    if (S.proc == PROC_LEGER)
        return S.solo ? NB_VOIX_LEGER_SOLO : NB_VOIX_LEGER;
#if LABO
    return NB_VOIX_MAX;     // une pile de sept voix sur trois notes en prend 21
#else
#if VOIX_EN_PLUS
    if (S.proc == PROC_MAX)
        return NB_VOIX_MAX;
#endif
    return S.solo ? NB_VOIX_SOLO : NB_VOIX;
#endif
}

// Les voix que le mode et le garde-fou permettent.
static inline int voix_permises(void)
{
    int n = voix_du_mode();
    return S.voix_limite < n ? S.voix_limite : n;
}

// Cette voix lit un sample (ou en a lu un jusqu'au bout), pas ses oscillateurs.
static inline bool lit_un_sample(const voix_t *v)
{
#if SAMPLES
    return v->zone != 0;
#else
    (void)v;
    return false;
#endif
}

// Ce qu'elle joue doit quelque chose à un sample : elle en lit un, elle est
// restée stéréo, ou elle se raccorde.
static inline bool voix_a_sample(const voix_t *v)
{
#if SAMPLES
    return v->zone | v->stereo | v->raccord;
#else
    (void)v;
    return false;
#endif
}

#if SAMPLES
// Plus rien d'un sample dans une voix qui se tait.
static inline void oublier_source(voix_t *v)
{
    v->zone = v->stereo = v->raccord = 0;
    v->fin_g = v->fin_d = 0;
    v->ic1_d = v->ic2_d = 0;
#if AVEC_GRAINS
    v->nuage = 0;
#endif
}
#endif

#if SAMPLES
// Le dernier cycle de la table d'un sample, comme voix_t.cycle.
static inline int32_t cycle_dernier(const sample_t *s)
{
    return (int32_t)(s->nb_cycles - 1) << 16;
}
#endif

#if AVEC_BANDE
// La bande que lit une voix : celle de sa piste, ou de l'instrument unique.
static inline bande_piste_t *bande_de(const voix_t *v)
{
    return &S.bande[S.solo ? 0 : v->piste];
}

static inline bande_voix_t *bande_de_voix(const voix_t *v)
{
    return &S.bande_voix[v - S.voix];
}

// Cette voix lit la bande, et n'en est pas à son bout.
static inline bool en_bande(const voix_t *v)
{
    return v->zone && v->zone != ZONE_FINIE && v->sens == SENS_BANDE;
}

// Sa vitesse à elle, REVERSE et HALF compris, sans le frein ni le stylet : son signe
// dit le bout d'où part une note, et celui où elle finit.
static inline int32_t bande_sienne(const bande_piste_t *b)
{
    int32_t v = b->main & BANDE_RENVERSE ? -b->propre : b->propre;
    return b->main & BANDE_DEMI ? v / 2 : v;
}

// Celle qu'elle rejoint quand personne ne la tient.
static inline int32_t bande_cible(const bande_piste_t *b)
{
    return b->main & BANDE_FREIN ? 0 : bande_sienne(b);
}

// La dernière note qui lit cette bande : c'est elle que suit le stylet, et que montre
// l'écran. NULL : aucune.
const voix_t *bande_meneuse(const bande_piste_t *b);
#endif

#if AVEC_GRAINS
// Cette voix se lit par grains (une voix sans zone, même marquée, joue ses
// oscillateurs).
static inline bool en_nuage(const voix_t *v)
{
    return v->nuage && v->zone && v->zone != ZONE_FINIE;
}

static inline grain_nuage_t *nuage_de(const voix_t *v)
{
    return &S.nuages[v - S.voix];
}
#endif

// Tables (synthe.c)
extern uint32_t T_INC[128];      // avance de phase par note MIDI
extern uint32_t T_INV[128];      // 2^48 / avance (pour le polyBLEP)
extern uint32_t T_FRAC[256];     // 2^(i/3072) en Q16 (fraction de demi-ton)
extern uint32_t T_FRAC_INV[256]; // 2^(-i/3072) en Q16
extern int16_t T_SINUS[1024];
extern int32_t T_G[132];         // tan(π f/Fe) par note, Q16 (filtre)
extern uint32_t T_RECIP[256];    // 2^40 / (513 + 2i) : 1/d à 2^-10 près (diviser_ffffffff)
#if VOIX_EN_PLUS
extern int16_t T_SINUS_FIN[1 << SINUS_FIN_BITS];
extern int32_t T_DECIM[DECIM_L]; // le filtre demi-bande, Q16, de somme 1
#endif
#if MACHINE_FORTE
extern float T_NOYAU[NOYAU_DEMI * NOYAU_PAR + 2];   // le noyau du lecteur fin, de 1 (au centre) à 0 (au bout)
#endif

// floor((2^32 − 1) / d), pour d de 2^16 à 2^23 (vérifié pour chacun) : par
// la réciproque de d, sans la division de la bibliothèque (l'ARM9 n'a pas
// d'instruction pour diviser ; la sienne coûtait le double, à chaque bloc et
// pour chaque voix). Une table donne 10 bits de 1/d, un pas de Newton
// presque 20 ; le quotient estimé est juste à 1 près, corrigé.
static inline uint32_t diviser_ffffffff(uint32_t d)
{
    int z = __builtin_clz(d);
    uint32_t dn = d << z;                               // de 2^31 à 2^32
    uint32_t r = T_RECIP[(dn >> 23) & 255];             // 2^62 / dn, à 2^-10 près
    uint32_t xr = (uint32_t)(((uint64_t)dn * r) >> 32); // dn × r / 2^32, ≈ 2^30
    r += (int32_t)(((int64_t)(int32_t)r * (int32_t)((1u << 30) - xr)) >> 30);
    // (2^32 − 1) × 2^z × r / 2^62 : les 32 bits du haut de r × 2^32 − r.
    uint32_t q = (r - 1) >> (30 - z);
    uint64_t p = (uint64_t)q * d;
    if (p > 0xFFFFFFFFu)
        q--;
    else if (0xFFFFFFFFu - (uint32_t)p >= d)
        q++;
    return q;
}

#endif
