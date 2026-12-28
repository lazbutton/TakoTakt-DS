// TakoTakt Lab : ce que partagent les vues de l'écran du haut (fiche L13).
//
//  - l'écoute : ce que le Lab a joué, gardé plus longtemps que l'anneau du
//    moteur (1 024 trames), en mono, et la crête de chaque bloc ;
//  - ce qui sonne : la note la plus grave, une note tenue ou non, le LFO.
//    C'est le seul endroit des vues qui lit l'état du synthé (synthe_interne.h)
//    et il ne fait que le lire ;
//  - le son au repos : une onde et une enveloppe calculées d'après les
//    réglages, pour l'écran quand rien ne joue ;
//  - le tracé par bandes de colonnes, et trois calculs en entiers (l'ARM9 n'a
//    pas de flottants).
//
// Une seule vue est à l'écran : l'écoute est commune, chacune la remet à zéro
// en arrivant (mesure_debut) et la lit une fois par image (mesure_lire), dans
// sa tache. Rien ici ne s'appelle de dessiner(), sauf le tracé.
//
// Ce que coûte chaque vue, en part du processeur, un accord de trois notes
// tenu : le code de la ROM exécuté dans un modèle de son ARM946E-S (les
// attentes, les caches vidés avant chaque tache et chaque dessin), pas mesuré
// sur la DS. La copie des lignes changées à la mémoire vidéo n'y est pas.
//
//               tache   dessin   en tout   dessins/s   lignes envoyées/s
//   onde         2,7 %    3,8 %     6,4 %       15          950
//   portrait     3,0 %    2,6 %     5,6 %       15          510
//   spectre      7,7 %    2,2 %     9,9 %      7,5          480
//   (la courbe du filtre ne se recalcule plus à chaque image d'un réglage)
//   champ        1,5 %    2,7 %     4,2 %       15        1 180
//   niveau       1,8 %    1,7 %     3,5 %       15          520
//   mouvement    0,1 %    1,7 %     1,8 %       15          100
//   rendu, prise, zones : 1 % ou moins, une fois l'onde lue
//
// La plus longue zone (ce que le son attend) : 95 000 cycles, 1,4 ms (champ,
// quand tous ses points sont dans une bande) ; la plus longue tache : 139 000,
// 2,1 ms (spectre). Le flux du son a 31 ms d'avance.

#ifndef VUES_MESURE_H
#define VUES_MESURE_H

#include "ui/pages.h"

// Le dessin d'une vue : 240 colonnes sur 88 lignes.
#define VUE_COLONNES VUE_L
// Une image sur VUE_CADENCE : ce qui bouge sans cesse se redessine 15 fois par
// seconde. Copier un écran changé à la mémoire vidéo coûte plus que le dessiner.
#define VUE_CADENCE 4

// L'écoute

#define MONO_TRAMES 4096                // 125 ms, une puissance de 2
#define MONO_GARDE BLOC
#define BLOCS_LUS_MAX 32                // ce que garde l'anneau du moteur, en blocs
typedef struct
{
    // (gauche + droite) / 2, un anneau ; ses premières trames sont recopiées
    // au bout : un filtre de MONO_GARDE trames le lit sans replier son index.
    int16_t mono[MONO_TRAMES + MONO_GARDE];
    uint32_t trames;                    // écrites depuis mesure_debut (la prochaine : trames & (MONO_TRAMES − 1))
    uint32_t suite;                     // dont d'un seul tenant : après un trou, elles repartent de 0
    int16_t cretes[BLOCS_LUS_MAX];      // de chaque bloc de la dernière lecture (0 à 32767), une trame sur deux
} ecoute_t;
extern ecoute_t ECOUTE;
void mesure_debut(void);
// Les blocs arrivés depuis la dernière fois ; ce qu'il faut en garder.
enum { LIRE_MONO = 1, LIRE_CRETES = 2 };
int mesure_lire(int quoi);

// Ce qui sonne

int mesure_note(void);                  // la plus grave des notes tenues, sinon de celles qui s'éteignent ; −1
bool mesure_tenue(void);                // une note est tenue
uint32_t note_periode(int note);        // en trames × 65 536
int note_hertz(int note);
// Le patch qu'on entend a changé depuis la version « vu » (à garder par qui
// demande, 0 au départ).
bool mesure_patch_change(uint32_t *vu);

// Ce que la vue a dessiné dans chaque bande : ses lignes les plus haute et
// basse, dans la dernière image préparée et dans celle d'avant (celle qui est
// à l'écran). La tache qui prépare une image, une fois sur VUE_CADENCE au plus
// (l'écran se dessine une image sur deux), appelle vue_bornes_debut puis
// vue_bornes pour tout ce que la bande contiendra.
#define VUE_BANDE 24
#define VUE_BANDES_MAX 15
typedef struct
{
    uint8_t haut[2][VUE_BANDES_MAX], bas[2][VUE_BANDES_MAX];
} vue_bornes_t;
void vue_bornes_debut(vue_bornes_t *b);
static inline void vue_bornes(vue_bornes_t *b, int bande, int haut, int bas)
{
    if (haut < b->haut[1][bande])
        b->haut[1][bande] = (uint8_t)haut;
    if (bas > b->bas[1][bande])
        b->bas[1][bande] = (uint8_t)bas;
}
// Une courbe (VUE_COLONNES + 1 points) et une ligne, par bandes de VUE_BANDE.
void vue_bornes_courbe(vue_bornes_t *b, const uint8_t *y, int ligne);

// Le LFO, comme avancer_lfo du synthé : la valeur (−32 768 à 32 767) après
// chaque bloc.
typedef struct
{
    uint8_t forme;                      // LFO_…
    uint32_t phase, pas;
    uint32_t hasard;
    int32_t tenu, quitte;
} lfo_t;
lfo_t mesure_lfo(void);                 // celui du bloc qui vient d'être calculé
int32_t lfo_avancer(lfo_t *l);

// L'onde

// Où commencer à la montrer pour qu'elle ne bouge pas d'une image à l'autre :
// la première montée de sa fondamentale (ou de l'octave du dessous si elle y
// est) après « base », en trames × 65 536, d'après « doubles » fois deux
// périodes (2 à CALAGE_DOUBLES : au moins 25 points par période, le reste se
// replierait dessus). x est un anneau (masque).
#define CALAGE_DOUBLES 10
uint32_t onde_caler(const int16_t *x, uint32_t masque, uint32_t base, uint32_t periode, int doubles);
// Deux périodes du son au repos, calées, en ONDE_POINTS + 1 points : les
// oscillateurs et le filtre du patch, l'enveloppe à son maintien. Du silence
// pour une prise. Rend la crête.
#define ONDE_POINTS VUE_COLONNES
int onde_au_repos(int16_t w[ONDE_POINTS + 1], int note);

// L'onde à l'écran, telle que la montrent « onde » et « portrait » : ce qui
// sonne, sinon le son au repos. onde_tache une fois par image (elle lit
// l'écoute) ; y : la ligne de chaque colonne, « demi » autour de « milieu ».
typedef struct
{
    vue_bornes_t bornes;
    uint8_t y[VUE_COLONNES + 1];
    bool vive;                          // ce qu'on entend (sinon : le son au repos)
    int note;                           // celle dont on voit deux périodes
} onde_t;
void onde_ouvrir(void);
void onde_tache(int milieu, int demi);
const onde_t *onde(void);

// L'enveloppe de l'ampli d'une note tenue « tenue » blocs, d'après le patch :
// n points de 0 à 255, un tous les « pas » blocs (× 65 536).
void enveloppe_au_repos(uint8_t *niv, int n, uint32_t pas, int tenue);

// Le tracé

// Une courbe : pour les colonnes x0 à x1 − 1, un trait continu de y[x] à
// y[x + 1] (les lignes comptées depuis le haut du dessin de la vue).
void vue_trace(const uint8_t *y, int x0, int x1, couleur_t c);
// Une bande de colonnes à redessiner ? Vrai : effacée, et le dessin y est
// découpé jusqu'à vue_bande_fin. Avec ses bornes, elle ne s'efface qu'entre
// elles : effacer coûte plus que tracer.
bool vue_bande(int cle, uint32_t signature, int x0, int x1, const vue_bornes_t *b);
void vue_bande_fin(void);
// Un rectangle, un trait en tirets, comptés depuis le coin du dessin.
static inline void vue_rect(int x, int y, int l, int h, couleur_t c) { d_rect(VUE_X + x, VUE_DESSIN_Y + y, l, h, c); }
static inline void vue_tirets(int x, int plein, int pas, couleur_t c)
{
    k_tirets(VUE_X + x, VUE_DESSIN_Y, VUE_X + x, VUE_DESSIN_Y + VUE_DESSIN_H - 1, plein, pas, c);
}

// La courbe de TONE, en dixièmes de décibel, une colonne sur « pas » (l'axe de
// SPECTRE_TAN) : celle d'effets_tone_reponse à 0,2 dB près, sans ses divisions de
// 64 bits (130 µs le point sur la DS : une page y passait 16 ms).
void tone_courbe(int16_t *d10, int n, int pas, int grave, int milieu, int aigu, int milieu_hz);
// 256 × log2(tan(π f / Fe)) à chaque colonne de 20 Hz à 20 kHz (spectre.arm.c).
extern const int16_t SPECTRE_TAN[VUE_COLONNES + 1];

// Des entiers

int log2_q8(uint64_t v);                // 256 × log2(v), à 3 près ; 0 pour 0
uint32_t exp2_q16(int e);               // 65 536 × 2^(e / 256), de 0 à 2^32 − 1
uint32_t racine(uint64_t v);            // la partie entière de la racine

#endif
