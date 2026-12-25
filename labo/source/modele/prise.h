// La prise : ce que le micro de la DS a entendu, et ce qu'on en fait.
//
// Deux moitiés, toutes deux sans la DS (micro.c leur donne les échantillons,
// faux_micro.c en fabrique pour les essais) :
//
//   capture_t   pendant que le micro est ouvert : le niveau et l'onde en
//               direct, START Hold ou Sound, le quart de seconde d'avant ;
//   prise_t     une fois la prise finie : l'écrêtage marqué, le silence coupé
//               aux deux bouts, le niveau remonté, la note et la boucle
//               proposées.
//
// Le tampon des échantillons est à qui enregistre : une prise peut attendre
// d'être gardée (KEEP) pendant que la précédente joue encore. Mono, 16 bits,
// prise_trames_max() trames au plus (270 Ko sur la DS, 3,9 Mo sur l'iPhone).
//
// Tout ce que l'analyse mesure se compte en temps, pas en trames : la même voix
// donne la même note, la même boucle et le même silence coupé aux deux fréquences.

#ifndef PRISE_H
#define PRISE_H

#include <stdint.h>
#include <stdbool.h>

// La prise suit la machine (PLAN-SAMPLER.md, E14) : tout ce qui compte en trames
// demande ici sa fréquence et sa longueur. Sur la DS, 16 364 Hz et 8 s ; sur une
// machine forte (labo_est_forte : l'iPhone), 32 728 Hz et 60 s.
//
//   prise_freq()           les trames d'une seconde de prise (16 364 : le bus
//                          divisé par 2048, 16 364,25 Hz, la moitié exacte de
//                          celle du son de la DS ; 32 728 : celle du son)
//   prise_secondes_max()   la plus longue prise (LENGTH), en secondes (8, 60)
//   prise_avant()          START Sound : ce qu'on garde d'avant le premier son
//                          (un quart de seconde)
//   prise_trames_max()     ce qu'un tampon de prise doit pouvoir tenir : la plus
//                          longue, et ce quart de seconde
uint32_t prise_freq(void);
uint32_t prise_secondes_max(void);
uint32_t prise_avant(void);
uint32_t prise_trames_max(void);

// Celles de la DS, et la taille de ses tampons, qui y sont fixes. Rien d'autre
// ne les lit : ni page, ni vue, ni calcul.
#define PRISE_FREQ       16364
#define PRISE_SECONDES   8
#define PRISE_AVANT      (PRISE_FREQ / 4)
#define PRISE_TRAMES_MAX (PRISE_SECONDES * PRISE_FREQ + PRISE_AVANT)

// La place des petites tables (l'anneau d'avant, l'écrêtage, les forces) : fixe,
// à la mesure de la plus longue prise. La ROM ne porte que les siennes ; ailleurs,
// elles tiennent les deux machines. Les échantillons d'une prise longue, eux, se
// réservent à sa taille (record.c, prise_cuite.c).
#ifdef ARM9
#define PRISE_AVANT_PLACE  PRISE_AVANT
#define PRISE_TRAMES_PLACE PRISE_TRAMES_MAX
#else
#define PRISE_AVANT_PLACE  (2 * PRISE_FREQ / 4)
#define PRISE_TRAMES_PLACE (60 * 2 * PRISE_FREQ + PRISE_AVANT_PLACE)
#endif

// ---------------------------------------------------------------------------
// En direct

typedef enum
{
    DEPART_TENU,
    DEPART_SON
} depart_t;   // START : Hold, Sound

typedef enum
{
    CAPTURE_ECOUTE,     // le micro est ouvert, rien ne s'enregistre
    CAPTURE_ATTEND,     // START Sound : le premier son lancera la prise
    CAPTURE_PREND,      // la prise s'enregistre
    CAPTURE_FINIE,      // arrêtée, ou pleine : pcm et nb sont la prise brute
} capture_etat_t;

#define CAPTURE_BARRES 120      // les traits de l'onde (un tous les deux pixels, 240 de large)

typedef struct
{
    // À lire
    capture_etat_t etat;
    int crete;                          // le niveau en direct, 0 à 32767, qui retombe seul (prise_db)
    int souffle;                        // la crête du bruit de fond
    bool ecrete;                        // ça écrête, ou ça vient d'écrêter (une demi-seconde)
    int16_t *pcm;                       // la prise en cours, ou finie
    uint32_t nb, max;                   // ses trames, et ce qu'elle peut en prendre
    uint8_t barres[CAPTURE_BARRES];     // l'onde de la prise, sur toute sa longueur possible (max)
    uint8_t ecoute[CAPTURE_BARRES];     // l'onde des deux dernières secondes : un anneau,
    int ecoute_tete;                    // dont ceci est le trait le plus ancien

    // Le reste est à prise.c
    depart_t depart;
    int creux;                          // le plus bas du niveau pendant que le micro se pose
    int32_t continu;                    // la composante continue, suivie (Q14)
    uint32_t ouverte;                   // trames entendues depuis l'ouverture
    uint32_t trames;                    // la longueur demandée
    uint32_t sourde;                    // trames à ne pas écouter après l'armement
    int crete_pas, dans_pas;            // le pas de mesure en cours
    int crete_barre, pas_barre;         // le trait en cours de l'anneau
    int reste_ecrete;
    uint32_t avant_tete, avant_nb;      // l'anneau du quart de seconde d'avant
    int16_t avant[PRISE_AVANT_PLACE];
} capture_t;

// Le micro s'ouvre : tout repart de zéro, en écoute.
void capture_ouvrir(capture_t *c);

// Il se rouvre (AGAIN) : le souffle déjà mesuré vaut encore.
void capture_rouvrir(capture_t *c);
// Le gain monte d'autant de crans (le double chacun ; moins : il baisse) : le
// souffle connu le suit.
void capture_gain(capture_t *c, int crans);

// Des échantillons bruts, dans l'ordre, par paquets de n'importe quelle taille.
void capture_bloc(capture_t *c, const int16_t *pcm, uint32_t nb);

// Enregistrer « trames » trames au plus dans pcm (tenu : tout de suite ;
// son : au premier son, prise_avant() trames d'avant en plus : pcm doit avoir
// la place des deux). Une prise en cours est abandonnée.
void capture_prendre(capture_t *c, int16_t *pcm, uint32_t trames, depart_t depart);

// Le micro s'est posé : un premier son se reconnaît du souffle (avant, DEPART_SON n'entend rien).
bool capture_prete(const capture_t *c);

// Arrêter : une prise en cours est finie ; si le premier son n'est pas venu,
// on revient à l'écoute, sans prise.
void capture_arreter(capture_t *c);

// Un niveau (0 à 32768) en décibels sous le plein : 0 à −90.
int prise_db(int crete);

// ---------------------------------------------------------------------------
// La prise finie

#define PRISE_TRANCHE     128       // trames : l'écrêtage se compte par tranche (7,8 ms, ou 3,9)
#define PRISE_NB_TRANCHES (PRISE_TRAMES_PLACE / PRISE_TRANCHE + 1)
#define PRISE_SANS_NOTE   (-1)

typedef struct
{
    uint32_t debut, fin;    // LOOP AT et END, en trames de la prise
    uint32_t fondu;         // XFADE, en trames
    int couture;            // 0 à 100 : à quel point les deux côtés se ressemblent
} prise_boucle_t;

typedef struct
{
    int16_t *pcm;
    uint32_t nb;

    // Ce qu'on garde : [debut, fin[ (« 2.1 s kept of 2.6 s »). Rien n'est
    // effacé autour : les poignées de REC peuvent y revenir.
    uint32_t debut, fin;
    bool vide;              // rien d'autre que du souffle : tout est gardé, à son niveau

    int crete;              // la crête d'avant (0 à 32768, prise_db : « Peak −3 dB before »)
    int gain_q9;            // ce qui l'a remontée (512 : rien)

    uint32_t nb_ecretees;   // trames écrêtées dans ce qu'on garde
    bool trop_forte;        // assez pour que ça s'entende (la planche Record-Too-Loud)
    uint8_t ecretees[PRISE_NB_TRANCHES];

    // La note que chante la prise : ROOT et FINE. À la justesse du synthé de
    // la DS (ses notes sortent 2 centièmes sous le diapason, commun.h) : une
    // prise accordée sur l'accord d'essai (Y) donne 0. Un centième négatif :
    // la prise est trop basse.
    int note;               // MIDI (La3 : 69), ou PRISE_SANS_NOTE
    int centiemes;          // −50 à +49

    // La boucle proposée. bouclable faux : trop court pour en faire une.
    bool bouclable;
    prise_boucle_t boucle;

    // À prise.c
    depart_t depart;
    int etape, rang;
} prise_t;

// Traiter une prise brute, sur place. prise_commencer, puis prise_avancer
// tant qu'il répond vrai : une étape à la fois (une par image), pour que
// l'écran suive ; rien n'est à lire avant la fin. prise_traiter : tout d'un
// coup. Une seule prise se traite à la fois.
//
// Ce que ça prend sur la DS, compté dans le code produit, pas mesuré : une
// étape, 30 ms (jusqu'à 100 pour les trois premières d'une prise de 8 s) ; le
// tout, 0,7 s, le double sans note. À faire le Lab muet, avant de rouvrir le
// son : une étape est plus longue que son avance.
void prise_commencer(prise_t *p, int16_t *pcm, uint32_t nb, depart_t depart);
bool prise_avancer(prise_t *p);
void prise_traiter(prise_t *p, int16_t *pcm, uint32_t nb, depart_t depart);

// Les trames écrêtées entre deux trames de la prise (à une tranche près) :
// un trait de l'onde qui en a porte une marque.
uint32_t prise_ecretees(const prise_t *p, uint32_t de, uint32_t a);

// L'onde en traits : la crête (0 à 255) de chacune des nb_barres parts
// d'échantillons.
void prise_barres(const int16_t *pcm, uint32_t nb, uint8_t *barres, int nb_barres);

// La note de [de, a[. Faux : pas de note.
bool prise_note(const int16_t *pcm, uint32_t de, uint32_t a, int *note, int *centiemes);

// Une boucle dans [de, a[ (note : celle de la prise, ou PRISE_SANS_NOTE). Sur
// la DS, 50 ms avec une note, 250 sans (compté) : pour END déplacée, une fois
// la poignée lâchée. Celle de toute la prise est déjà dans prise_t.
//
// fin_libre vrai : la fin aussi est proposée, au bout de la partie tenue ; la
// boucle d'un son qui s'éteint, menée jusqu'à son extinction, respirerait.
// Faux : la boucle finit en a, là où la poignée END est posée.
//
// Elle suppose le fondu de prise_fondre : les « fondu » trames d'avant la fin
// se fondent dans celles d'avant le début de la boucle, et la lecture passe
// de fin − 1 à debut comme si elle venait de debut − 1.
bool prise_boucler(const int16_t *pcm, uint32_t de, uint32_t a, int note, bool fin_libre, prise_boucle_t *b);

// Les b->fondu trames qui remplacent [b->fin − b->fondu, b->fin[. À puissance
// égale : le creux d'un fondu entre deux sons qui ne se ressemblent pas est
// rattrapé d'après leur ressemblance. Il faut fondu ≤ debut et
// fondu ≤ fin − debut.
void prise_fondre(const int16_t *pcm, const prise_boucle_t *b, int16_t *sortie);

// ---------------------------------------------------------------------------
// D'une fréquence de prise à l'autre (un son de la DS rouvert sur l'iPhone, et
// l'inverse). Les trames [de, a[ du résultat, dans sortie[0..a − de[ ; hors de
// la prise, du silence. « sortie » n'est pas dans « pcm ».

// 16 → 32 kHz : 2 × nb trames. Une trame sur deux est celle de la prise, telle
// quelle : les reprendre la redonne à l'octet.
void prise_doubler(const int16_t *pcm, uint32_t nb, uint32_t de, uint32_t a, int16_t *sortie);
// 32 → 16 kHz : (nb + 1) / 2 trames, sans ce qui ne s'y dirait plus (7 kHz et
// au-dessus) et s'y replierait.
void prise_reduire(const int16_t *pcm, uint32_t nb, uint32_t de, uint32_t a, int16_t *sortie);

#endif
