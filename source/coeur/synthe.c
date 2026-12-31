// TakoTakt DS : tables, patchs, préréglages et gestion des voix.
// Le calcul du son est dans rendu.itcm.arm.c.

#include <math.h>
#include <stdio.h>
#include <string.h>

#include "projet.h"         // EG_…
#include "synthe_interne.h"

synthe_t S;
// Les voix et les tables lues à chaque trame (le sinus) ou par chaque voix à
// chaque bloc (le filtre), en mémoire rapide : au banc, 2 % de moins par
// voix en scies, 7 % en sinus et en FM.
#if LABO
// Le Lab en a 32, chacune avec ce que garde son calcul fin : 17 Ko, plus que
// toute la mémoire rapide. Les tables y restent.
static voix_t VOIX[VOIX_MAX];
#else
RAPIDE static voix_t VOIX[VOIX_MAX];
#endif

uint32_t T_INC[128];
uint32_t T_INV[128];
uint32_t T_FRAC[256];
uint32_t T_FRAC_INV[256];
RAPIDE int16_t T_SINUS[1024];
RAPIDE int32_t T_G[132];
uint32_t T_RECIP[256];
#if VOIX_EN_PLUS
int16_t T_SINUS_FIN[1 << SINUS_FIN_BITS];
int32_t T_DECIM[DECIM_L];
#if MACHINE_FORTE
float T_NOYAU[NOYAU_DEMI * NOYAU_PAR + 2];
#endif

// I0 de Bessel : la fenêtre de Kaiser du filtre demi-bande.
static double bessel_i0(double x)
{
    double s = 1, t = 1;
    for (int k = 1; k < 40; k++)
    {
        t *= (x / (2 * k)) * (x / (2 * k));
        s += t;
    }
    return s;
}
#endif

static int32_t T_ATT[128];      // attaque : pas par bloc, Q24
static int32_t T_COEF[128];     // déclin, relâche : coefficient par bloc, Q24
static int32_t T_GLISSE[128];   // glisse : coefficient par bloc, Q24
static uint32_t T_LFO[128];     // avance de phase du LFO par bloc
static uint16_t T_SATUR[128];   // gain avant la saturation, ×256 : de ⅔ (elle ne change presque rien) à 16
static uint16_t T_BRUIT[128];   // niveau du bruit, sur 32 768
static uint32_t T_DIX_MS[128];  // durée des enveloppes, dixièmes de ms
static uint32_t T_GLISSE_MS[128];
static uint32_t T_LFO_CHZ[128]; // vitesse du LFO, centièmes de Hz
static uint32_t T_COUPURE_HZ[128];

// Les trames d'une double croche à 120, tant que personne n'a dit le tempo.
#define LFO_TRAMES_DEFAUT ((int32_t)(HORLOGE_BUS / TOPS_PAR_TRAME * 60 / 120 / 4))

const char *const NOMS_GROUPES[NB_GROUPES] = { "Osc", "Filtre", "Env", "LFO", "Plus" };

// Un LFO calé : ses tours en LFO_CYCLE pas (douze mesures : toutes les divisions y
// tombent juste).
const uint16_t LFO_TEMPOS[NB_LFO_TEMPOS] = { 0, 3, 6, 12, 24, 32, 48, 64, 72, 96, 144, 192, 288, 384 };

enum { AFF_NOMBRE, AFF_FORME, AFF_DEMITONS, AFF_CENTS, AFF_BIPOLAIRE, AFF_TEMPS, AFF_FILTRE,
       AFF_JEU, AFF_LFO, AFF_PAN, AFF_VITESSE, AFF_COUPURE, AFF_GLISSE, AFF_MODE, AFF_UNISSON, AFF_ECART,
       AFF_TENUE, AFF_TEMPO, AFF_DEPART, AFF_SUB, AFF_SATUR, AFF_PHASE };

const param_info_t PARAMS[NB_PARAMS] =
{
    [P_FORME1]      = { "Osc 1",   4,   AFF_FORME },
    [P_FORME2]      = { "Osc 2",   4,   AFF_FORME },
    [P_DEMITONS]    = { "Demi-t.", 48,  AFF_DEMITONS },
    [P_DESACCORD]   = { "Désacc.", 100, AFF_CENTS },
    [P_MIX]         = { "Mix 1·2", 127, AFF_NOMBRE },
    [P_LARGEUR]     = { "Largeur", 127, AFF_NOMBRE },
    [P_GLISSE]      = { "Glisse",  127, AFF_GLISSE },
    [P_JEU]         = { "Jeu",     2,   AFF_JEU },
    [P_FILTRE]      = { "Filtre",  4,   AFF_FILTRE },
    [P_COUPURE]     = { "Coupure", 127, AFF_COUPURE },
    [P_RESO]        = { "Réso",    127, AFF_NOMBRE },
    [P_ENV_FILTRE]  = { "Env",     127, AFF_BIPOLAIRE },
    [P_SUIVI]       = { "Suivi",   127, AFF_NOMBRE },
    [P_VELOCITE]    = { "Vélo.",   127, AFF_NOMBRE },
    [P_SATURATION]  = { "Satur.",  127, AFF_NOMBRE },
    [P_BRUIT]       = { "Bruit",   127, AFF_NOMBRE },
    [P_FA]          = { "Attaque", 127, AFF_TEMPS },
    [P_FD]          = { "Déclin",  127, AFF_TEMPS },
    [P_FS]          = { "Maintien", 127, AFF_NOMBRE },
    [P_FR]          = { "Relâche", 127, AFF_TEMPS },
    [P_AA]          = { "Attaque", 127, AFF_TEMPS },
    [P_AD]          = { "Déclin",  127, AFF_TEMPS },
    [P_AS]          = { "Maintien", 127, AFF_NOMBRE },
    [P_AR]          = { "Relâche", 127, AFF_TEMPS },
    [P_LFO_FORME]   = { "Forme",   NB_LFO_FORMES - 1, AFF_LFO },
    [P_LFO_VITESSE] = { "Vitesse", 127, AFF_VITESSE },
    [P_LFO_HAUTEUR] = { "Hauteur", 127, AFF_NOMBRE },
    [P_LFO_FILTRE]  = { "Filtre",  127, AFF_NOMBRE },
    [P_LFO_LARGEUR] = { "Largeur", 127, AFF_NOMBRE },
    [P_VOLUME]      = { "Volume",  127, AFF_NOMBRE },
    [P_PAN]         = { "Pano",    127, AFF_PAN },
    [P_ECHO]        = { "Écho",    127, AFF_NOMBRE },
    [P_MODE]        = { "Mode",    NB_MODES_OSC - 1, AFF_MODE },
    [P_FM]          = { "FM",      127, AFF_NOMBRE },
    [P_ENV_MOD]     = { "Effet",   127, AFF_BIPOLAIRE },
    [P_SUB]         = { "Sub",     127, AFF_NOMBRE },
    [P_UNISSON]     = { "Unisson", 3,   AFF_UNISSON },
    [P_ECART]       = { "Écart",   127, AFF_ECART },
    [P_STEREO]      = { "Stéréo",  127, AFF_NOMBRE },
    [P_TREMOLO]     = { "Volume",  127, AFF_NOMBRE },
    [P_HA]          = { "Attaque", 127, AFF_TEMPS },
    [P_HD]          = { "Déclin",  127, AFF_TEMPS },
    [P_HS]          = { "Maintien", 127, AFF_NOMBRE },
    [P_HR]          = { "Relâche", 127, AFF_TEMPS },
    [P_FT]          = { "Tenue",   127, AFF_TENUE },
    [P_FC]          = { "Courbe",  127, AFF_BIPOLAIRE },
    [P_AT]          = { "Tenue",   127, AFF_TENUE },
    [P_AC]          = { "Courbe",  127, AFF_BIPOLAIRE },
    [P_HT]          = { "Tenue",   127, AFF_TENUE },
    [P_HC]          = { "Courbe",  127, AFF_BIPOLAIRE },
    [P_VEL_FILTRE]  = { "Vélo.",   127, AFF_NOMBRE },
    [P_VEL_HAUTEUR] = { "Vélo.",   127, AFF_NOMBRE },
    [P_LFO_TEMPO]   = { "Tempo",   NB_LFO_TEMPOS - 1, AFF_TEMPO },
    [P_LFO_DEPART]  = { "Départ",  127, AFF_DEPART },
    [P_LFO2_FORME]  = { "Forme",   NB_LFO_FORMES - 1, AFF_LFO },
    [P_LFO2_VITESSE] = { "Vitesse", 127, AFF_VITESSE },
    [P_LFO2_TEMPO]  = { "Tempo",   NB_LFO_TEMPOS - 1, AFF_TEMPO },
    [P_LFO2_DEPART] = { "Départ",  127, AFF_DEPART },
    [P_LFO2_HAUTEUR] = { "Hauteur", 127, AFF_NOMBRE },
    [P_LFO2_FILTRE] = { "Filtre",  127, AFF_NOMBRE },
    [P_LFO2_VOLUME] = { "Volume",  127, AFF_NOMBRE },
    [P_LFO2_TIMBRE] = { "Largeur", 127, AFF_NOMBRE },
    [P_SUB_SORTE]   = { "Type sub",     NB_SUBS - 1, AFF_SUB },
    [P_SATUR_SORTE] = { "Type sat.",  NB_SATURS - 1, AFF_SATUR },
    [P_BRUIT_ENV]   = { "Claque",  127, AFF_NOMBRE },
    [P_LOFI]        = { "Lo-fi",   127, AFF_NOMBRE },
    [P_DERIVE]      = { "Dérive",  127, AFF_NOMBRE },
    [P_PHASE]       = { "Départ",  1,   AFF_PHASE },
};

// Ordre : Osc 1, Osc 2, demi-tons (24 = 0), désaccord (50 = 0), mix, largeur,
// glisse, jeu | filtre, coupure, réso, env (64 = 0), suivi, vélo, satur,
// bruit | F A D S R | A A D S R | LFO forme, vitesse, →haut, →filtre, →larg,
// volume, pano, écho | mode, FM, env de hauteur (64 = 0), sub, unisson, écart,
// stéréo, trémolo. Rangés par familles : nappes, basses, claviers, solos,
// cloches, percussions (à jouer sur une note choisie), bruitages. Une famille
// commence par le préréglage que nomme famille() de ui.c.
#define PLUS_DEFAUT 0, 0, 64, 0, 0, 40, 90, 0
// Un patch de 40 réglages : les suivants comme les donne patch_depuis_v9, ceux d'un
// son qui ne s'en sert pas (l'enveloppe de la hauteur suit celle du filtre).
#define SUITE_PATCH(fa, fd, fs, fr, velo) fa, fd, fs, fr, 0, COURBE_DROITE, 0, COURBE_DROITE, 0, COURBE_DROITE, \
        velo, 0, 0, 0, LFO_SINUS, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
#define SON40(o1, o2, o3, o4, o5, o6, o7, o8, f1, f2, f3, f4, f5, f6, f7, f8, fa, fd, fs, fr, aa, ad, as, ar, \
              l1, l2, l3, l4, l5, l6, l7, l8, m1, m2, m3, m4, m5, m6, m7, m8)                                 \
    {{ o1, o2, o3, o4, o5, o6, o7, o8, f1, f2, f3, f4, f5, f6, f7, f8, fa, fd, fs, fr, aa, ad, as, ar,        \
       l1, l2, l3, l4, l5, l6, l7, l8, m1, m2, m3, m4, m5, m6, m7, m8, SUITE_PATCH(fa, fd, fs, fr, f6) }}
#define SON(...) SON40(__VA_ARGS__)     // (en deux fois : PLUS_DEFAUT y devient ses huit valeurs)
// Tous les réglages, dans l'ordre de l'énumération : 8 des oscillateurs, 8 du filtre | ses enveloppes, LFO et sortie | Plus, l'enveloppe
// de la hauteur, les tenues et les courbes | vélocités, LFO calé, second LFO, le reste.
#define TOUT(...) {{ __VA_ARGS__ }}
const prereglage_t PREREGLAGES[] =
{
    // --- Nappes
    { "Pad chaud",   SON(0, 0, 24, 58, 64, 0, 0, 0,   0, 60, 20, 80, 64, 40, 0, 0,
                        85, 95, 60, 95,  80, 90, 100, 95,  0, 40, 0, 10, 0, 90, 64, 40, PLUS_DEFAUT) },
    { "Cordes",      SON(0, 0, 24, 62, 64, 0, 0, 0,   0, 75, 10, 70, 64, 50, 0, 0,
                        70, 80, 90, 80,  72, 80, 110, 85,  0, 55, 6, 0, 0, 85, 64, 30, PLUS_DEFAUT) },
    { "Brume",       SON(0, 0, 24, 54, 64, 0, 0, 0,   0, 42, 35, 72, 40, 20, 0, 42,
                        95, 100, 60, 100, 95, 100, 110, 105, 4, 45, 0, 45, 0, 85, 64, 60,
                        0, 0, 64, 0, 1, 45, 120, 0) },
    { "Super scie",  SON(0, 0, 24, 52, 64, 0, 0, 0,   0, 88, 15, 70, 64, 40, 0, 0,
                        0, 75, 80, 70,   8, 70, 110, 80,   0, 0, 0, 0, 0, 78, 64, 45,
                        0, 0, 64, 0, 2, 60, 120, 0) },
    { "Pad FM",      SON(3, 3, 36, 51, 20, 0, 0, 0,   0, 110, 0, 64, 0, 30, 0, 0,
                        85, 100, 70, 95, 90, 95, 110, 100, 4, 50, 8, 0, 0, 90, 64, 55,
                        MODE_FM, 35, 72, 0, 1, 30, 110, 0) },
    { "Chœur",       SON(0, 0, 24, 50, 0, 0, 0, 0,    1, 70, 70, 64, 50, 20, 0, 37,
                        0, 0, 127, 0,    75, 90, 110, 95,  4, 90, 18, 8, 0, 95, 64, 50,
                        0, 0, 64, 0, 2, 55, 127, 0) },
    // Deux carrés à 6 centièmes dont le LFO (triangle, 0,67 Hz) fait varier
    // la largeur de 15 à 64 % : le chœur des vieux synthés à cordes.
    { "Pad PWM",     SON(1, 1, 24, 56, 64, 30, 0, 0,  0, 78, 20, 72, 50, 30, 0, 0,
                        80, 95, 70, 95,  70, 90, 110, 92,  0, 55, 0, 0, 70, 66, 64, 45,
                        0, 0, 64, 20, 0, 40, 90, 0) },
    // Le filtre s'ouvre en 3 s (de 120 Hz à 2 kHz environ) puis se pose : la
    // nappe se lève sous les doigts.
    { "Aube",        SON(0, 0, 24, 54, 64, 0, 0, 0,   0, 30, 45, 110, 64, 20, 0, 0,
                        112, 115, 90, 105, 100, 100, 120, 105, 4, 30, 0, 12, 0, 95, 64, 60,
                        0, 0, 64, 0, 1, 40, 120, 0) },
    // Une scie et un sinus à l'octave, à 2 centièmes l'un de l'autre (ils
    // battent lentement), sombres (1,3 kHz) : l'attaque en 0,1 s, la relâche
    // en 0,8 s. Une voix par note. Ajusté sur la nappe de « Rëd Blue »
    // (MANARËM).
    { "Pad octave",  SON(0, 3, 36, 52, 64, 0, 0, 0,   0, 77, 0, 64, 32, 0, 0, 0,
                        0, 0, 127, 0,    64, 0, 127, 92,   0, 0, 0, 0, 0, 85, 64, 80,
                        0, 0, 64, 0, 0, 40, 110, 0) },
    // Le même, deux voix par note à 4 centièmes de part et d'autre, l'une à
    // gauche et l'autre à droite : la nappe du morceau, large comme elle
    // l'est. Trois notes tenues prennent six voix.
    { "Pad large",   SON(0, 3, 36, 52, 64, 0, 0, 0,   0, 77, 0, 64, 32, 0, 0, 0,
                        0, 0, 127, 0,    64, 0, 127, 92,   0, 0, 0, 0, 0, 85, 64, 40,
                        0, 0, 64, 0, 1, 10, 127, 0) },
    // Deux scies à l'octave dans un filtre à 2 kHz, deux voix par note à 15
    // centièmes de part et d'autre, l'une à gauche et l'autre à droite. La
    // frappe retombe en un quart de seconde vers la moitié de son niveau :
    // relancée à chaque croche, plus fort sur le contretemps (la vélocité
    // ouvre aussi le filtre), elle bat comme la nappe de « Moon (And It Went
    // Like) » (Julia Minkin et Kid Francescoli), sur laquelle elle est
    // ajustée. Trois notes tenues prennent six voix.
    { "Pad pulsé",   SON(0, 0, 36, 62, 66, 0, 0, 0,   0, 85, 29, 64, 0, 50, 0, 0,
                        0, 0, 127, 0,    30, 92, 64, 70,   0, 0, 0, 0, 0, 90, 64, 30,
                        0, 0, 64, 0, 1, 38, 115, 0) },
    // Un triangle et sa sous-octave, sans aucun bord
    { "Velours", TOUT(2, 3, 12, 53, 60, 0, 0, 0,   0, 58, 5, 70, 40, 45, 0, 0,
              70, 90, 80, 90,  75, 90, 110, 95,  0, 64, 0, 0, 0, 116, 64, 40,
              0, 0, 64, 0, 1, 25, 110, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le filtre ondule très lentement d'une couleur à l'autre
    { "Aurore", TOUT(0, 0, 24, 57, 64, 0, 0, 0,   3, 66, 55, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  85, 90, 115, 100,  6, 40, 0, 45, 0, 104, 64, 60,
              0, 0, 64, 0, 1, 40, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Une houle : le volume et le souffle montent ensemble
    { "Océan", TOUT(0, 2, 12, 54, 60, 0, 0, 0,   0, 60, 10, 64, 30, 45, 0, 40,
              0, 0, 127, 0,  90, 95, 120, 105,  0, 64, 0, 0, 0, 100, 64, 60,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 28, 0, 0, 0, 35, 45, 0, 0, 0, 0, 0, 0, 0) },
    // Du verre qu'on fait chanter, en FM
    { "Verre chanté", TOUT(3, 3, 24, 52, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  80, 95, 115, 104,  0, 64, 0, 0, 0, 80, 64, 70,
              2, 18, 84, 0, 1, 18, 120, 0,   90, 100, 60, 100, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un orgue au fond d'une nef
    { "Cathédrale", TOUT(3, 1, 24, 53, 40, 0, 0, 0,   0, 74, 0, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  55, 0, 127, 100,  0, 64, 0, 0, 0, 64, 64, 110,
              0, 0, 64, 60, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // Rien que le haut du son, un voile de souffle
    { "Neige", TOUT(2, 0, 24, 56, 50, 0, 0, 0,   2, 72, 10, 64, 40, 45, 0, 48,
              0, 0, 127, 0,  80, 90, 115, 100,  0, 64, 0, 0, 0, 127, 64, 90,
              0, 0, 64, 0, 1, 35, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un vieux synthé pas tout à fait accordé
    { "Chaleur", TOUT(0, 1, 24, 58, 60, 30, 0, 0,   0, 62, 20, 76, 40, 45, 20, 0,
              80, 95, 70, 95,  70, 90, 110, 90,  0, 50, 0, 0, 40, 78, 64, 35,
              0, 0, 64, 0, 1, 20, 80, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 50, 0) },
    // Des violoncelles derrière une porte
    { "Cordes graves", TOUT(0, 0, 12, 56, 64, 0, 0, 0,   3, 56, 10, 70, 50, 45, 0, 0,
              70, 90, 80, 85,  68, 85, 112, 85,  0, 64, 0, 0, 0, 112, 64, 35,
              0, 0, 64, 0, 1, 30, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Tout le pupitre, l'archet qui mord
    { "Cordes vives", TOUT(0, 0, 36, 59, 70, 0, 0, 0,   2, 52, 8, 64, 50, 45, 0, 0,
              40, 80, 90, 70,  52, 80, 112, 72,  4, 98, 6, 0, 0, 91, 64, 40,
              0, 0, 64, 0, 2, 45, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La machine à cordes des années 70, son chœur large
    { "Tutti", TOUT(0, 1, 36, 55, 45, 20, 0, 0,   0, 84, 5, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  58, 0, 127, 82,  4, 90, 7, 0, 0, 77, 64, 45,
              0, 0, 64, 0, 2, 35, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 45, 0, 0, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Deux sinus à la quinte, très bas, très calmes
    { "Nuit", TOUT(3, 3, 31, 53, 45, 0, 0, 0,   0, 90, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  88, 0, 127, 106,  6, 45, 5, 0, 0, 68, 64, 80,
              0, 0, 64, 70, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // Découpée à la double croche, calée au tempo
    { "Nappe hachée", TOUT(0, 0, 24, 59, 64, 0, 0, 0,   0, 88, 20, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  20, 0, 127, 60,  0, 64, 0, 0, 0, 118, 64, 55,
              0, 0, 64, 0, 1, 45, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  1, 64, 11, 0, 0, 0, 127, 0, 0, 0, 0, 0, 0, 0) },
    // Elle s'écrase à chaque temps, comme sous un kick
    { "Nappe pompée", TOUT(0, 0, 12, 58, 64, 0, 0, 0,   0, 82, 15, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  30, 0, 127, 70,  0, 64, 0, 0, 0, 113, 64, 40,
              0, 0, 64, 0, 1, 45, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  7, 64, 6, 0, 0, 40, 120, 0, 0, 0, 0, 0, 0, 0) },
    // Un filtre très résonant qui se referme sans fin
    { "Balayage", TOUT(0, 0, 24, 56, 64, 0, 0, 0,   3, 40, 78, 112, 40, 45, 0, 0,
              20, 112, 20, 100,  40, 110, 100, 98,  0, 64, 0, 0, 0, 99, 64, 60,
              0, 0, 64, 0, 1, 30, 110, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Une plainte dans un couloir
    { "Fantôme", TOUT(2, 3, 36, 54, 50, 0, 0, 0,   1, 74, 60, 64, 60, 45, 0, 50,
              0, 0, 127, 0,  82, 90, 110, 104,  4, 88, 14, 0, 0, 109, 64, 105,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 90,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Deux ondes en anneau, du givre
    { "Froid", TOUT(3, 2, 31, 56, 90, 0, 0, 0,   0, 84, 20, 64, 30, 45, 0, 0,
              0, 0, 127, 0,  84, 95, 112, 102,  0, 64, 0, 0, 0, 117, 64, 75,
              3, 0, 64, 0, 1, 22, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le son et son reflet deux octaves plus haut
    { "Éther", TOUT(3, 3, 48, 54, 50, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  86, 0, 127, 108,  4, 40, 3, 0, 0, 90, 64, 110,
              0, 0, 64, 0, 1, 16, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 52, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 0) },
    // Elle pleure, elle souffle, elle a vingt ans
    { "Vieille bande", TOUT(0, 2, 24, 55, 50, 0, 0, 0,   0, 68, 5, 64, 30, 45, 0, 36,
              0, 0, 127, 0,  72, 90, 112, 88,  6, 72, 12, 0, 0, 90, 64, 40,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 38, 45, 0) },
    // Tout s'ouvre en deux secondes
    { "Lever du jour", TOUT(0, 0, 36, 57, 50, 0, 0, 0,   0, 36, 25, 122, 40, 45, 0, 0,
              104, 110, 90, 100,  60, 0, 127, 96,  0, 64, 0, 0, 0, 103, 64, 65,
              0, 0, 64, 0, 1, 40, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // --- Basses
    { "Basse ronde", SON(0, 1, 12, 50, 50, 20, 0, 1,  0, 40, 50, 90, 40, 60, 64, 0,
                        0, 65, 30, 50,   0, 75, 100, 45,   0, 0, 0, 0, 0, 100, 64, 0, PLUS_DEFAUT) },
    { "Basse acide", SON(0, 0, 24, 50, 0, 0, 40, 2,   0, 35, 100, 100, 30, 80, 93, 0,
                        0, 62, 10, 40,   0, 80, 110, 40,   0, 0, 0, 0, 0, 95, 64, 10, PLUS_DEFAUT) },
    { "Sub",         SON(3, 2, 24, 50, 30, 0, 0, 1,   0, 60, 0, 64, 0, 30, 76, 0,
                        0, 0, 127, 0,    0, 70, 110, 50,   0, 0, 0, 0, 0, 105, 64, 0, PLUS_DEFAUT) },
    { "Reese",       SON(0, 0, 24, 54, 64, 0, 10, 2,  0, 48, 25, 72, 30, 40, 86, 0,
                        0, 70, 40, 60,   0, 70, 110, 50,   0, 0, 0, 0, 0, 90, 64, 0,
                        0, 0, 64, 60, 1, 30, 40, 0) },
    { "Basse FM",    SON(3, 3, 24, 50, 0, 0, 0, 1,    0, 127, 0, 64, 0, 50, 46, 0,
                        0, 62, 20, 50,   0, 70, 100, 45,   0, 0, 0, 0, 0, 100, 64, 0,
                        MODE_FM, 40, 100, 30, 0, 40, 90, 0) },
    { "Basse sync",  SON(0, 0, 31, 50, 30, 0, 0, 1,   0, 60, 30, 80, 30, 60, 64, 0,
                        0, 60, 0, 50,    0, 70, 100, 45,   0, 0, 0, 0, 0, 95, 64, 0,
                        MODE_SYNC, 0, 96, 50, 0, 40, 90, 0) },
    // Un sinus long et saturé qui tombe de 6 demi-tons en 45 ms, legato et
    // glissé d'une note liée à l'autre.
    { "Basse boom",  SON(3, 3, 24, 50, 0, 0, 60, 2,   0, 85, 0, 64, 0, 40, 90, 0,
                        0, 52, 0, 40,    0, 108, 0, 60,    0, 0, 0, 0, 0, 108, 64, 0,
                        0, 0, 72, 0, 0, 40, 0, 0) },
    // Le LFO (4 Hz : des croches à 120) ouvre et ferme un filtre résonant.
    { "Wobble",      SON(0, 1, 12, 52, 50, 0, 20, 2,  0, 48, 75, 64, 40, 20, 105, 0,
                        0, 0, 127, 0,    0, 70, 115, 45,   4, 93, 0, 75, 0, 90, 64, 0,
                        0, 0, 64, 40, 0, 40, 0, 0) },
    // Triangle et sinus à l'octave, pincés : le filtre se ferme en 70 ms et la
    // corde descend d'un demi-ton et demi à l'attaque.
    { "Contrebasse", SON(2, 3, 36, 50, 30, 0, 0, 1,   0, 45, 15, 88, 64, 70, 46, 37,
                        0, 58, 15, 50,   0, 92, 0, 55,     0, 0, 0, 0, 0, 115, 64, 10,
                        0, 0, 66, 0, 0, 40, 0, 0) },
    // Une scie et sa sous-octave dans un filtre fermé (135 Hz), tenue sans
    // déclin : la basse de « Rëd Blue ». Sans saturation : elle écraserait
    // la scie sous la sous-octave, et une note jouée à l'octave du dessous
    // (où la sous-octave ne s'entend plus) disparaîtrait.
    { "Basse tenue", SON(0, 0, 24, 50, 0, 0, 0, 1,    0, 33, 10, 64, 0, 0, 0, 0,
                        0, 0, 127, 0,    20, 0, 127, 40,   0, 0, 0, 0, 0, 100, 64, 0,
                        0, 0, 64, 96, 0, 40, 0, 0) },
    // Une scie dans un filtre presque fermé et résonant (210 Hz au Do3, qui
    // suit la note à moitié : 90 Hz sous un Sol0), presque un sinus, mono,
    // sans déclin ; elle glisse d'une note à la suivante en un dixième de
    // seconde. La basse de « Moon (And It Went Like) », jouée tout en bas.
    { "Sub glissé",  SON(0, 0, 24, 50, 0, 0, 80, 1,   0, 41, 93, 64, 64, 0, 0, 0,
                        0, 0, 127, 0,    15, 0, 127, 55,   0, 0, 0, 0, 0, 100, 64, 0,
                        0, 0, 64, 0, 0, 40, 0, 0) },
    // Le carré de la petite boîte grise
    { "Acide carré", TOUT(1, 1, 24, 50, 0, 0, 38, 2,   3, 44, 100, 104, 30, 45, 40, 0,
              0, 58, 0, 40,  0, 90, 90, 30,  0, 64, 0, 0, 0, 79, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              90, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La scie, le filtre qui crie, trop de saturation
    { "Acide sale", TOUT(0, 1, 36, 50, 50, 0, 40, 2,   3, 58, 96, 100, 40, 45, 110, 0,
              0, 74, 10, 45,  0, 90, 90, 30,  0, 64, 0, 0, 0, 90, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              80, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0) },
    // Le filtre monte et descend sur deux mesures
    { "Acide lent", TOUT(0, 0, 24, 50, 0, 0, 36, 2,   3, 58, 96, 78, 30, 45, 55, 0,
              0, 60, 20, 40,  0, 90, 90, 35,  0, 64, 0, 75, 0, 85, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  2, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Trois scies qui se frottent, d'un côté à l'autre
    { "Reese large", TOUT(0, 0, 24, 64, 64, 0, 25, 2,   0, 62, 15, 64, 30, 45, 50, 0,
              0, 0, 127, 0,  0, 0, 127, 50,  0, 64, 0, 0, 0, 118, 64, 0,
              0, 0, 64, 80, 1, 60, 100, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // Un filtre qui parle à la croche
    { "Grognement", TOUT(0, 0, 24, 56, 50, 0, 20, 2,   3, 50, 88, 64, 30, 45, 90, 0,
              0, 0, 127, 0,  0, 0, 127, 40,  2, 64, 0, 90, 0, 84, 64, 0,
              0, 0, 64, 90, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  9, 1,  4, 64, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0) },
    // Le wobble calé à la croche
    { "Wobble croche", TOUT(0, 1, 12, 53, 50, 0, 20, 2,   3, 48, 72, 64, 30, 45, 80, 0,
              0, 0, 127, 0,  0, 0, 127, 45,  4, 64, 0, 85, 0, 90, 64, 0,
              0, 0, 64, 70, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  9, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le même, en triolets
    { "Wobble trio", TOUT(1, 0, 12, 53, 60, 30, 20, 2,   3, 46, 80, 64, 30, 45, 95, 0,
              0, 0, 127, 0,  0, 0, 127, 45,  0, 64, 0, 92, 0, 90, 64, 0,
              0, 0, 64, 70, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  10, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un carré pincé, il rebondit
    { "Basse house", TOUT(1, 1, 12, 53, 45, 0, 0, 1,   0, 52, 40, 98, 40, 45, 30, 0,
              0, 58, 0, 45,  0, 72, 20, 38,  0, 64, 0, 0, 0, 127, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              70, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Une basse électrique jouée au médiator
    { "Médiator", TOUT(2, 0, 24, 52, 70, 0, 0, 1,   0, 66, 10, 92, 50, 45, 35, 24,
              0, 56, 10, 40,  0, 92, 30, 36,  0, 64, 0, 0, 0, 112, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              60, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 80, 0, 0, 0) },
    // Sans frettes : elle chante d'une note à l'autre
    { "Fretless", TOUT(2, 0, 24, 54, 70, 0, 55, 2,   0, 64, 40, 80, 50, 45, 0, 0,
              20, 80, 40, 60,  8, 95, 90, 45,  4, 98, 10, 0, 0, 127, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 85,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La grosse caisse devenue note
    { "808 tenue", TOUT(3, 3, 24, 50, 0, 0, 0, 1,   0, 127, 0, 64, 0, 45, 88, 0,
              0, 0, 127, 0,  0, 120, 0, 70,  0, 64, 0, 0, 0, 83, 64, 0,
              0, 0, 112, 0, 0, 40, 90, 0,   0, 52, 0, 30, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le contretemps du hardtek : sec, plein, saturé
    { "Basse tek", TOUT(0, 1, 24, 50, 50, 0, 0, 1,   3, 58, 45, 90, 20, 45, 95, 0,
              0, 48, 0, 30,  0, 62, 50, 20,  0, 64, 0, 0, 0, 127, 64, 0,
              0, 0, 64, 80, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1) },
    // Une boule qui roule entre deux kicks
    { "Basse tribe", TOUT(3, 0, 24, 50, 25, 0, 30, 2,   3, 50, 60, 80, 20, 45, 100, 0,
              0, 60, 20, 30,  4, 70, 80, 25,  0, 64, 0, 35, 0, 96, 64, 0,
              0, 0, 64, 60, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  4, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // La double croche de la trance, coupée au couteau
    { "Basse psy", TOUT(0, 0, 24, 50, 0, 0, 0, 1,   3, 48, 30, 104, 20, 45, 30, 0,
              0, 44, 0, 25,  0, 56, 30, 12,  0, 64, 0, 0, 0, 127, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1) },
    // Tout au fond, rien au-dessus
    { "Basse dub", TOUT(3, 2, 24, 50, 45, 0, 28, 2,   3, 44, 0, 64, 20, 45, 45, 0,
              0, 0, 127, 0,  6, 90, 100, 45,  0, 64, 0, 0, 0, 98, 64, 0,
              0, 0, 64, 50, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // Deux opérateurs, une ville vide
    { "Détroit", TOUT(3, 3, 24, 50, 0, 0, 0, 1,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 80, 60, 40,  0, 64, 0, 0, 0, 126, 64, 0,
              2, 30, 96, 40, 0, 40, 90, 0,   0, 55, 15, 40, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // L'esclave monte et descend avec le tempo
    { "Sync grave", TOUT(0, 0, 31, 50, 100, 0, 20, 2,   0, 72, 20, 64, 20, 45, 70, 0,
              0, 0, 127, 0,  0, 0, 127, 40,  0, 64, 0, 0, 0, 80, 64, 0,
              1, 0, 90, 0, 0, 40, 90, 0,   0, 72, 30, 45, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 9, 0, 20, 30, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le triangle d'une vieille console, à quatre bits
    { "Basse console", TOUT(2, 2, 24, 50, 0, 0, 0, 1,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 0, 127, 15,  0, 64, 0, 0, 0, 105, 64, 0,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 85, 0, 0) },
    // Elle coasse à chaque note
    { "Grenouille", TOUT(1, 0, 24, 50, 40, 80, 0, 1,   1, 56, 90, 100, 30, 45, 70, 0,
              0, 52, 0, 40,  0, 72, 40, 35,  0, 64, 0, 0, 0, 127, 64, 0,
              0, 0, 64, 80, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              80, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // --- Claviers et cordes pincées
    { "Pluck",       SON(0, 1, 36, 54, 40, 30, 0, 0,  0, 45, 40, 100, 64, 60, 0, 0,
                        0, 68, 0, 60,    0, 78, 0, 72,     0, 0, 0, 0, 0, 95, 64, 50, PLUS_DEFAUT) },
    { "Piano FM",    SON(3, 3, 24, 51, 10, 0, 0, 0,   0, 127, 0, 64, 0, 80, 0, 0,
                        0, 85, 15, 70,   0, 100, 30, 75,   0, 0, 0, 0, 0, 95, 64, 30,
                        MODE_FM, 25, 95, 0, 0, 40, 90, 0) },
    { "Clavecin",    SON(1, 0, 36, 50, 60, 40, 0, 0,  0, 95, 10, 80, 64, 30, 0, 0,
                        0, 70, 0, 60,    0, 85, 0, 70,     0, 0, 0, 0, 0, 90, 64, 35, PLUS_DEFAUT) },
    { "Marimba",     SON(3, 3, 48, 50, 0, 0, 0, 0,    0, 127, 0, 64, 0, 60, 0, 0,
                        0, 48, 0, 45,    0, 82, 0, 78,     0, 0, 0, 0, 0, 105, 64, 30,
                        MODE_FM, 0, 90, 0, 0, 40, 90, 0) },
    { "Vibraphone",  SON(3, 3, 36, 50, 15, 0, 0, 0,   0, 127, 0, 64, 0, 50, 0, 0,
                        0, 0, 127, 0,    0, 100, 0, 95,    4, 92, 0, 0, 0, 95, 64, 45,
                        0, 0, 64, 0, 0, 40, 90, 70) },
    // FM à 1:1 : l'indice part de 2,7 radians et retombe en 0,3 s (la lame
    // frappée), le son s'éteint en 2 s, trémolo de 2,8 Hz.
    { "Piano élec.", SON(3, 3, 24, 51, 0, 0, 0, 0,    0, 100, 0, 64, 30, 60, 62, 0,
                        0, 78, 20, 70,   0, 105, 0, 72,    4, 85, 0, 0, 0, 90, 64, 35,
                        MODE_FM, 18, 84, 0, 0, 40, 90, 40) },
    // Carré étroit (16 %) et scie à l'octave, filtre résonant qui claque à
    // la vélocité, étouffé dès qu'on lâche.
    { "Clavinet",    SON(1, 0, 36, 50, 35, 95, 0, 0,  0, 70, 45, 92, 80, 90, 71, 0,
                        0, 55, 25, 30,   0, 80, 70, 35,    0, 0, 0, 0, 0, 80, 64, 15, PLUS_DEFAUT) },
    // FM inharmonique (3,6:1) dont l'indice retombe en 18 ms : la lame
    // pincée, puis un sinus qui sonne 0,7 s.
    { "Kalimba",     SON(3, 3, 46, 54, 0, 0, 0, 0,    0, 127, 0, 64, 0, 50, 0, 0,
                        0, 40, 0, 40,    0, 90, 0, 82,     0, 0, 0, 0, 0, 98, 64, 40,
                        MODE_FM, 6, 100, 0, 0, 40, 90, 0) },
    // Triangle et sinus à l'octave, pincés doucement, qui sonnent encore
    // une seconde après le relâché.
    { "Harpe",       SON(2, 3, 36, 50, 40, 0, 0, 0,   0, 85, 10, 80, 64, 60, 0, 0,
                        0, 70, 0, 60,    5, 102, 0, 95,    0, 0, 0, 0, 0, 100, 64, 50, PLUS_DEFAUT) },
    // Un piano électrique joué du bout des doigts
    { "Piano doux", TOUT(3, 3, 24, 52, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 102, 0, 72,  0, 64, 0, 0, 0, 108, 64, 35,
              2, 8, 78, 0, 0, 40, 90, 0,   0, 70, 10, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 86, 0, 0, 0, 0, 25, 0, 0, 0, 0, 0, 0, 0) },
    // La lame qui râle quand on tape fort
    { "Wurli", TOUT(1, 3, 24, 50, 60, 10, 0, 0,   0, 62, 10, 88, 60, 45, 60, 0,
              0, 62, 10, 50,  0, 96, 0, 60,  0, 64, 0, 0, 0, 107, 64, 20,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              100, 0,  0, 0,  4, 94, 0, 0, 0, 0, 40, 0, 0, 0, 0, 0, 0, 0) },
    // Le piano des ballades de 1986
    { "Piano DX", TOUT(3, 3, 48, 51, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 104, 0, 76,  0, 64, 0, 0, 0, 111, 64, 45,
              2, 6, 92, 0, 1, 12, 90, 0,   0, 48, 5, 50, 0, 64, 0, 64, 0, 64,
              60, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // De petites tiges de fer
    { "Piano jouet", TOUT(3, 3, 43, 56, 40, 0, 0, 0,   2, 40, 0, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  0, 78, 0, 70,  0, 64, 0, 0, 0, 127, 64, 25,
              0, 0, 68, 0, 0, 40, 90, 0,   0, 15, 0, 15, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 20, 0, 0) },
    // Un piano de saloon, jamais accordé
    { "Bastringue", TOUT(0, 1, 24, 64, 50, 40, 0, 0,   0, 70, 5, 92, 64, 45, 0, 0,
              0, 66, 10, 60,  0, 90, 0, 55,  0, 64, 0, 0, 0, 127, 64, 15,
              0, 0, 64, 0, 1, 34, 60, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              70, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Des accords plaqués, brillants, un peu durs
    { "Piano house", TOUT(0, 3, 36, 54, 40, 0, 0, 0,   0, 72, 10, 100, 60, 45, 0, 0,
              0, 58, 15, 50,  0, 88, 10, 52,  0, 64, 0, 0, 0, 90, 64, 35,
              0, 0, 64, 0, 1, 14, 80, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              80, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La cabine tourne vite, l'ampli sature
    { "Orgue rock", TOUT(1, 3, 36, 53, 50, 0, 0, 0,   0, 88, 5, 64, 30, 45, 90, 0,
              0, 0, 127, 0,  0, 0, 127, 28,  4, 98, 12, 10, 0, 73, 64, 20,
              0, 0, 64, 70, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 98, 0, 0, 0, 0, 40, 0, 0, 0, 0, 0, 0, 0) },
    // La boîte à dragées
    { "Célesta", TOUT(2, 3, 36, 52, 45, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 88, 0, 82,  0, 64, 0, 0, 0, 124, 64, 55,
              0, 0, 66, 0, 0, 40, 90, 0,   0, 12, 0, 12, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Elle ralentit, elle est un peu fausse
    { "Boîte mus.", TOUT(3, 2, 43, 56, 50, 0, 0, 0,   2, 60, 0, 64, 60, 45, 0, 0,
              0, 0, 127, 0,  0, 92, 0, 86,  6, 60, 5, 0, 0, 127, 64, 55,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 35, 0) },
    // La pulpe du doigt, une corde ronde
    { "Nylon", TOUT(2, 0, 24, 51, 35, 0, 0, 0,   0, 60, 12, 94, 64, 45, 0, 22,
              0, 56, 0, 50,  0, 90, 0, 60,  0, 64, 0, 0, 0, 127, 64, 30,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              60, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 70, 0, 0, 0) },
    // La paume sur les cordes, disco
    { "Guitare muet", TOUT(1, 0, 24, 51, 50, 60, 0, 0,   0, 58, 25, 104, 60, 45, 35, 0,
              0, 40, 0, 30,  0, 58, 0, 40,  0, 64, 0, 0, 0, 127, 64, 35,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              90, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La corde de soie, attaquée par en dessous
    { "Koto", TOUT(0, 2, 36, 52, 45, 0, 0, 0,   0, 76, 50, 94, 70, 45, 25, 0,
              0, 55, 0, 50,  0, 90, 0, 74,  0, 64, 0, 0, 0, 101, 64, 45,
              0, 0, 60, 0, 0, 40, 90, 0,   0, 40, 0, 30, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un bidon accordé, une plage
    { "Steel drum", TOUT(3, 3, 36, 54, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  3, 84, 0, 70,  0, 64, 0, 0, 0, 105, 64, 40,
              2, 28, 80, 0, 0, 40, 90, 0,   6, 60, 20, 55, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 94, 0, 0, 0, 0, 20, 0, 0, 0, 0, 0, 0, 0) },
    // Des lames de bois, très courtes
    { "Xylophone", TOUT(3, 3, 43, 50, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 62, 0, 58,  0, 64, 0, 0, 0, 127, 64, 25,
              2, 4, 104, 0, 0, 40, 90, 0,   0, 26, 0, 26, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Tout un pupitre qui pince
    { "Pizzicato", TOUT(0, 0, 24, 56, 64, 0, 0, 0,   0, 70, 10, 96, 64, 45, 28, 0,
              0, 52, 0, 45,  0, 71, 0, 60,  0, 64, 0, 0, 0, 127, 64, 45,
              0, 0, 64, 0, 1, 30, 110, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Étouffé, il ne laisse que son écho
    { "Pluck sombre", TOUT(0, 1, 12, 54, 50, 0, 0, 0,   3, 40, 45, 98, 50, 45, 0, 0,
              0, 60, 0, 50,  0, 74, 0, 64,  0, 64, 0, 0, 0, 127, 64, 90,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              50, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Clair, large, fait pour les arpèges
    { "Pluck trance", TOUT(0, 0, 36, 58, 50, 0, 0, 0,   0, 60, 25, 112, 64, 45, 20, 0,
              0, 62, 0, 55,  0, 88, 0, 74,  0, 64, 0, 0, 0, 127, 64, 80,
              0, 0, 64, 0, 1, 45, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Une goutte résonante par note
    { "Pluck bulle", TOUT(2, 0, 24, 50, 40, 0, 0, 0,   3, 48, 100, 104, 90, 45, 0, 0,
              0, 48, 0, 45,  0, 66, 0, 60,  0, 64, 0, 0, 0, 127, 64, 65,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // De la FM fine et froide
    { "Pluck verre", TOUT(3, 3, 43, 55, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 78, 0, 76,  0, 64, 0, 0, 0, 127, 64, 85,
              2, 14, 98, 0, 1, 14, 120, 0,   0, 45, 0, 45, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // --- Accords courts
    { "Stab quinte", SON(0, 0, 31, 50, 64, 0, 0, 0,   0, 55, 40, 100, 64, 60, 46, 0,
                        0, 64, 0, 60,    0, 75, 0, 65,     0, 0, 0, 0, 0, 85, 64, 60,
                        0, 0, 64, 0, 1, 25, 100, 0) },
    // Deux scies à 3 centièmes dans un filtre à 2 kHz, plus clair et plus
    // fort à la vélocité : le coup monte en 60 ms, retombe à 60 % et s'éteint
    // en 0,14 s. Des accords en coups courts, ceux de « Rëd Blue ».
    { "Stab doux",   SON(0, 0, 24, 53, 32, 0, 0, 0,   0, 86, 3, 93, 88, 88, 31, 0,
                        0, 3, 7, 40,     56, 44, 72, 68,   0, 0, 0, 0, 0, 90, 64, 64, PLUS_DEFAUT) },
    // Le même, deux voix par note à 12 centièmes de part et d'autre, l'une à
    // gauche et l'autre à droite : dans le morceau, les deux côtés de ces
    // accords n'ont presque rien de commun (corrélation 0,05). Un accord de
    // trois notes prend six voix.
    { "Stab large",  SON(0, 0, 24, 53, 32, 0, 0, 0,   0, 86, 3, 93, 88, 88, 31, 0,
                        0, 3, 7, 40,     56, 44, 72, 68,   0, 0, 0, 0, 0, 90, 64, 64,
                        0, 0, 64, 0, 1, 30, 127, 0) },
    // L'accord des entrepôts de 1991
    { "Rave", TOUT(0, 1, 31, 55, 64, 0, 0, 0,   0, 88, 20, 80, 30, 45, 45, 0,
              0, 60, 40, 50,  0, 74, 60, 45,  0, 64, 0, 0, 0, 70, 64, 35,
              0, 0, 64, 0, 1, 30, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 35, 0, 0) },
    // L'aspirateur : il plonge puis remonte
    { "Hoover", TOUT(1, 0, 12, 58, 60, 40, 35, 0,   0, 96, 10, 64, 30, 45, 0, 0,
              0, 0, 127, 0,  6, 0, 127, 60,  0, 98, 5, 0, 70, 69, 64, 40,
              0, 0, 52, 0, 2, 60, 127, 0,   0, 62, 0, 40, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Cent musiciens sur un seul temps, en huit bits
    { "Orchestre", TOUT(0, 0, 36, 60, 60, 0, 0, 0,   0, 92, 5, 80, 20, 45, 0, 60,
              0, 58, 20, 50,  0, 72, 20, 62,  0, 64, 0, 0, 0, 97, 64, 45,
              0, 0, 64, 80, 1, 55, 110, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 100, 45, 0, 0) },
    // Un coup sourd, puis trois secondes d'écho
    { "Accord dub", TOUT(0, 1, 24, 56, 60, 0, 0, 0,   1, 62, 35, 82, 30, 45, 0, 30,
              0, 58, 0, 55,  0, 66, 0, 62,  0, 64, 0, 0, 0, 127, 64, 125,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le coup d'archet qui répond au chant
    { "Cordes disco", TOUT(0, 0, 36, 58, 50, 0, 0, 0,   0, 96, 5, 74, 40, 45, 0, 0,
              0, 70, 50, 60,  20, 74, 40, 62,  0, 64, 0, 0, 0, 108, 64, 50,
              0, 0, 64, 0, 2, 45, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Court, boisé, il se cale entre les temps
    { "Stab house", TOUT(1, 3, 36, 53, 45, 20, 0, 0,   0, 66, 20, 100, 40, 45, 0, 0,
              0, 50, 0, 45,  0, 64, 0, 52,  0, 64, 0, 0, 0, 108, 64, 60,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // L'orgue de toutes les pistes de danse
    { "Orgue house", TOUT(3, 3, 43, 50, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 74, 30, 34,  0, 64, 0, 0, 0, 69, 64, 35,
              2, 34, 86, 60, 0, 40, 90, 0,   0, 52, 10, 40, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // Deux ondes en anneau, sec et faux
    { "Stab métal", TOUT(1, 0, 41, 55, 100, 0, 0, 0,   0, 84, 30, 84, 30, 45, 40, 0,
              0, 52, 0, 45,  0, 62, 0, 55,  0, 64, 0, 0, 0, 90, 64, 50,
              3, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0) },
    // Le coup saturé d'un sound system
    { "Stab tek", TOUT(0, 0, 12, 56, 64, 0, 0, 0,   3, 72, 45, 90, 20, 45, 110, 0,
              0, 48, 20, 35,  0, 60, 40, 32,  0, 64, 0, 0, 0, 69, 64, 45,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 1, 0, 25, 0, 0) },
    // Le filtre siffle sur chaque accord
    { "Stab crié", TOUT(0, 1, 24, 58, 50, 0, 0, 0,   1, 78, 105, 96, 40, 45, 70, 0,
              0, 58, 10, 45,  0, 70, 20, 45,  0, 64, 0, 0, 0, 94, 64, 55,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La section, debout, une croche
    { "Cuivres secs", TOUT(0, 0, 24, 59, 64, 0, 0, 0,   0, 60, 20, 104, 50, 45, 0, 0,
              18, 60, 40, 45,  8, 70, 70, 42,  0, 64, 0, 0, 0, 104, 64, 25,
              0, 0, 62, 0, 1, 30, 90, 0,   0, 30, 0, 25, 0, 64, 0, 64, 0, 64,
              80, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // --- Solos
    { "Lead carré",  SON(1, 1, 24, 56, 64, 40, 30, 2, 0, 80, 40, 75, 64, 40, 76, 0,
                        30, 70, 70, 60,  10, 60, 110, 55,  0, 70, 10, 0, 30, 90, 64, 45, PLUS_DEFAUT) },
    // Deux scies à 7 centièmes, une seule voix par note (la démo n'a que 8
    // voix) ; legato et glisse de 36 ms, vibrato sinus de 5,5 Hz à 12
    // centièmes, le filtre s'ouvre à l'attaque puis se pose, relâche de
    // 0,3 s dans l'écho, qui l'élargit.
    { "Lead chant",  SON(0, 0, 24, 57, 64, 0, 42, 2,  0, 90, 30, 80, 64, 50, 64, 0,
                        0, 78, 55, 70,   22, 80, 110, 78,  4, 100, 13, 0, 0, 82, 64, 70, PLUS_DEFAUT) },
    // Une voix chantée : deux triangles à l'octave dans un filtre passe-bande
    // résonant (un formant vers 2 kHz) et un peu de souffle. Chaque note
    // monte en 90 ms, glisse depuis la précédente et arrive par en dessous
    // (deux demi-tons rattrapés en un dixième de seconde, par l'enveloppe de
    // modulation) ; pas de vibrato. Ajustée sur la voix de « Moon (And It
    // Went Like) » : ses harmoniques, son attaque, sa hauteur à l'entrée de
    // chaque note. La vélocité n'y change rien.
    { "Voix",        SON(2, 2, 36, 50, 70, 40, 58, 0, 1, 85, 105, 64, 30, 0, 46, 42,
                        0, 81, 0, 40,    62, 0, 127, 68,   0, 0, 0, 0, 0, 90, 64, 30,
                        0, 0, 61, 0, 0, 40, 90, 0) },
    { "Sync lead",   SON(0, 0, 31, 50, 100, 0, 25, 2, 0, 95, 20, 64, 40, 40, 0, 0,
                        0, 80, 30, 70,   5, 60, 110, 55,   4, 90, 12, 0, 0, 90, 64, 45,
                        MODE_SYNC, 0, 100, 0, 0, 40, 90, 0) },
    { "Lead FM",     SON(3, 0, 24, 50, 0, 0, 30, 2,   0, 100, 10, 64, 40, 40, 0, 0,
                        0, 80, 60, 60,   5, 60, 110, 55,   4, 92, 10, 0, 0, 85, 64, 45,
                        MODE_FM, 30, 85, 0, 0, 40, 90, 0) },
    { "Cuivres",     SON(0, 0, 24, 56, 64, 0, 0, 0,   0, 55, 25, 85, 64, 70, 46, 0,
                        50, 75, 70, 70,  45, 70, 105, 70,  0, 0, 0, 0, 0, 90, 64, 25, PLUS_DEFAUT) },
    { "Flûte",       SON(3, 2, 36, 50, 15, 0, 0, 0,   0, 95, 0, 70, 64, 40, 0, 58,
                        40, 70, 80, 60,  50, 70, 110, 60,  4, 92, 22, 0, 0, 95, 64, 40, PLUS_DEFAUT) },
    { "Orgue",       SON(3, 3, 36, 50, 50, 0, 0, 0,   0, 127, 0, 64, 0, 0, 64, 0,
                        0, 0, 127, 40,   10, 0, 127, 45,   4, 70, 4, 0, 0, 85, 64, 20, PLUS_DEFAUT) },
    // Carré et scie à l'octave, deux voix à 23 centièmes l'une de l'autre :
    // le battement du musette.
    { "Accordéon",   SON(1, 0, 36, 50, 40, 20, 0, 0,  0, 88, 10, 64, 40, 30, 57, 0,
                        0, 0, 127, 0,    45, 70, 118, 50,  0, 80, 0, 0, 15, 85, 64, 25,
                        0, 0, 64, 0, 1, 30, 60, 0) },
    // Sinus et un peu de triangle, legato, glisse de 136 ms, vibrato large
    // (±47 centièmes, 5 Hz).
    { "Thérémine",   SON(3, 2, 24, 50, 15, 0, 70, 2,  0, 100, 0, 64, 0, 20, 0, 0,
                        0, 0, 127, 0,    55, 80, 120, 80,  4, 98, 26, 0, 0, 95, 64, 60,
                        0, 0, 64, 0, 0, 40, 90, 15) },
    // Deux scies à 3 centièmes, l'archet en 90 ms avec son grain (bruit),
    // vibrato de 5,6 Hz.
    { "Violon",      SON(0, 0, 24, 53, 64, 0, 25, 2,  0, 82, 25, 74, 70, 50, 0, 42,
                        60, 85, 80, 70,  62, 80, 115, 75,  4, 100, 18, 6, 0, 112, 64, 50, PLUS_DEFAUT) },
    // Un carré à 50 % (les harmoniques impaires) et un peu de souffle.
    { "Clarinette",  SON(1, 3, 24, 50, 25, 0, 20, 2,  0, 72, 15, 72, 90, 60, 0, 46,
                        45, 80, 60, 60,  48, 70, 118, 58,  4, 96, 14, 4, 0, 92, 64, 40, PLUS_DEFAUT) },
    // Un carré à 25 %, sans filtre ni vélocité, coupé net.
    { "8 bits",      SON(1, 1, 24, 50, 0, 71, 30, 1,  0, 127, 0, 64, 0, 0, 0, 0,
                        0, 0, 127, 0,    0, 80, 100, 20,   0, 104, 18, 0, 0, 78, 64, 30, PLUS_DEFAUT) },
    // La petite boîte grise, une octave trop haut
    { "Solo acide", TOUT(0, 0, 24, 50, 0, 0, 45, 2,   3, 62, 112, 96, 60, 45, 90, 0,
              0, 60, 0, 45,  0, 90, 90, 32,  0, 64, 0, 0, 0, 69, 64, 55,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              90, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Chaque note prend son temps pour arriver
    { "Glissé", TOUT(0, 0, 24, 62, 64, 0, 82, 2,   0, 88, 40, 64, 50, 45, 0, 0,
              0, 0, 127, 0,  8, 0, 127, 55,  4, 98, 9, 0, 0, 127, 64, 55,
              0, 0, 64, 0, 1, 30, 70, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 85,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Le sinus aigu qui plane sur le soleil
    { "West coast", TOUT(3, 0, 36, 53, 48, 0, 64, 2,   0, 92, 5, 64, 50, 45, 0, 0,
              0, 0, 127, 0,  6, 0, 127, 55,  4, 96, 10, 0, 0, 105, 64, 45,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 80,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Quelqu'un siffle dans la rue
    { "Sifflet", TOUT(3, 3, 36, 50, 122, 0, 44, 2,   0, 112, 0, 64, 40, 45, 0, 40,
              0, 0, 127, 0,  34, 0, 127, 48,  4, 96, 12, 0, 0, 79, 64, 60,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 75,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un carré filtré, presque une clarinette
    { "Carré doux", TOUT(1, 2, 24, 53, 40, 0, 24, 2,   0, 68, 10, 72, 70, 45, 0, 0,
              10, 70, 60, 50,  12, 0, 127, 50,  4, 96, 8, 0, 0, 94, 64, 50,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 85,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Trois lampes au rouge
    { "Guitare sat.", TOUT(0, 1, 31, 53, 35, 0, 26, 2,   0, 80, 10, 70, 40, 45, 126, 0,
              0, 80, 60, 60,  0, 105, 90, 50,  4, 98, 11, 0, 0, 89, 64, 50,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 90,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Froid, creux, il tourne en rond
    { "Mental", TOUT(1, 3, 31, 50, 50, 0, 0, 0,   1, 70, 95, 84, 40, 45, 60, 0,
              0, 50, 0, 40,  0, 66, 40, 40,  0, 64, 0, 50, 0, 108, 64, 80,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  2, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // L'archet lourd, le bois qui vibre
    { "Violoncelle", TOUT(0, 0, 24, 53, 50, 0, 24, 2,   0, 70, 25, 72, 50, 45, 0, 30,
              40, 80, 90, 65,  46, 80, 118, 62,  4, 94, 14, 6, 0, 127, 64, 40,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 80,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Plus de souffle que de note
    { "Flûte de pan", TOUT(3, 4, 24, 50, 52, 0, 0, 1,   0, 76, 45, 74, 100, 45, 0, 50,
              0, 50, 40, 45,  24, 70, 105, 58,  4, 92, 8, 0, 0, 101, 64, 70,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 90,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 60, 0, 0, 0) },
    // --- Voix
    // Vingt personnes bouche ouverte
    { "Chœur ah", TOUT(0, 1, 24, 57, 45, 80, 0, 0,   1, 84, 48, 64, 30, 45, 0, 36,
              0, 0, 127, 0,  66, 0, 127, 88,  4, 92, 9, 5, 0, 118, 64, 70,
              0, 0, 64, 0, 2, 45, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 40, 0) },
    // Les mêmes, bouche ronde
    { "Chœur oh", TOUT(2, 0, 24, 56, 45, 0, 0, 0,   1, 58, 72, 64, 20, 45, 0, 30,
              0, 0, 127, 0,  70, 0, 127, 90,  4, 90, 8, 4, 0, 94, 64, 75,
              0, 0, 64, 0, 2, 40, 120, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Une voix seule, haute, un vibrato large
    { "Soprano", TOUT(2, 0, 24, 52, 60, 0, 36, 2,   0, 76, 92, 64, 70, 45, 0, 26,
              0, 0, 127, 0,  52, 0, 127, 66,  4, 98, 22, 8, 0, 106, 64, 80,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 85,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un chant de gorge, le filtre qui chante au-dessus
    { "Moines", TOUT(0, 0, 24, 54, 64, 0, 0, 0,   1, 60, 95, 64, 10, 45, 0, 0,
              0, 0, 127, 0,  72, 0, 127, 90,  6, 48, 0, 40, 0, 111, 64, 80,
              0, 0, 64, 70, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0) },
    // Un robot poli dit l'accord
    { "Vocodeur", TOUT(0, 1, 24, 50, 50, 60, 0, 0,   1, 66, 88, 88, 20, 45, 0, 24,
              24, 58, 60, 40,  8, 0, 127, 35,  4, 64, 0, 40, 0, 83, 64, 30,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  9, 1,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Wa, wa, wa : un tuyau dans la bouche
    { "Voix parlée", TOUT(0, 1, 24, 50, 40, 0, 30, 2,   1, 60, 86, 104, 30, 45, 45, 0,
              38, 66, 20, 45,  4, 0, 127, 38,  0, 64, 0, 0, 0, 89, 64, 35,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // --- Cloches et métal
    { "Verre",       SON(3, 2, 36, 50, 50, 0, 0, 0,   0, 100, 0, 64, 0, 60, 0, 0,
                        0, 60, 0, 60,    0, 75, 0, 75,     0, 0, 0, 0, 0, 100, 64, 60, PLUS_DEFAUT) },
    { "Cloche",      SON(3, 3, 43, 57, 45, 0, 0, 0,   0, 127, 0, 64, 0, 50, 0, 0,
                        0, 0, 127, 0,    0, 92, 0, 90,     0, 0, 0, 0, 0, 100, 64, 60, PLUS_DEFAUT) },
    { "Cloche FM",   SON(3, 3, 46, 50, 0, 0, 0, 0,    0, 127, 0, 64, 0, 40, 0, 0,
                        0, 100, 0, 100,  0, 110, 0, 105,   0, 0, 0, 0, 0, 95, 64, 60,
                        MODE_FM, 30, 100, 0, 0, 40, 90, 0) },
    { "Métal",       SON(3, 3, 41, 57, 127, 0, 0, 0,  0, 127, 0, 64, 0, 40, 0, 0,
                        0, 0, 127, 0,    0, 95, 0, 95,     0, 0, 0, 0, 0, 100, 64, 55,
                        MODE_ANNEAU, 0, 64, 0, 0, 40, 90, 0) },
    // FM inharmonique (√2:1) dont l'indice monte encore 0,7 s après la
    // frappe : le gong s'épanouit, puis sonne 7 s. À jouer grave.
    { "Gong",        SON(3, 3, 30, 57, 10, 0, 0, 0,   0, 95, 0, 64, 0, 40, 0, 0,
                        90, 115, 30, 110, 8, 122, 0, 110,  4, 40, 0, 0, 0, 88, 64, 55,
                        MODE_FM, 45, 84, 0, 0, 40, 90, 20) },
    // FM inharmonique (2,67:1) peu profonde, deux voix à 5 centièmes : elles
    // battent lentement, d'un côté à l'autre, 9 s durant.
    { "Bol",         SON(3, 3, 41, 50, 25, 0, 0, 0,   0, 127, 0, 64, 0, 40, 0, 0,
                        0, 95, 50, 100,  30, 125, 0, 112, 4, 50, 0, 0, 0, 100, 64, 50,
                        MODE_FM, 25, 76, 0, 1, 6, 127, 25) },
    // De petites lames d'acier
    { "Glockenspiel", TOUT(3, 3, 48, 55, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 20,
              0, 14, 0, 14,  0, 90, 0, 88,  0, 64, 0, 0, 0, 96, 64, 50,
              2, 22, 92, 0, 0, 40, 90, 0,   0, 60, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 110, 0, 0, 0) },
    // Un lustre qu'on effleure
    { "Cristal", TOUT(3, 3, 45, 59, 0, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 100, 0, 104,  0, 64, 0, 0, 0, 106, 64, 100,
              2, 12, 90, 0, 1, 24, 127, 0,   0, 80, 0, 80, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un glas, très loin
    { "Glas", TOUT(3, 3, 27, 50, 0, 0, 0, 0,   0, 72, 0, 64, 30, 45, 0, 0,
              0, 0, 127, 0,  2, 118, 0, 112,  0, 64, 0, 0, 0, 74, 64, 85,
              2, 30, 78, 0, 0, 40, 90, 0,   0, 105, 10, 100, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Du bronze, deux lames qui battent
    { "Gamelan", TOUT(3, 3, 40, 62, 45, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  0, 92, 0, 86,  0, 64, 0, 0, 0, 126, 64, 55,
              3, 0, 64, 0, 1, 16, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un doigt mouillé sur le bord des verres
    { "Harm. verre", TOUT(3, 3, 36, 53, 20, 0, 0, 0,   0, 127, 0, 64, 0, 45, 0, 24,
              0, 0, 127, 0,  70, 0, 127, 96,  4, 86, 5, 0, 0, 69, 64, 80,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 90, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 0) },
    // Le carillon du salon, à l'heure pile
    { "Horloge", TOUT(3, 2, 40, 50, 30, 0, 0, 0,   0, 80, 0, 92, 40, 45, 0, 0,
              0, 40, 0, 40,  0, 106, 0, 98,  0, 64, 0, 0, 0, 88, 64, 50,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // --- Percussions
    { "Kick",        SON(3, 3, 24, 50, 0, 0, 0, 1,    0, 127, 0, 64, 0, 60, 86, 0,
                        0, 55, 0, 50,    0, 72, 0, 60,     0, 0, 0, 0, 0, 115, 64, 0,
                        0, 0, 110, 0, 0, 40, 90, 0) },
    { "Caisse",      SON(2, 2, 36, 50, 30, 0, 0, 0,   0, 110, 20, 64, 0, 60, 76, 110,
                        0, 55, 0, 50,    0, 62, 0, 58,     0, 0, 0, 0, 0, 100, 64, 15,
                        0, 0, 80, 0, 0, 40, 90, 0) },
    { "Charley",     SON(4, 4, 24, 50, 64, 0, 0, 0,   2, 100, 20, 64, 0, 60, 0, 0,
                        0, 0, 127, 0,    0, 50, 0, 48,     0, 0, 0, 0, 0, 120, 64, 15, PLUS_DEFAUT) },
    { "Tom",         SON(3, 2, 24, 50, 20, 0, 0, 1,   0, 127, 0, 64, 0, 60, 64, 46,
                        0, 60, 0, 55,    0, 78, 0, 70,     0, 0, 0, 0, 0, 105, 64, 20,
                        0, 0, 90, 0, 0, 40, 90, 0) },
    // Une peau : un sinus et son mode à 1,59, une claque de bruit filtrée en
    // 13 ms, la hauteur qui tombe de deux demi-tons.
    { "Conga",       SON(3, 3, 32, 50, 25, 0, 0, 0,   0, 58, 0, 110, 64, 80, 64, 66,
                        0, 35, 0, 30,    0, 70, 0, 60,     0, 0, 0, 0, 0, 108, 64, 15,
                        0, 0, 67, 0, 0, 40, 90, 0) },
    // Un sinus de 32 ms, et un clic de FM : à jouer aigu.
    { "Clave",       SON(3, 3, 36, 50, 0, 0, 0, 0,    0, 127, 0, 64, 0, 60, 0, 0,
                        0, 25, 0, 25,    0, 48, 0, 40,     0, 0, 0, 0, 0, 124, 64, 20,
                        MODE_FM, 10, 90, 0, 0, 40, 90, 0) },
    // Deux carrés à 6,8 demi-tons l'un de l'autre (550 et 820 Hz sur un C#4)
    // dans un passe-bande.
    { "Cloche vache", SON(1, 1, 31, 30, 64, 0, 0, 0,  1, 72, 20, 64, 64, 50, 0, 0,
                        0, 0, 127, 0,    0, 70, 0, 50,     0, 0, 0, 0, 0, 127, 64, 15, PLUS_DEFAUT) },
    { "Laser",       SON(3, 3, 24, 50, 0, 0, 0, 1,    0, 127, 0, 64, 0, 40, 0, 0,
                        0, 70, 0, 60,    0, 75, 0, 65,     0, 0, 0, 0, 0, 85, 64, 60,
                        0, 0, 127, 0, 0, 40, 90, 0) },
    // --- Bruitages
    // Un sinus qui descend de 20 demi-tons en 55 ms, en trillant (14 Hz) :
    // à jouer aigu.
    { "Oiseau",      SON(3, 3, 24, 50, 0, 0, 0, 0,    0, 127, 0, 64, 0, 30, 0, 0,
                        0, 55, 0, 40,    10, 72, 0, 50,    4, 120, 45, 0, 0, 90, 64, 55,
                        0, 0, 90, 0, 0, 40, 90, 0) },
    // Il monte pendant deux mesures
    { "Montée", TOUT(0, 4, 24, 50, 60, 0, 0, 0,   1, 40, 60, 127, 0, 45, 0, 0,
              116, 0, 127, 60,  60, 0, 127, 40,  0, 64, 0, 0, 0, 110, 64, 50,
              0, 0, 110, 0, 1, 60, 127, 0,   118, 0, 127, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Tout s'effondre
    { "Descente", TOUT(0, 0, 24, 62, 64, 0, 0, 0,   0, 40, 40, 127, 0, 45, 40, 0,
              0, 116, 0, 80,  0, 118, 0, 90,  0, 64, 0, 0, 0, 84, 64, 60,
              0, 0, 120, 0, 1, 50, 127, 0,   0, 114, 0, 90, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Elle passe au bout de la rue
    { "Sirène", TOUT(2, 0, 24, 53, 40, 0, 0, 0,   0, 90, 10, 64, 0, 45, 0, 0,
              0, 0, 127, 0,  20, 0, 127, 60,  0, 64, 118, 0, 0, 61, 64, 70,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  4, 1,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Un mur tombe, la poussière reste
    { "Impact", TOUT(3, 4, 12, 50, 50, 0, 0, 0,   0, 44, 10, 112, 0, 45, 90, 0,
              0, 88, 0, 90,  0, 108, 0, 104,  0, 64, 0, 0, 0, 85, 64, 85,
              0, 0, 118, 0, 0, 40, 90, 0,   0, 56, 0, 50, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) },
    // La main sur le disque, en arrière
    { "Rembobinage", TOUT(0, 1, 36, 55, 50, 0, 0, 0,   1, 60, 50, 118, 0, 45, 0, 0,
              74, 40, 0, 30,  50, 60, 0, 40,  0, 64, 0, 0, 0, 127, 64, 40,
              0, 0, 124, 0, 0, 40, 90, 0,   78, 30, 0, 30, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 35, 0, 0) },
    // --- Textures
    // Une seule masse, qui bouge à peine
    { "Bourdon", TOUT(0, 1, 31, 54, 50, 0, 0, 0,   3, 48, 45, 64, 10, 45, 60, 0,
              0, 0, 127, 0,  92, 0, 127, 108,  6, 36, 0, 45, 0, 90, 64, 60,
              0, 0, 64, 90, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  6, 30, 0, 0, 4, 0, 25, 0, 2, 0, 0, 0, 0, 0) },
    // Un nuage d'insectes, chacun sa note
    { "Essaim", TOUT(0, 0, 25, 80, 64, 0, 0, 0,   1, 86, 30, 64, 40, 45, 0, 0,
              0, 0, 127, 0,  74, 0, 127, 90,  4, 104, 12, 0, 0, 127, 64, 50,
              0, 0, 64, 0, 3, 110, 127, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  0, 0,  4, 96, 0, 0, 6, 20, 0, 0, 0, 0, 0, 0, 0, 0) },
    // Une machine tourne, calée au tempo
    { "Usine", TOUT(1, 4, 24, 50, 45, 0, 0, 0,   0, 60, 60, 64, 10, 45, 90, 0,
              0, 0, 127, 0,  10, 0, 127, 50,  4, 64, 0, 90, 0, 71, 64, 40,
              0, 0, 64, 0, 0, 40, 90, 0,   0, 70, 0, 60, 0, 64, 0, 64, 0, 64,
              0, 0,  11, 0,  1, 64, 9, 0, 0, 0, 80, 0, 0, 1, 0, 45, 0, 0) },
};
const int NB_PREREGLAGES = sizeof(PREREGLAGES) / sizeof(PREREGLAGES[0]);

int prereglage_nomme(const char *nom)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (!strcmp(PREREGLAGES[i].nom, nom))
            return i;
    return 0;
}

void patch_completer(patch_t *p)
{
    static const uint8_t plus[8] = { PLUS_DEFAUT };
    memcpy(&p->p[P_MODE], plus, sizeof(plus));
}

int patch_timbre(const patch_t *p, bool sample)
{
    if (sample)
        return TIMBRE_PANO;
    const bool fm = p->p[P_MODE] == MODE_FM;    // la porteuse y est toujours un sinus
    if (p->p[P_FORME2] == FORME_CARRE || (!fm && p->p[P_FORME1] == FORME_CARRE))
        return TIMBRE_LARGEUR;
    return fm ? TIMBRE_FM : TIMBRE_PANO;
}

// La saturation et le bruit montaient tout droit : dès le premier cran, 3,5 dB de
// plus pour l'une, un souffle à −42 dB pour l'autre. Depuis la version 10, leur
// course est progressive (cuire) ; ici, la valeur d'aujourd'hui de celles d'avant.
void patch_depuis_v9(patch_t *p)
{
    static const uint8_t SATUR[128] =
    {
        0, 19, 23, 27, 31, 34, 37, 40, 43, 45, 46, 49, 51, 53, 55, 57,
        58, 60, 62, 63, 64, 66, 67, 68, 70, 71, 72, 73, 74, 75, 76, 77,
        78, 80, 81, 82, 82, 83, 84, 85, 86, 87, 87, 88, 89, 90, 90, 91,
        92, 93, 93, 94, 95, 95, 96, 96, 97, 98, 98, 99, 100, 100, 101, 101,
        102, 102, 103, 103, 104, 105, 105, 106, 106, 106, 107, 107, 108, 108, 109, 109,
        110, 110, 111, 111, 112, 112, 112, 113, 113, 114, 114, 114, 115, 115, 116, 116,
        117, 117, 117, 118, 118, 118, 119, 119, 119, 120, 120, 121, 121, 121, 121, 122,
        122, 123, 123, 123, 124, 124, 124, 124, 125, 125, 125, 126, 126, 126, 127, 127
    };
    static const uint8_t BRUIT[128] =
    {
        0, 18, 24, 28, 32, 35, 37, 40, 42, 44, 46, 48, 49, 51, 52, 54,
        55, 57, 58, 59, 60, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72,
        73, 74, 75, 76, 76, 77, 78, 79, 80, 81, 81, 82, 83, 84, 84, 85,
        86, 86, 87, 88, 89, 89, 90, 91, 91, 92, 93, 93, 94, 94, 95, 96,
        96, 97, 97, 98, 99, 99, 100, 100, 101, 101, 102, 103, 103, 104, 104, 105,
        105, 106, 106, 107, 107, 108, 108, 109, 109, 110, 110, 111, 111, 112, 112, 113,
        113, 114, 114, 115, 115, 116, 116, 116, 117, 117, 118, 118, 119, 119, 120, 120,
        120, 121, 121, 122, 122, 123, 123, 123, 124, 124, 125, 125, 125, 126, 126, 127
    };
    uint8_t *q = p->p;
    const uint8_t suite[] = { SUITE_PATCH(q[P_FA], q[P_FD], q[P_FS], q[P_FR], q[P_VELOCITE]) };
    _Static_assert(sizeof(suite) == NB_PARAMS - NB_PARAMS_V9, "un réglage ajouté : sa valeur neutre dans SUITE_PATCH");
    memcpy(q + NB_PARAMS_V9, suite, sizeof(suite));
    q[P_SATURATION] = SATUR[borner(q[P_SATURATION], 0, 127)];
    q[P_BRUIT] = BRUIT[borner(q[P_BRUIT], 0, 127)];
    // Sans carré, elle ne menait rien.
    if (patch_timbre(p, false) != TIMBRE_LARGEUR)
        q[P_LFO_LARGEUR] = 0;
}

// Durée d'une enveloppe : de 1 ms (0) à 10 s (127).
static double duree_env(int p)
{
    return 0.001 * pow(10000.0, p / 127.0);
}

#ifdef ESSAI_HOTE
void (*synthe_espion)(int quoi, int a, int b, int c);
#define ESPION(q, a, b, c)                  \
    do                                      \
    {                                       \
        if (synthe_espion)                  \
            synthe_espion(q, a, b, c);      \
    } while (0)
#else
#define ESPION(q, a, b, c) do { } while (0)
#endif

void synthe_init(void)
{
    for (int n = 0; n < 128; n++)
    {
        double f = 440.0 * pow(2.0, (n - 69) / 12.0);
        double inc = f / FREQ_ECH * 4294967296.0;
        T_INC[n] = (uint32_t)(inc + 0.5);
        T_INV[n] = (uint32_t)(281474976710656.0 / inc + 0.5);
    }
    for (int i = 0; i < 256; i++)
    {
        T_FRAC[i] = (uint32_t)(65536.0 * pow(2.0, i / 3072.0) + 0.5);
        T_FRAC_INV[i] = (uint32_t)(65536.0 * pow(2.0, -i / 3072.0) + 0.5);
    }
    for (int i = 0; i < 1024; i++)
        T_SINUS[i] = (int16_t)(32767.0 * sin(2.0 * M_PI * i / 1024.0));
    for (int i = 0; i < 256; i++)
        T_RECIP[i] = (uint32_t)(((uint64_t)1 << 40) / (uint64_t)(513 + 2 * i));
    for (int n = 0; n < 132; n++)
    {
        double f = 440.0 * pow(2.0, (n - 69) / 12.0);
        if (f > 0.45 * FREQ_ECH)
            f = 0.45 * FREQ_ECH;
        T_G[n] = (int32_t)(tan(M_PI * f / FREQ_ECH) * 65536.0 + 0.5);
    }
#if VOIX_EN_PLUS
    // Le calcul fin : la sinusoïde fine, et le filtre demi-bande qui ramène
    // à la fréquence de la DS : un sinus cardinal coupé à la moitié de la
    // bande, fenêtre de Kaiser (β = 8 : −80 dB au-delà de 18 kHz), de somme 1.
    for (int i = 0; i < (1 << SINUS_FIN_BITS); i++)
        T_SINUS_FIN[i] = (int16_t)(32767.0 * sin(2.0 * M_PI * i / (1 << SINUS_FIN_BITS)));
    double h[DECIM_L], somme = 0;
    for (int m = 0; m < DECIM_L; m++)
    {
        int d = m - DECIM_M;
        double r = (double)d / DECIM_M;
        h[m] = (d == 0 ? 0.5 : (d % 2 ? sin(M_PI * d / 2.0) / (M_PI * d) : 0.0)) * bessel_i0(8.0 * sqrt(1.0 - r * r))
               / bessel_i0(8.0);
        somme += h[m];
    }
    for (int m = 0; m < DECIM_L; m++)
        T_DECIM[m] = (int32_t)lround(h[m] / somme * 65536.0);
#endif
#if MACHINE_FORTE
    // Le lecteur fin des samples : un sinus cardinal coupé à la moitié de la
    // fréquence du sample, fenêtre de Kaiser (β = 7,5 : −77 dB), NOYAU_DEMI
    // trames de chaque côté. Il vaut 1 au centre et 0 sur les autres trames :
    // un sample lu à sa racine, trame pour trame, sort tel quel.
    for (int i = 0; i < NOYAU_DEMI * NOYAU_PAR; i++)
    {
        double u = (double)i / NOYAU_PAR, r = u / NOYAU_DEMI;
        double cardinal = i % NOYAU_PAR ? sin(M_PI * u) / (M_PI * u) : (i ? 0.0 : 1.0);
        T_NOYAU[i] = (float)(cardinal * bessel_i0(7.5 * sqrt(1.0 - r * r)) / bessel_i0(7.5));
    }
    T_NOYAU[NOYAU_DEMI * NOYAU_PAR] = T_NOYAU[NOYAU_DEMI * NOYAU_PAR + 1] = 0;
#endif
#if AVEC_GRAINS
    grain_init();
#endif
    for (int p = 0; p < 128; p++)
    {
        double t = duree_env(p);
        double blocs = t * FREQ_ECH / BLOC;
        double att = UN_Q24 / blocs;
        T_ATT[p] = att > UN_Q24 ? UN_Q24 : (att < 1 ? 1 : (int32_t)att);
        T_COEF[p] = (int32_t)(pow(0.001, 1.0 / blocs) * UN_Q24);
        T_DIX_MS[p] = (uint32_t)(t * 10000.0 + 0.5);

        double tg = 0.005 * pow(400.0, p / 127.0);
        T_GLISSE[p] = (int32_t)(pow(0.001, BLOC / (tg * FREQ_ECH)) * UN_Q24);
        T_GLISSE_MS[p] = (uint32_t)(tg * 1000.0 + 0.5);

        double fl = 0.05 * pow(400.0, p / 127.0);
        T_LFO[p] = (uint32_t)(fl * BLOC / FREQ_ECH * 4294967296.0);
        T_LFO_CHZ[p] = (uint32_t)(fl * 100.0 + 0.5);
        T_SATUR[p] = (uint16_t)(256.0 * 2 / 3 * pow(24.0, p / 127.0) + 0.5);
        T_BRUIT[p] = (uint16_t)(32768.0 * pow(p / 127.0, 2.5) + 0.5);

        double fc = 440.0 * pow(2.0, (20.0 + p * 112.0 / 127.0 - 69.0) / 12.0);
        T_COUPURE_HZ[p] = (uint32_t)(fc + 0.5);
    }

    memset(&S, 0, sizeof(S));
    memset(VOIX, 0, sizeof(VOIX));
    S.voix = VOIX;
    S.clic_debut = -1;
    S.echo_long = S.echo_entendu = FREQ_ECH / 4;
    S.echo_calme = ECHO_MAX;        // le tampon est muet
    S.volume = 200;
    S.gain_sortie = S.volume << 7;
    S.voix_limite = VOIX_MAX;
    S.proc = PROC_NORMAL;
    S.kit_gain = S.kit_envoi = 4096;
    S.lfo_trames = LFO_TRAMES_DEFAUT;
    memset(&FUTS, 0, sizeof(FUTS));
    for (int v = 0; v < VOIX_MAX; v++)
    {
        S.voix[v].bruit = 0x12345u + v * 7919u;
        S.voix[v].h1 = S.voix[v].h2 = INT32_MIN;
    }
    static const char *const defaut[NB_PISTES] = { "Pad chaud", "Basse ronde", "Pluck", "Lead carré" };
    for (int p = 0; p < NB_PISTES; p++)
    {
        S.pistes[p].lfo_hasard = 0xC0FFEEu + p;
        S.pistes[p].lfo2_hasard = 0xBADCAFEu + p;
        S.pistes[p].lfo_monte = S.pistes[p].lfo2_monte = UN_Q24;
        S.pistes[p].derniere = -1;
        synthe_patch(p, &PREREGLAGES[prereglage_nomme(defaut[p])].patch);
    }
#if AVEC_GRAINS
    synthe_grain_tempo(0);
    for (int p = 0; p < NB_PISTES; p++)
        S.pistes[p].tete_place = -1;
#endif
#if SAMPLES
    for (int p = 0; p < NB_PISTES; p++)
    {
        synthe_grain_geste(p, -1, -1, -1);
        S.pistes[p].place_suivante = -1;
        S.pistes[p].envers_tour = 1;
    }
#endif
}

#if LABO
uint32_t boucle_tour(uint32_t pas, int blocs)
{
    uint64_t tours = ((uint64_t)pas * blocs + (1u << 31)) >> 32;
    if (!tours)
        tours = 1;          // un LFO très lent tourne encore
    return (uint32_t)(((tours << 32) + blocs / 2) / blocs);
}

// Par-dessus le patch cuit : la pile, ce que MOTION y ajoute, et le LFO au tour
// entier de la boucle fermée.
static void cuire_labo(piste_synthe_t *ps)
{
    const pile_t *q = &ps->pile_reglee;
    const decalage_t *d = &ps->decalage;
    cuit_t *c = &ps->c;

    c->coupure += d->coupure;
    c->volume = (int32_t)(((int64_t)c->volume * (32768 - d->niveau)) >> 15);
    if (d->pano)
    {
        int32_t place = borner(c->pan_d - c->pan_g + (d->pano >> 8), -128, 128);
        c->pan = place;
        c->pan_g = place > 0 ? 128 - place : 128;
        c->pan_d = place < 0 ? 128 + place : 128;
    }

    c->pile = q->voix;
    c->pile_phase = q->phase;
    c->pile_ecart = q->ecart * 256 / 100;
    c->pile_derive = q->derive * 614 / 100;     // 15 centièmes à 100
    c->pile_largeur = borner(q->largeur * 32768 / 100 + d->largeur, 0, 32768);
    c->pile_grave = q->grave * 32768 / 100;
    c->pile_aigu = q->aigu * 32768 / 100;
    // Une voix de la pile partage elle-même son son entre le centre et un côté
    // (rendre_pile) : un côté est alors tout d'un côté.
    c->stereo = c->pile ? 128 : borner(c->stereo + (d->largeur >> 8), 0, 128);

    if (S.boucle)
    {
        c->lfo_pas = boucle_tour(c->lfo_pas, S.boucle);
        c->lfo2_pas = boucle_tour(c->lfo2_pas, S.boucle);
    }
}
#endif

// L'avance d'un LFO par bloc : à sa vitesse, ou calé au tempo.
static uint32_t lfo_allure(int vitesse, int tempo)
{
    if (!tempo)
        return T_LFO[vitesse];
    return (uint32_t)((((uint64_t)LFO_TEMPOS[tempo] * BLOC << 32) / LFO_CYCLE) / (uint32_t)(S.lfo_trames ? S.lfo_trames : LFO_TRAMES_DEFAUT));    // la box règle sans synthe_init
}

// Le pas de son fondu d'entrée (P_LFO_DEPART), et la durée qu'on en dit : de 20 ms à
// 10 s, sur la course des enveloppes.
#define DEPART_ENV(d) (40 + (d) * 87 / 127)

static int32_t lfo_entree(int depart)
{
    return depart == 0 ? 0 : (depart == 1 ? UN_Q24 : T_ATT[DEPART_ENV(depart)]);
}

// Ce que le rendu lit d'un patch.
static void cuire(piste_synthe_t *ps)
{
    const uint8_t *p = ps->patch.p;
    cuit_t *c = &ps->c;

    static const int32_t GAIN_UNISSON[4] = { 128, 96, 80, 70 };

    c->forme1 = p[P_FORME1];
    c->forme2 = p[P_FORME2];
    c->filtre = p[P_FILTRE];
    c->jeu = p[P_JEU];
    c->lfo_forme = p[P_LFO_FORME];
    c->ecart2 = (p[P_DEMITONS] - 24) * 256 + (p[P_DESACCORD] - 50) * 256 / 100;
    c->m2 = p[P_MIX] * 128 / 127;
    c->m1 = 128 - c->m2;
    c->bruit = T_BRUIT[p[P_BRUIT]];
    c->bruit_env = p[P_BRUIT_ENV] * 32768 / 127;
    c->largeur = 32768 - p[P_LARGEUR] * 29491 / 127;
    c->coupure = 20 * 256 + p[P_COUPURE] * 112 * 256 / 127;
    c->k = 131072 - p[P_RESO] * (131072 - 5243) / 127;
    if (c->filtre == FILTRE_BAS_24)
        c->k = (int32_t)sqrtf(65536.0f * c->k);     // deux filtres de suite : à eux deux, la même pointe
    c->env_filtre = (p[P_ENV_FILTRE] - 64) * 288;
    c->suivi = p[P_SUIVI] * 128 / 127;
    c->vel = p[P_VELOCITE];
    c->vel_f = p[P_VEL_FILTRE];
    c->vel_h = p[P_VEL_HAUTEUR];
    c->sat = p[P_SATURATION] ? T_SATUR[p[P_SATURATION]] : 0;
    c->sat_sorte = p[P_SATUR_SORTE];
    c->sub_sorte = p[P_SUB_SORTE];
    c->phase = p[P_PHASE];
    c->derive = p[P_DERIVE] * 77 / 127;     // 30 centièmes au plus
    // Le lo-fi : des marches de plus en plus hautes (de 16 bits à moins de 4), et une
    // valeur tenue 2, 4 puis 8 trames à chaque quart de la course.
    c->lofi = p[P_LOFI] ? 2 << (p[P_LOFI] * 23 / 127 / 2) : 0;
    if (p[P_LOFI] * 23 / 127 & 1)
        c->lofi += c->lofi / 2;
    c->lofi_inv = c->lofi ? 65536 / c->lofi : 0;
    c->lofi_tient = 1 << (p[P_LOFI] >> 5);
    c->fa = T_ATT[p[P_FA]];
    c->fd = T_COEF[p[P_FD]];
    c->fs = p[P_FS] * (UN_Q24 / 127);
    c->fr = T_COEF[p[P_FR]];
    c->ft = p[P_FT] ? T_ATT[p[P_FT]] : 0;
    c->fc = p[P_FC] - COURBE_DROITE;
    c->aa = T_ATT[p[P_AA]];
    c->ad = T_COEF[p[P_AD]];
    c->as = p[P_AS] * (UN_Q24 / 127);
    c->ar = T_COEF[p[P_AR]];
    c->at = p[P_AT] ? T_ATT[p[P_AT]] : 0;
    c->ac = p[P_AC] - COURBE_DROITE;
    c->ha = T_ATT[p[P_HA]];
    c->hd = T_COEF[p[P_HD]];
    c->hs = p[P_HS] * (UN_Q24 / 127);
    c->hr = T_COEF[p[P_HR]];
    c->ht = p[P_HT] ? T_ATT[p[P_HT]] : 0;
    c->hc = p[P_HC] - COURBE_DROITE;
    c->glisse = p[P_GLISSE] ? T_GLISSE[p[P_GLISSE]] : 0;
    // Les LFO. La quatrième case de chacun, selon le son : la largeur, l'indice de FM
    // (jusqu'à ±4 radians) ou le pano (d'un bord à l'autre).
#if SAMPLES
    c->timbre = (uint8_t)patch_timbre(&ps->patch, ps->sample.nb_zones != 0);
#else
    c->timbre = (uint8_t)patch_timbre(&ps->patch, false);
#endif
    c->lfo_pas = lfo_allure(p[P_LFO_VITESSE], p[P_LFO_TEMPO]);
    c->lfo_fondu = lfo_entree(p[P_LFO_DEPART]);
    c->lfo2_forme = p[P_LFO2_FORME];
    c->lfo2_pas = lfo_allure(p[P_LFO2_VITESSE], p[P_LFO2_TEMPO]);
    c->lfo2_fondu = lfo_entree(p[P_LFO2_DEPART]);
    c->lfo2_hauteur = (p[P_LFO2_HAUTEUR] * p[P_LFO2_HAUTEUR] / 127) * 24;
    c->lfo2_filtre = p[P_LFO2_FILTRE] * 97;
    c->tremolo2 = p[P_LFO2_VOLUME] * 258;
    c->lfo2_largeur = c->timbre == TIMBRE_LARGEUR ? p[P_LFO2_TIMBRE] * 232 : 0;
    c->lfo_indice = c->timbre == TIMBRE_FM ? p[P_LFO_LARGEUR] * 657 : 0;
    c->lfo2_indice = c->timbre == TIMBRE_FM ? p[P_LFO2_TIMBRE] * 657 : 0;
    c->lfo_pano = c->timbre == TIMBRE_PANO ? p[P_LFO_LARGEUR] * 128 / 127 : 0;
    c->lfo2_pano = c->timbre == TIMBRE_PANO ? p[P_LFO2_TIMBRE] * 128 / 127 : 0;
    c->lfo_sert = 0;
    if (p[P_LFO_HAUTEUR] | p[P_LFO_FILTRE] | p[P_LFO_LARGEUR] | p[P_TREMOLO] | c->lfo_fondu)
        c->lfo_sert |= LFO_PREMIER;
    if (p[P_LFO2_HAUTEUR] | p[P_LFO2_FILTRE] | p[P_LFO2_VOLUME] | p[P_LFO2_TIMBRE])
        c->lfo_sert |= LFO_SECOND;
    if (!c->lfo_sert)
    {
        ps->m_hauteur = ps->m_filtre = ps->m_largeur = ps->m_indice = 0;
        ps->m_volume = 32768;
    }
    c->lfo_hauteur = (p[P_LFO_HAUTEUR] * p[P_LFO_HAUTEUR] / 127) * 24;
    c->lfo_filtre = p[P_LFO_FILTRE] * 97;
    c->lfo_largeur = c->timbre == TIMBRE_LARGEUR ? p[P_LFO_LARGEUR] * 232 : 0;
    c->volume = p[P_VOLUME] * p[P_VOLUME] * 2;
    int pan = p[P_PAN];
    c->pan_g = pan <= 64 ? 128 : (127 - pan) * 128 / 63;
    c->pan_d = pan >= 64 ? 128 : pan * 2;
    c->pan = c->pan_d - c->pan_g;
    c->echo = p[P_ECHO] * 128 / 127;

    c->mode = p[P_MODE];
    c->unisson = p[P_UNISSON];
    // FM : un indice de 0 à 8 radians (au carré : plus fin en bas), l'unité
    // étant 2^17 / 2π par radian ; l'enveloppe ajoute jusqu'à ±8 radians.
    // Ailleurs, l'enveloppe mène la hauteur, jusqu'à ±48 demi-tons.
    c->fm = p[P_FM] * p[P_FM] * 1035 / 100;
    c->env_mod = (p[P_ENV_MOD] - 64) * (c->mode == MODE_FM ? 2649 : 195);
    c->sub = p[P_SUB] * 128 / 127;
    c->ecart_uni = p[P_ECART] * 128 / 127;      // jusqu'à 50 centièmes
    c->stereo = p[P_STEREO] * 128 / 127;
    c->tremolo = p[P_TREMOLO] * 258;
    c->gain_uni = GAIN_UNISSON[c->unisson & 3];
#if LABO
    cuire_labo(ps);
#endif
}

static void accorder_jeu(const piste_synthe_t *son);

void synthe_param(int piste, int id, int valeur)
{
    if (piste < 0 || piste >= NB_PISTES || id < 0 || id >= NB_PARAMS)
        return;
    piste_synthe_t *ps = &S.pistes[piste];
    ps->patch.p[id] = (uint8_t)borner(valeur, 0, PARAMS[id].max);
    cuire(ps);
    if (id == P_JEU || id == P_UNISSON)
        accorder_jeu(ps);
}

void synthe_patch(int piste, const patch_t *patch)
{
    if (piste < 0 || piste >= NB_PISTES)
        return;
    piste_synthe_t *ps = &S.pistes[piste];
    for (int i = 0; i < NB_PARAMS; i++)
        ps->patch.p[i] = (uint8_t)borner(patch->p[i], 0, PARAMS[i].max);
    cuire(ps);
    accorder_jeu(ps);
    ps->volume = ps->c.volume;      // un son entier change d'un coup, son volume aussi
    for (int cote = 0; cote < NB_COTES; cote++)
        mix_figer(ps, cote);
#if SAMPLES
    ps->etale = ps->etale_avant = ps->c.stereo << 7;
#endif
}

const patch_t *synthe_lire_patch(int piste)
{
    return &S.pistes[borner(piste, 0, NB_PISTES - 1)].patch;
}

#if SAMPLES
// Pourquoi une voix (re)prend sa source : une note qui commence, une note qui
// change sans repartir (legato), ou un autre sample.
enum { SOURCE_DEBUT, SOURCE_SUITE, SOURCE_CHANGEE };

// La source d'une voix d'après sa piste et sa note : les oscillateurs, ou la
// zone du sample. Une voix qui sonnait déjà garde ce que sa source a donné en
// dernier (fin_g, fin_d) : le rendu résorbe l'écart avec la nouvelle
// (raccorder). Rien n'est lu ici des échantillons, ni des anciens ni des
// nouveaux.
#if AVEC_GRAINS
static uint32_t graine_suivante(void)
{
    return S.grain_graine ^ (++S.grain_partis * 0x9E3779B9u);
}

// Un nuage pour cette voix : neuf, ou celui de sa piste, que ses autres voix
// jouent peut-être déjà. « garde » : elle en avait un et change de source ; il
// repart plein, la tête où elle était.
static void partir_en_nuage(voix_t *v, const piste_synthe_t *son, bool garde)
{
    grain_nuage_t *n = nuage_de(v);
    v->nuage = 1;
    v->nuage_entre = 0;
    if (garde)
    {
        grain_oublier(n, 0);
        grain_oublier(n, 1);
        (son->grain[G_NUAGE] ? &S.pistes[v->piste].tete : &n->tete)->neuf = true;
        return;
    }
    if (!son->grain[G_NUAGE])
    {
        grain_partir(n, graine_suivante());
        return;
    }
    grain_partir(n, 0);
    piste_synthe_t *ps = &S.pistes[v->piste];
    bool autres = false;
    for (int i = 0; i < VOIX_MAX; i++)
        autres |= &S.voix[i] != v && S.voix[i].etat != VOIX_LIBRE && S.voix[i].piste == v->piste && en_nuage(&S.voix[i]);
    if (!autres)
        grain_tete_partir(&ps->tete, graine_suivante());
    else
        v->nuage_entre = !ps->tete.neuf;
    if (!autres || v->nuage_place >= 0)
    {
        ps->tete_place = v->nuage_place;
        ps->tete.avance[0] = ps->tete.avance[1] = 0;
    }
}
#endif

// Comment se lit le sample d'une piste : ce que demande son bloc, si cette
// machine et ce sample le peuvent ; d'un trait sinon.
static int lecture_de(const piste_synthe_t *son)
{
    int l = son->grain[G_LECTURE];
    if (l == LECTURE_TABLE)
        return son->sample.cycle ? LECTURE_TABLE : LECTURE_TRAIT;
    return AVEC_GRAINS ? l : LECTURE_TRAIT;
}

// Le sens d'une voix lue d'un trait. Un pas sur deux : il change à chaque note de la
// piste, la première à l'endroit ; celles d'un même bloc (un accord, un unisson) vont
// ensemble : une voix dont l'avance reste à calculer vient de partir. « neuve » : une
// note commence, sinon la voix prend le sens de la dernière.
static uint8_t sens_de_note(const voix_t *v, bool neuve)
{
    const int mode = son_de(v->piste)->envers;
    if (mode != 2)
        return mode ? SENS_ENVERS : SENS_ENDROIT;
    piste_synthe_t *ps = &S.pistes[v->piste];
    for (int i = 0; i < VOIX_MAX && neuve; i++)
    {
        const voix_t *w = &S.voix[i];
        neuve = w == v || w->etat == VOIX_LIBRE || w->piste != v->piste || !w->zone || w->zone == ZONE_FINIE || w->pas;
    }
    ps->envers_tour ^= neuve;
    return ps->envers_tour ? SENS_ENVERS : SENS_ENDROIT;
}

#if AVEC_BANDE
const voix_t *bande_meneuse(const bande_piste_t *b)
{
    const voix_t *derniere = NULL;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && en_bande(v) && bande_de(v) == b && (!derniere || v->age > derniere->age))
            derniere = v;
    }
    return derniere;
}

// Plus rien ne la fait tourner : elle est d'un coup à sa vitesse (sous le doigt,
// arrêtée), sans rien garder d'un geste.
static void bande_reposer(bande_piste_t *b)
{
    b->vitesse = b->doigt ? 0 : bande_cible(b);
    b->passe = b->passe_voulu;
    b->manque = b->a_venir = 0;
    b->reste = b->etale = 0;
}

// Une voix (re)prend sa source, ou la bande de sa piste s'allume ou s'éteint : elle
// la lit, ou ne la lit plus. « debut » : sa note commence, et part du bout d'où va la
// bande ; sinon elle continue où elle est, déjà lancée. « defilait » : elle la lisait
// déjà. (Une voix à l'envers, synthe_envers, le reste jusqu'à sa note suivante.)
static void bande_prendre(voix_t *v, bool debut, bool defilait)
{
    bande_piste_t *b = bande_de(v);
    const piste_synthe_t *son = son_de(v->piste);
    const int lecture = lecture_de(son);
    if (v->zone && v->zone != ZONE_FINIE)
    {
        if (!b->marche || lecture != LECTURE_TRAIT)
        {
            if (v->sens == SENS_BANDE)
                v->sens = lecture == LECTURE_TABLE ? SENS_TABLE : SENS_ENDROIT;
        }
        else if (debut || (v->sens != SENS_BANDE && v->sens != SENS_ENVERS))
        {
            v->sens = SENS_ENDROIT;         // pas encore de celles qui la lisent
            if (!defilait && !bande_meneuse(b))
                bande_reposer(b);
            bande_voix_t *t = bande_de_voix(v);
            memset(t, 0, sizeof(*t));
            t->bloc = b->bloc;
            t->neuve = true;
            t->elan = debut && b->spin && !b->doigt ? 0 : UN_Q24;
            const sample_zone_t *z = &son->sample.zones[v->zone - 1];
            if (debut && bande_sienne(b) < 0)
                v->pos = z->tete + z->boucle - 1;
            v->sens = SENS_BANDE;
        }
    }
    // Une note relâchée attendait que sa bande s'arrête : elle n'en lit plus.
    if (v->etat == VOIX_RELACHEE && !en_bande(v))
        v->etape_a = v->etape_f = v->etape_h = ETAPE_RELACHE;
}
#endif

static void prendre_source(voix_t *v, int pourquoi, bool sonnait)
{
    const piste_synthe_t *son = son_de(v->piste);
    const sample_t *s = &son->sample;
    int note = v->note;
#if !LABO
    note += (son->c.ecart2 + 128) >> 8;     // la hauteur demandée, au demi-ton près
#endif
    const int lecture = lecture_de(son);
    int avant = v->zone, zone = s->nb_zones ? sample_zone_de(s, note) + 1 : 0;
    if (zone && lecture == LECTURE_TABLE)
        zone = 1;                           // la table est dans la première
    if (!zone && !avant)
        return;                             // des oscillateurs, comme avant
    if (pourquoi != SOURCE_DEBUT && avant == ZONE_FINIE)
        return;                             // elle s'éteint
    if (pourquoi == SOURCE_SUITE && avant == zone)
        return;                             // la même zone, à une autre hauteur
#if AVEC_BANDE
    const bool defilait = en_bande(v);
#endif

    v->zone = (uint8_t)zone;
    v->pas = 0;
    v->raccord = sonnait ? RACCORD_NEUF : 0;
#if AVEC_GRAINS
    const bool nuage = zone && lecture == LECTURE_GRAINS;
    if (nuage)
    {
        partir_en_nuage(v, son, pourquoi != SOURCE_DEBUT && v->nuage);
    }
    else
    {
        v->nuage = 0;
    }
#endif
    if (zone)
    {
        // Sinon à la même trame : si la zone finit avant, le rendu le voit et
        // la ramène dans la boucle, ou arrête la voix.
        const bool debut = pourquoi == SOURCE_DEBUT || !avant;
        const bool cyclait = !debut && v->sens == SENS_TABLE;
        if (debut)
            v->pos = v->frac = 0;
        if (lecture == LECTURE_TABLE)
        {
            // Dans son cycle, où elle en est ; les voix d'un unisson, comme
            // des oscillateurs, partent chacune de sa place.
            v->sens = SENS_TABLE;
            v->pos = debut && v->uni ? ((v->ph1 >> 16) * s->cycle) >> 16 : v->pos % s->cycle;
            if (!cyclait)
                v->cycle = CYCLE_NEUF;
        }
        else if (debut || cyclait)
        {
            v->sens = sens_de_note(v, pourquoi == SOURCE_DEBUT);
#if !LABO
            const sample_zone_t *z = &s->zones[zone - 1];
            if (debut && v->sens == SENS_ENDROIT && son->patch.p[P_MIX] == DEPART_BOUCLE && z->boucle)
                v->pos = z->tete;
#endif
        }
#if AVEC_GRAINS
        if ((s->canaux == 2 || nuage) && !v->stereo)    // les grains vont des deux côtés
#else
        if (s->canaux == 2 && !v->stereo)
#endif
        {
            // Mono jusqu'ici : ses deux côtés partent du même son.
            v->stereo = 1;
            v->fin_d = v->fin_g;
            v->ic1_d = v->ic1;
            v->ic2_d = v->ic2;
        }
    }
#if AVEC_BANDE
    bande_prendre(v, pourquoi == SOURCE_DEBUT || !avant, defilait);
#endif
}

// L'étalement de l'unisson se suit tant qu'une piste peut avoir des voix stéréo.
static void suivre_etalement(void)
{
    bool stereo = false;
    for (int p = 0; p < NB_PISTES; p++)
        stereo |= S.pistes[p].sample.canaux == 2;
#if AVEC_GRAINS
    for (int p = 0; p < NB_PISTES; p++)
        stereo |= S.pistes[p].sample.nb_zones && S.pistes[p].grain[G_LECTURE] == LECTURE_GRAINS;
#endif
    if (stereo && !S.sample_stereo && !S.stereo_sonne)      // l'étalement ne se suivait pas
        for (int p = 0; p < NB_PISTES; p++)
            S.pistes[p].etale = S.pistes[p].etale_avant = S.pistes[p].c.stereo << 7;
    S.sample_stereo = stereo;
}

bool synthe_sample(int piste, const sample_t *sample)
{
    if (piste < 0 || piste >= NB_PISTES)
        return false;
    piste_synthe_t *ps = &S.pistes[piste];
    bool lisible = sample && sample_valide(sample);
    if (lisible)
        ps->sample = *sample;
    else
        memset(&ps->sample, 0, sizeof(ps->sample));
    cuire(ps);                  // ce que mène la quatrième case de ses LFO
    suivre_etalement();
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && son_de(S.voix[i].piste) == ps)
            prendre_source(&S.voix[i], SOURCE_CHANGEE, true);
    return lisible || !sample;
}

bool synthe_sample2(int piste, const sample_t *sample)
{
    if (piste < 0 || piste >= NB_PISTES)
        return false;
    bool lisible = sample && sample_valide(sample);
#if AVEC_GRAINS
    piste_synthe_t *ps = &S.pistes[piste];
    if (lisible)
        ps->sample2 = *sample;
    else
        memset(&ps->sample2, 0, sizeof(ps->sample2));
    // Les grains de l'ancien s'en vont tout de suite, l'écart se raccorde.
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE || !en_nuage(v) || son_de(v->piste) != ps)
            continue;
        int avant = nuage_de(v)->nb;
        grain_oublier(nuage_de(v), 1);
        if (nuage_de(v)->nb != avant)
            v->raccord = RACCORD_NEUF;
    }
#endif
    return lisible || !sample;
}

bool synthe_fut_sample(int fut, const sample_t *sample)
{
    if (fut < 0 || fut >= NB_FUTS)
        return false;
    bool lisible = sample && sample_valide(sample), boucle = false;
    sample_t s;
    memset(&s, 0, sizeof(s));       // jusqu'aux trous : elle se compare à l'octet
    if (lisible)
    {
        // Tête et boucle d'un seul tenant : jouées une fois.
        const sample_zone_t *z = &sample->zones[0];
        s.frequence = sample->frequence;
        s.canaux = sample->canaux;
        s.nb_zones = 1;
        s.zones[0].ech = z->ech;
        s.zones[0].tete = z->tete + z->boucle;
        boucle = z->boucle != 0;
    }
    if (FUTS.boucle[fut] == boucle && !memcmp(&FUTS.sample[fut], &s, sizeof(s)))
        return lisible || !sample;  // le même : la frappe en cours continue
    // Celle en cours lisait l'autre son : elle s'arrête là.
    S.bat_pos[fut] = S.bat_long[fut];
    memcpy(&FUTS.sample[fut], &s, sizeof(s));
    FUTS.boucle[fut] = boucle;
    return lisible || !sample;
}
#endif

// Le grain (grain.h) : ce que le rendu lit, posé ici.

void synthe_grain(int piste, const uint8_t *bloc)
{
#if SAMPLES
    if (piste < 0 || piste >= NB_PISTES)
        return;
    piste_synthe_t *ps = &S.pistes[piste];
    uint8_t neuf[GRAIN_OCTETS] = { 0 };
    if (bloc)
        memcpy(neuf, bloc, sizeof(neuf));
    grain_borner(neuf);
    const int avant = lecture_de(ps), nuage = ps->grain[G_NUAGE];
    memcpy(ps->grain, neuf, sizeof(neuf));
    const int apres = lecture_de(ps);
    if (avant == apres && (apres != LECTURE_GRAINS || nuage == neuf[G_NUAGE]))
        return;
    suivre_etalement();
    // Une voix qui lisait un sample le lit autrement, depuis le début.
#if AVEC_GRAINS
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && son_de(v->piste) == ps)
            v->nuage = 0;
    }
#endif
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && v->zone && v->zone != ZONE_FINIE && son_de(v->piste) == ps)
            prendre_source(v, SOURCE_DEBUT, true);
    }
#else
    (void)piste;
    (void)bloc;
#endif
}

void synthe_grain_geste(int piste, int place, int taille, int gel)
{
#if SAMPLES
    if (piste < 0 || piste >= NB_PISTES)
        return;
    piste_synthe_t *ps = &S.pistes[piste];
    ps->geste_place = (int8_t)borner(place, -1, 127);
    ps->geste_taille = (int8_t)borner(taille, -1, 127);
    ps->geste_gel = (int8_t)borner(gel, -1, 1);
#else
    (void)piste;
    (void)place;
    (void)taille;
    (void)gel;
#endif
}

void synthe_grain_place(int piste, int place)
{
#if SAMPLES
    if (piste >= 0 && piste < NB_PISTES)
        S.pistes[piste].place_suivante = (int8_t)borner(place, -1, 127);
#else
    (void)piste;
    (void)place;
#endif
}

void synthe_grain_tempo(int trames_par_pas)
{
    const int32_t trames = trames_par_pas > 0 ? borner(trames_par_pas, BLOC, FREQ_ECH * 4) : LFO_TRAMES_DEFAUT;
    if (trames != S.lfo_trames)
    {
        S.lfo_trames = trames;
        for (int p = 0; p < NB_PISTES; p++)
            if (S.pistes[p].patch.p[P_LFO_TEMPO] | S.pistes[p].patch.p[P_LFO2_TEMPO])
                cuire(&S.pistes[p]);
    }
#if AVEC_GRAINS
    S.grain_temps.trames = trames_par_pas > 0 ? trames_par_pas : HORLOGE_BUS / (double)TOPS_PAR_TRAME * 60 / 120 / 4;
#else
    (void)trames_par_pas;
#endif
}

void synthe_grain_pas(int rang, int trame)
{
#if AVEC_GRAINS
    // Le temps n'est jamais remis à zéro : il va à la place la plus proche qui
    // tombe comme ce pas dans une noire (toutes les divisions y tiennent un
    // nombre entier de fois), et ne recule que d'un cheveu.
    const double la = S.grain_suivant + borner(trame, 0, BLOC - 1) / S.grain_temps.trames;
    double pas = ceil(la - 0.5);
    while (((int64_t)pas & 3) != (rang & 3))
        pas++;
    S.grain_suivant += pas - la;
#else
    (void)rang;
    (void)trame;
#endif
}

// Un LFO calé qui tourne sans fin, remis où le veut ce pas : son avance d'un bloc
// s'ajoute avant qu'on l'entende (avancer_lfo). Passer ainsi la fin de son tour tire
// une valeur au hasard, comme d'y arriver.
static void lfo_caler(uint32_t *phase, uint32_t pas, int tempo, uint32_t k, int trame, int32_t *tenu, int32_t *quitte,
                      uint32_t *hasard)
{
    const uint32_t tours = k % LFO_CYCLE * LFO_TEMPOS[tempo] % LFO_CYCLE;
    const uint32_t la = (uint32_t)(((uint64_t)tours << 32) / LFO_CYCLE) - (uint32_t)((uint64_t)pas * (uint32_t)trame / BLOC);
    if (la < *phase && *phase - la > 0x80000000u)
    {
        *quitte = *tenu;
        *tenu = (int32_t)(hasard_suivant(hasard) >> 16) - 32768;
    }
    *phase = la;
}

void synthe_lfo_pas(uint32_t k, int trame)
{
    trame = borner(trame, 0, BLOC - 1);
    for (int p = 0; p < NB_PISTES; p++)
    {
        piste_synthe_t *ps = &S.pistes[p];
        const uint8_t *q = ps->patch.p;
        if (q[P_LFO_TEMPO] && !q[P_LFO_DEPART])
            lfo_caler(&ps->lfo_phase, ps->c.lfo_pas, q[P_LFO_TEMPO], k, trame, &ps->lfo_tenu, &ps->lfo_quitte,
                      &ps->lfo_hasard);
        if (q[P_LFO2_TEMPO] && !q[P_LFO2_DEPART])
            lfo_caler(&ps->lfo2_phase, ps->c.lfo2_pas, q[P_LFO2_TEMPO], k, trame, &ps->lfo2_tenu, &ps->lfo2_quitte,
                      &ps->lfo2_hasard);
    }
}

void synthe_grain_boucle(int piste, uint32_t trames, int pas)
{
#if AVEC_GRAINS
    if (piste < 0 || piste >= NB_PISTES)
        return;
    S.pistes[piste].boucle_trames = pas > 0 ? trames : 0;
    S.pistes[piste].boucle_pas = pas > 0 ? pas : 0;
#else
    (void)piste;
    (void)trames;
    (void)pas;
#endif
}

void synthe_grain_graine(uint32_t graine)
{
#if AVEC_GRAINS
    S.grain_graine = graine;
    S.grain_partis = 0;
    for (int p = 0; p < NB_PISTES; p++)
        grain_graine(&S.pistes[p].tete, graine_suivante());
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && en_nuage(&S.voix[i]))
            grain_graine(&nuage_de(&S.voix[i])->tete, graine_suivante());
#else
    (void)graine;
#endif
}

int synthe_grain_tete(int piste, int *grains)
{
    int nb = 0, tete = -1;
#if SAMPLES
    // Une table d'ondes : le cycle qu'entend la dernière note.
    const voix_t *cyclante = NULL;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && v->piste == piste && v->zone && v->zone != ZONE_FINIE && v->sens == SENS_TABLE
            && v->cycle >= 0 && (!cyclante || v->age > cyclante->age))
            cyclante = v;
    }
    if (cyclante && lecture_de(son_de(piste)) == LECTURE_TABLE)
    {
        const int32_t dernier = cycle_dernier(&son_de(piste)->sample);
        tete = dernier ? (int)((int64_t)cyclante->cycle * 65535 / dernier) : 0;
    }
#endif
#if AVEC_GRAINS
    const voix_t *derniere = NULL;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE || v->piste != piste || !en_nuage(v))
            continue;
        nb += nuage_de(v)->nb;
        if (!derniere || v->age > derniere->age)
            derniere = v;
    }
    if (derniere)
    {
        const bool partage = son_de(piste)->grain[G_NUAGE];
        tete = (int)((partage ? S.pistes[piste].tete.vue[0] : nuage_de(derniere)->tete.vue[0]) * 65535);
    }
#else
    (void)piste;
#endif
    if (grains)
        *grains = nb;
    return tete;
}

void synthe_envers(int piste, int mode)
{
#if SAMPLES
    if (piste < 0 || piste >= NB_PISTES || S.pistes[piste].envers == borner(mode, 0, 2))
        return;
    S.pistes[piste].envers = (uint8_t)borner(mode, 0, 2);
    S.pistes[piste].envers_tour = 1;
#else
    (void)piste;
    (void)mode;
#endif
}

// Ce que rempliront E13, E12 et E21 (PLAN-SAMPLER.md).

void synthe_etouffe(int fut, int groupe)
{
    if (fut >= 0 && fut < NB_FUTS)
        FUTS.groupe[fut] = (uint8_t)borner(groupe, 0, 255);
}

void synthe_begayer(int trames)
{
#if AVEC_BEGAIEMENT
    S.begaie.voulu = trames > 0 ? borner(trames, BEGAIE_MIN, BEGAIE_MAX) : 0;
#else
    (void)trames;
#endif
}

#if AVEC_BEGAIEMENT
// Le son s'arrête net : la boucle aussi, et rien d'avant ne se répétera.
static void begaiement_oublier(void)
{
    memset(&S.begaie, 0, sizeof(S.begaie));
}
#endif

// L'écho granulaire : quatre octets (EG_… de projet.h) → le bloc d'un nuage qui
// lit le tampon de l'écho (echo_en_nuage). Six grains se recouvrent à toute
// taille ; ils se dispersent d'un quart de la leur, et un peu d'un côté à l'autre :
// les répétitions s'effritent d'autant plus que les grains sont longs. Une part sans
// intervalle ne demande rien. La taille à 0, avec un intervalle ou un gel : 100 ms.
void synthe_echo_grain(const uint8_t *reglages)
{
#if AVEC_ECHO_GRAIN
    static const uint8_t RIEN[ECHO_GRAIN_OCTETS];
    const uint8_t *r = reglages ? reglages : RIEN;
    S.eg.marche = r[EG_INTERVALLE] || r[EG_TAILLE] || r[EG_GEL];
    if (!S.eg.marche)
        return;             // (le nuage qui s'en va garde ses réglages)
    uint8_t *b = S.eg.bloc;
    grain_defaut(b);
    b[G_PLACE] = 127;       // le présent ; le temps de l'écho l'en éloigne, à la trame
    b[G_GEL] = r[EG_GEL] != 0;
    if (r[EG_TAILLE])
        b[G_TAILLE] = (uint8_t)borner(r[EG_TAILLE], 0, 127);
    const double ms = grain_taille_dms(b[G_TAILLE]) / 10.0, par_seconde = 6 * 1000 / ms;
    while (b[G_EPAIS] < 3 && par_seconde > 100 * grain_couches(b[G_EPAIS]))
        b[G_EPAIS]++;
    b[G_DENSITE] = (uint8_t)borner((int)lround(127 * log(par_seconde / grain_couches(b[G_EPAIS])) / log(100)), 0, 127);
    b[G_D_PLACE] = (uint8_t)borner((int)lround(1 + 126 * log(ms / 4) / log(500)), 1, 127);
    b[G_D_PAN] = 40;
    b[G_INTERVALLE] = r[EG_INTERVALLE];
    b[G_INT_PART] = (uint8_t)((borner(r[EG_PART], 0, 127) * 100 + 63) / 127);
    grain_borner(b);
#else
    (void)reglages;
#endif
}

void synthe_solo(bool solo)
{
    if (S.solo == solo)
        return;
    synthe_relacher_tout();     // les notes changeraient de son en route
    S.solo = solo;
#if SAMPLES
    for (int i = 0; i < VOIX_MAX; i++)      // et leurs voix, de sample
        if (S.voix[i].etat != VOIX_LIBRE)
            prendre_source(&S.voix[i], SOURCE_CHANGEE, true);
#endif
}

bool synthe_est_solo(void)
{
    return S.solo;
}

void synthe_limiter_voix(int n)
{
    S.voix_limite = borner(n, 1, VOIX_MAX);
}

int synthe_voix_permises(void)
{
    return voix_permises();
}

int synthe_voix_du_mode(void)
{
    return voix_du_mode();
}

// Moins de voix : le rendu fait taire celles en trop, en un bloc
// (couper_en_trop) ; plus : elles s'ouvrent aux notes suivantes.
void synthe_processeur(int proc)
{
    int avant = S.proc;
    S.proc = proc == PROC_LEGER || proc == PROC_HAUT ? (uint8_t)proc : PROC_NORMAL;
#if VOIX_EN_PLUS
    // Le calcul fin repart sans ce que son filtre gardait d'une autre fois.
    if (S.proc != avant && S.proc == PROC_MAX)
        for (int i = 0; i < VOIX_MAX; i++)
            memset(S.voix[i].decim, 0, sizeof(S.voix[i].decim));
#else
    (void)avant;
#endif
}

int synthe_processeur_lu(void)
{
    return S.proc;
}

void synthe_garde_fou_passer(void)
{
    S.garde_fou_passe = true;
}

void synthe_garde_fou(int libre, int son, bool decroche)
{
    if (S.garde_fou_passe)
    {
        S.garde_fou_passe = false;
        return;
    }
    int mode = synthe_voix_du_mode();
    int limite = S.voix_limite < mode ? S.voix_limite : mode;
    if (decroche || (libre < 12 && son >= 35))
    {
        int actives = 0;
        for (int i = 0; i < VOIX_MAX; i++)
            actives += S.voix[i].etat != VOIX_LIBRE && !S.voix[i].coupee;
        int n = (actives < limite ? actives : limite) - (decroche ? 2 : 1);
        limite = n < VOIX_PLANCHER ? VOIX_PLANCHER : n;
    }
    else if (libre > 28 && limite < mode)
    {
        limite++;
    }
    S.voix_limite = limite;
}

void synthe_echo(int trames, int retour, int niveau)
{
    S.echo_long = borner(trames, 1, ECHO_MAX - 1);
    S.echo_retour = borner(retour, 0, 127) * 115 / 127;
    S.echo_niveau = borner(niveau, 0, 127);
}

void synthe_volume(int volume)
{
    S.volume = borner(volume, 0, 127) * 2;
}

void synthe_casque(casque_t mode)
{
    S.casque = (uint32_t)mode < NB_CASQUES ? mode : CASQUE_STEREO;
    S.clic_debut = -1;
    S.clic_reste = 0;
}

void synthe_muet(bool muet)
{
    // Rien n'écrira plus l'écho : il se vide d'un coup (pas dans le calcul du
    // son, qui garde son temps), et le son revenu repart du silence.
    if (muet && !S.muet)
    {
        memset(S.echo, 0, sizeof(S.echo));
        S.echo_calme = ECHO_MAX;
#if AVEC_BEGAIEMENT
        begaiement_oublier();
#endif
    }
    S.muet = muet;
}

bool synthe_est_muet(void)
{
    return S.muet;
}

bool synthe_au_repos(void)
{
    if (S.echo_calme < ECHO_MAX)
        return false;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE)
            return false;
    for (int f = 0; f < NB_FUTS; f++)
        if (synthe_frappe_en_cours(f))
            return false;
    return true;
}

#if LABO
// Le Lab

void synthe_pile(int piste, const pile_t *pile)
{
    if (piste < 0 || piste >= NB_PISTES)
        return;
    piste_synthe_t *ps = &S.pistes[piste];
    pile_t *q = &ps->pile_reglee;
    bool avant = q->voix;
    memset(q, 0, sizeof(*q));
    if (pile)
    {
        q->voix = (uint8_t)borner(pile->voix, 1, PILE_MAX);
        q->ecart = (uint8_t)borner(pile->ecart, 0, PILE_ECART_MAX);
        q->largeur = (uint8_t)borner(pile->largeur, 0, 100);
        q->derive = (uint8_t)borner(pile->derive, 0, 100);
        q->grave = (uint8_t)borner(pile->grave, 0, 100);
        q->aigu = (uint8_t)borner(pile->aigu, 0, 100);
        q->phase = pile->phase == PHASE_CALEE ? PHASE_CALEE : PHASE_LIBRE;
    }
    cuire(ps);
    if (!avant)     // personne ne l'entendait
    {
        ps->pile_largeur = ps->pile_largeur_avant = ps->c.pile_largeur;
        ps->pile_grave = ps->c.pile_grave;
        ps->pile_aigu = ps->c.pile_aigu;
    }
}

void synthe_decaler(int piste, const decalage_t *d)
{
    if (piste < 0 || piste >= NB_PISTES)
        return;
    piste_synthe_t *ps = &S.pistes[piste];
    memset(&ps->decalage, 0, sizeof(ps->decalage));
    if (d)
    {
        ps->decalage.coupure = borner(d->coupure, -(128 << 8), 128 << 8);
        ps->decalage.hauteur = borner(d->hauteur, -(128 << 8), 128 << 8);
        ps->decalage.pano = borner(d->pano, -32768, 32768);
        ps->decalage.largeur = borner(d->largeur, -32768, 32768);
        ps->decalage.niveau = borner(d->niveau, 0, 32768);
    }
    cuire(ps);
}

void synthe_boucle(int blocs, int32_t (*hauteur)(int piste, int blocs))
{
    S.boucle = blocs < 2 ? 0 : borner(blocs, 2, BOUCLE_MAX);
    S.boucle_pos = 0;
    S.boucle_debut = false;
    S.boucle_hauteur = hauteur;
    for (int p = 0; p < NB_PISTES; p++)
    {
        piste_synthe_t *ps = &S.pistes[p];
        ps->lfo_depart = ps->lfo_phase;
        ps->lfo_hasard_depart = ps->lfo_hasard;
        ps->lfo2_depart = ps->lfo2_phase;
        ps->lfo2_hasard_depart = ps->lfo2_hasard;
        ps->lfo_tenu_depart = ps->lfo_tenu;
        ps->lfo_quitte_depart = ps->lfo_quitte;
        ps->lfo2_tenu_depart = ps->lfo2_tenu;
        ps->lfo2_quitte_depart = ps->lfo2_quitte;
        if (S.boucle)       // un fondu d'entrée pas fini ne reviendrait pas au tour suivant
            ps->lfo_monte = ps->lfo2_monte = UN_Q24;
        cuire(ps);
    }
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        memset(v->tour_q, 0, sizeof(v->tour_q));
        memset(v->tour_r, 0, sizeof(v->tour_r));
        for (int k = 0; k < 2; k++)
        {
            v->derive_depart[k] = v->derive[k];
            if (S.boucle)
                v->derive_pas[k] = boucle_tour(v->derive_pas[k], S.boucle);
        }
    }
}

int synthe_boucle_lfo(int piste, int blocs)
{
    const uint8_t *p = S.pistes[borner(piste, 0, NB_PISTES - 1)].patch.p;
    uint32_t pas = lfo_allure(p[P_LFO_VITESSE], p[P_LFO_TEMPO]);
    return (int)((uint64_t)boucle_tour(pas, borner(blocs, 2, BOUCLE_MAX)) * 1000 / pas);
}
#endif

#if AVEC_BANDE
// La bande (TAPE). Ici, ce qu'on lui demande ; ce qui avance de bloc en bloc est au
// rendu (bande_avancer, lire_bande), quand une voix la lit.

#define BANDE_DOUX 4            // blocs : une vitesse changée d'un coup prend au moins 4 ms
#define BANDE_FILE 102          // une bande lâchée file au moins un dixième de seconde
#define BANDE_IMAGE 17          // une image (59,8 par seconde), en blocs

static bande_piste_t *bande_de_piste(int piste)
{
    return &S.bande[borner(piste, 0, NB_PISTES - 1)];
}

// La vitesse à rejoindre a peut-être changé (elle était « avant ») : la bande y va, en
// ligne droite. Sous le doigt, elle attendra qu'il lâche.
static void bande_viser(bande_piste_t *b, int32_t avant)
{
    if (bande_cible(b) != avant && !b->doigt)
        b->reste = b->spin > BANDE_DOUX ? b->spin : BANDE_DOUX;
}

void synthe_bande(int piste, const synthe_bande_t *r)
{
    bande_piste_t *b = bande_de_piste(piste);
    const bool marchait = b->marche;
    const int32_t avant = bande_cible(b);
    b->marche = r != NULL;
    if (r)
    {
        const int usure = borner(r->usure, 0, 100);
        b->propre = borner(r->vitesse, -BANDE_VITE, BANDE_VITE);
        b->spin = borner(r->spin, 0, BANDE_SPIN_MAX);
        if (usure != b->usure || !marchait)
        {
            // Deux passe-bas d'un pôle, de 16 kHz à 1,8 ; le souffle, à −35 dB au plus.
            const double coupure = 16000 * pow(1800.0 / 16000, usure / 100.0);
            b->usure = (uint8_t)usure;
            b->passe_voulu = usure ? (int32_t)(32768 * (1 - exp(-2 * M_PI * coupure / FREQ_ECH))) : BANDE_OUVERTE;
            b->souffle = usure * 6;
        }
        if (marchait)
            bande_viser(b, avant);
    }
    else
    {
        b->main = 0;
        b->doigt = false;
    }
    if (marchait == b->marche)
        return;
    bande_reposer(b);
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && bande_de(&S.voix[i]) == b)
            bande_prendre(&S.voix[i], false, false);
}

void synthe_bande_main(int piste, int touches)
{
    bande_piste_t *b = bande_de_piste(piste);
    const int32_t avant = bande_cible(b);
    b->main = b->marche ? (uint8_t)(touches & (BANDE_FREIN | BANDE_RENVERSE | BANDE_DEMI)) : 0;
    bande_viser(b, avant);
}

int synthe_bande_main_lue(int piste)
{
    return bande_de_piste(piste)->main;
}

void synthe_bande_tirer(int piste, int32_t trames)
{
    bande_piste_t *b = bande_de_piste(piste);
    if (!b->marche)
        return;
    if (!b->doigt)
    {
        // Il la prend à la vitesse qu'on entend : l'élan qui manquait aux notes passe
        // dans la vitesse de la piste, et elles ont toutes le leur.
        const voix_t *v = bande_meneuse(b);
        b->vitesse = v ? (int32_t)(((int64_t)b->vitesse * bande_de_voix(v)->elan) >> 24) : 0;
        for (int i = 0; i < VOIX_MAX; i++)
            if (S.voix[i].etat != VOIX_LIBRE && en_bande(&S.voix[i]) && bande_de(&S.voix[i]) == b)
                bande_de_voix(&S.voix[i])->elan = UN_Q24;
        b->doigt = true;
        b->manque = b->a_venir = 0;
        b->image = BANDE_IMAGE;
    }
    else
    {
        b->image += (borner(b->depuis, BANDE_IMAGE / 2, 3 * BANDE_IMAGE) - b->image) / 4;
    }
    b->depuis = 0;
    b->a_venir += (int64_t)borner(trames, -(1 << 24), 1 << 24) * 65536;
    b->etale = b->image;
}

void synthe_bande_lacher(int piste)
{
    bande_piste_t *b = bande_de_piste(piste);
    if (!b->doigt)
        return;
    b->doigt = false;
    b->reste = b->spin > BANDE_FILE ? b->spin : BANDE_FILE;
}

bool synthe_bande_est(int piste)
{
    return bande_de_piste(piste)->marche;
}

bool synthe_bande_tenue(int piste)
{
    return bande_de_piste(piste)->doigt;
}

int32_t synthe_bande_vitesse(int piste)
{
    const bande_piste_t *b = bande_de_piste(piste);
    const voix_t *v = bande_meneuse(b);
    return v ? (int32_t)(((int64_t)b->vitesse * bande_de_voix(v)->elan) >> 24) : 0;
}
#endif

// La batterie

void (*synthe_attente)(void);
futs_t FUTS;

static bool fut_au_sample(int fut)
{
#if SAMPLES
    return FUTS.sample[fut].nb_zones != 0;
#else
    (void)fut;
    return false;
#endif
}

// La frappe d'un fût s'éteint « trames » trames après son début (déjà rendues
// ou non), en FUT_FONDU ; à moins qu'elle finisse avant.
static void ecourter(int fut, int32_t trames)
{
    if (S.bat_long[fut] - trames <= FUT_FONDU)
        return;
    S.bat_long[fut] = trames + FUT_FONDU;
    FUTS.fondu[fut] = true;
    FUTS.direct[fut] = NULL;
}

// Une frappe coupe, à sa trame, ce qui sonne dans son groupe. Deux frappes à
// la même trame ne se coupent pas ; une autre déjà posée plus loin dans ce
// bloc la coupera.
static void etouffer(int fut)
{
    if (!FUTS.groupe[fut])
        return;
    for (int f = 0; f < NB_FUTS; f++)
    {
        if (f == fut || FUTS.groupe[f] != FUTS.groupe[fut] || !synthe_frappe_en_cours(f))
            continue;
        int32_t trames = S.bat_pos[f] + S.bat_debut[fut] - S.bat_debut[f];
        if (trames > 0)
            ecourter(f, trames);
        else if (trames < 0)
            ecourter(fut, -trames);
    }
}

void synthe_batterie(int fut, int modele, const uint8_t son[NB_SONS_FUT])
{
    fut = borner(fut, 0, NB_FUTS - 1);
    // Le volume (au carré, comme celui des patchs) ne change que le gain.
    int v = borner(son[SON_VOLUME], 0, 127);
    S.bat_volume[fut] = v * v / 63;
    // Pendant un calcul, synthe_attente fait tourner le son, et le séquenceur
    // peut revenir ici (seq_appliquer) : jamais deux calculs l'un dans
    // l'autre ; celui qui manque se fera au prochain appel.
    static bool occupe;
    if (occupe || (FUTS.modele_long[fut] && S.bat_modele[fut] == modele && !memcmp(S.bat_reglages[fut], son, SON_VOLUME)))
        return;
    occupe = true;
    const bool sample = fut_au_sample(fut);      // sa frappe continue
    FUTS.modele_long[fut] = 0;
    if (!sample)
        S.bat_long[fut] = 0;    // se tait pendant le calcul
    memcpy(S.bat_reglages[fut], son, NB_SONS_FUT);
    S.bat_modele[fut] = (uint8_t)modele;
    int n = batterie_calculer(fut, modele, son, S.bat_son[fut], synthe_attente);
    if (!sample)
        S.bat_pos[fut] = S.bat_long[fut] = n;   // une frappe d'avant le calcul ne reprend pas
    FUTS.modele_long[fut] = n;
    occupe = false;
}

void synthe_frappe(int fut, int velocite, int decalage)
{
    fut = borner(fut, 0, NB_FUTS - 1);
    ESPION(ESPION_FRAPPE, fut, velocite, decalage);
    S.bat_pos[fut] = 0;
    S.bat_gain[fut] = (((borner(velocite, 1, 127) * S.bat_volume[fut]) >> 8) * S.kit_gain) >> 12;
    int envoi = (S.bat_echo[fut] * S.kit_envoi) >> 12;
    S.bat_envoi[fut] = envoi < 128 ? envoi : 128;
    S.bat_debut[fut] = borner(decalage, 0, BLOC - 1);
    S.bat_long[fut] = FUTS.modele_long[fut];
    FUTS.lu[fut] = FUTS.direct[fut] = S.bat_son[fut];
    FUTS.fondu[fut] = false;
#if SAMPLES
    if (fut_au_sample(fut))
    {
        const sample_t *s = &FUTS.sample[fut];
        const bool demi = s->frequence == SAMPLE_FREQ_DEMI;
        S.bat_long[fut] = (int32_t)(s->zones[0].tete << demi);
        FUTS.lu[fut] = s->zones[0].ech;
        FUTS.fondu[fut] = FUTS.boucle[fut];
        FUTS.direct[fut] = demi || s->canaux == 2 || FUTS.boucle[fut] ? NULL : s->zones[0].ech;
    }
#endif
    etouffer(fut);
}

void synthe_batterie_echo(int fut, int envoi)
{
    S.bat_echo[borner(fut, 0, NB_FUTS - 1)] = borner(envoi, 0, 127) * 128 / 127;
}

void synthe_batterie_kit(int volume, int envoi)
{
    // Le volume au carré, comme celui des patchs et des fûts : 100 tel quel.
    int v = borner(volume, 0, 127);
    S.kit_gain = v * v * 4096 / 10000;
    S.kit_envoi = borner(envoi, 0, 127) * 4096 / 100;
}

bool synthe_frappe_en_cours(int fut)
{
    fut = borner(fut, 0, NB_FUTS - 1);
    return S.bat_pos[fut] < S.bat_long[fut];
}

const int16_t *synthe_son_batterie(int fut, int *longueur)
{
    fut = borner(fut, 0, NB_FUTS - 1);
    *longueur = FUTS.modele_long[fut];
    return S.bat_son[fut];
}

casque_t synthe_casque_mode(void)
{
    return (casque_t)S.casque;
}

void synthe_clic(int decalage, int niveau)
{
    S.clic_debut = borner(decalage, 0, BLOC - 1);
    S.clic_prochain = niveau;
}

// Voix

static void declencher(voix_t *v)
{
    v->etape_a = v->etape_f = v->etape_h = ETAPE_ATTAQUE;
}

// Les LFO qui partent avec les notes : au début de leur tour, le fondu à refaire.
static void lfo_partir(piste_synthe_t *ps)
{
    if (ps->c.lfo_fondu)
    {
        ps->lfo_phase = 0;
        ps->lfo_monte = 0;
        ps->lfo_quitte = 0;
        ps->lfo_tenu = (int32_t)(hasard_suivant(&ps->lfo_hasard) >> 16) - 32768;
    }
    if (ps->c.lfo2_fondu)
    {
        ps->lfo2_phase = 0;
        ps->lfo2_monte = 0;
        ps->lfo2_quitte = 0;
        ps->lfo2_tenu = (int32_t)(hasard_suivant(&ps->lfo2_hasard) >> 16) - 32768;
    }
}

static void relacher(voix_t *v)
{
    v->etat = VOIX_RELACHEE;
#if AVEC_BANDE
    if (en_bande(v) && bande_de(v)->spin)
        return;             // la bande s'arrête d'abord : lire_bande relâchera ses enveloppes
#endif
    v->etape_a = v->etape_f = v->etape_h = ETAPE_RELACHE;
}

#if LABO
// La pile : ses voix dans l'ordre où elles naissent, qui est aussi celui de ce
// qu'il faut garder quand elles ne tiennent pas toutes : la première, les
// octaves, puis les autres.
static int pile_rang(const cuit_t *c, int u)
{
    if (!c->pile || !u)
        return u;
    int octaves = (c->pile_grave > 0) + (c->pile_aigu > 0);
    if (u > octaves)
        return u - octaves;
    return u == 1 && c->pile_grave ? RANG_GRAVE : RANG_AIGU;
}
#define RANG(c, u) pile_rang(c, u)

static int pile_utilite(const voix_t *v)
{
    return !v->uni ? PILE_MAX + 2 : v->uni >= RANG_GRAVE ? PILE_MAX + 1 : PILE_MAX - v->uni;
}

voix_t *pile_victime(int *combien)
{
    uint8_t n[NB_PISTES][128];
    memset(n, 0, sizeof(n));
    bool pile = false;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat != VOIX_TENUE || v->coupee)
            continue;
        n[v->piste][v->note]++;
        pile |= v->pile_nb;
    }
    if (!pile)
        return NULL;
    // La note d'abord : la mieux servie, et la plus ancienne des mieux servies.
    const voix_t *doyenne = NULL;
    *combien = 0;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat != VOIX_TENUE || v->coupee)
            continue;
        int m = n[v->piste][v->note];
        if (m > *combien || (m == *combien && v->age < doyenne->age))
        {
            doyenne = v;
            *combien = m;
        }
    }
    // Puis sa voix la moins utile. (Les voix d'une note rejouée n'ont pas toutes
    // le même âge : les deux choix ne se font pas en un.)
    voix_t *pire = NULL;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_TENUE && !v->coupee && v->piste == doyenne->piste && v->note == doyenne->note
            && (!pire || pile_utilite(v) < pile_utilite(pire)))
            pire = v;
    }
    return pire;
}

// La place de la voix de rang « rang » dans la pile de sa note. Les rangs vont
// d'un bord à l'autre, pas dans l'ordre : ce qui reste d'une pile dont le
// garde-fou a pris des voix garde sa largeur, et sa hauteur au milieu.
static void pile_placer(voix_t *v, int rang, const cuit_t *c)
{
    static const uint8_t PLACES[PILE_MAX][PILE_MAX] =
    {
        { 0 }, { 0, 1 }, { 1, 0, 2 }, { 1, 3, 0, 2 }, { 2, 0, 4, 1, 3 }, { 2, 5, 0, 4, 1, 3 }, { 3, 0, 6, 1, 5, 2, 4 },
    };
    int n = c->pile;
    v->uni = (uint8_t)rang;
    v->pile_nb = (uint8_t)n;
    v->ecart = 0;           // le sien suit les réglages (pile_hauteur)
    v->place = n > 1 && rang < n ? (int16_t)((2 * PLACES[n - 1][rang] - (n - 1)) * 256 / (n - 1)) : 0;
    v->cote = v->place < 0 ? COTE_GAUCHE : v->place ? COTE_DROITE : COTE_CENTRE;

    // La dérive : deux sinus lents, à 0,07 à 0,2 Hz et 0,23 à 0,55 Hz (2^22 par
    // hertz et par bloc). Calée, celle d'un rang est la même à chaque note.
    uint32_t h = (c->pile_phase == PHASE_CALEE ? rang + 1u : v->age) * 0x9E3779B9u;
    hasard_suivant(&h);
    for (int k = 0; k < 2; k++)
    {
        v->derive[k] = hasard_suivant(&h);
        v->derive_pas[k] = k ? 964690 + hasard_suivant(&h) % 1342177 : 293601 + hasard_suivant(&h) % 545259;
        if (S.boucle)
            v->derive_pas[k] = boucle_tour(v->derive_pas[k], S.boucle);
        v->derive_depart[k] = v->derive[k] - v->derive_pas[k] * (uint32_t)S.boucle_pos;
    }
}
#else
#define RANG(c, u) (u)
#endif

static int unisson_de(const cuit_t *c)
{
    int u = c->unisson + 1;
#if LABO
    if (c->pile)
        u = c->pile + (c->pile_grave > 0) + (c->pile_aigu > 0);
#endif
    int permises = voix_permises();
    return u < permises ? u : permises;
}

// Une voix pour le rang « uni » de la note : la même si elle sonne encore,
// sinon une libre tant que le mode et le garde-fou le permettent, sinon la
// plus faible des relâchées, sinon la plus ancienne.
static voix_t *allouer(int piste, int note, int uni)
{
    voix_t *meilleure = NULL;
    int actives = 0;

    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE)
            continue;
        if (v->piste == piste && v->note == note && v->uni == uni)
            return v;
        actives += !v->coupee;
    }
    if (actives < voix_permises())
        for (int i = 0; i < VOIX_MAX; i++)
            if (S.voix[i].etat == VOIX_LIBRE)
                return &S.voix[i];
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_RELACHEE && (!meilleure || v->env_a < meilleure->env_a))
            meilleure = v;
    }
    if (meilleure)
        return meilleure;
#if LABO
    // Une pile : les notes tenues se partagent les voix. Celle qui naît en prend
    // à la mieux servie tant qu'elle en a moins qu'elle ; au-delà, rien (NULL).
    int combien, siennes = 0;
    voix_t *pire = pile_victime(&combien);
    if (pire)
    {
        for (int i = 0; i < VOIX_MAX; i++)
            siennes += S.voix[i].etat == VOIX_TENUE && S.voix[i].piste == piste && S.voix[i].note == note;
        return siennes && combien <= siennes + 1 ? NULL : pire;
    }
#endif
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && (!meilleure || v->age < meilleure->age))
            meilleure = v;
    }
    if (!meilleure)
        meilleure = &S.voix[0];
    return meilleure;
}

// La voix de rang « uni » d'une piste mono (la plus récente).
static voix_t *voix_mono(int piste, int uni)
{
    voix_t *trouvee = NULL;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && v->piste == piste && v->uni == uni)
        {
            if (!trouvee || v->age > trouvee->age)
                trouvee = v;
        }
    }
    return trouvee;
}

// La place d'une voix dans l'unisson : son désaccord et son côté.
static void placer(voix_t *v, int uni, int n, const cuit_t *c)
{
    static const uint8_t COTES[4][4] =
    {
        { COTE_CENTRE },
        { COTE_GAUCHE, COTE_DROITE },
        { COTE_GAUCHE, COTE_CENTRE, COTE_DROITE },
        { COTE_GAUCHE, COTE_DROITE, COTE_GAUCHE, COTE_DROITE },
    };
#if LABO
    memset(v->tour_q, 0, sizeof(v->tour_q));    // elle s'accordera à la prochaine boucle fermée
    memset(v->tour_r, 0, sizeof(v->tour_r));
    if (c->pile)
    {
        pile_placer(v, uni, c);
        return;
    }
    v->pile_nb = 0;
#endif
    v->uni = (uint8_t)uni;
    v->cote = COTES[n - 1][uni];
    v->ecart = n > 1 ? c->ecart_uni * (2 * uni - (n - 1)) / (n - 1) : 0;
    if (c->derive)
    {
        uint32_t h = v->age * 0x9E3779B9u;      // d'après le rang de la note : la même suite, le même son
        hasard_suivant(&h);
        v->ecart += (int32_t)(hasard_suivant(&h) >> 16) % (2 * c->derive + 1) - c->derive;
    }
}

static void pile_retirer(piste_synthe_t *ps, int note)
{
    int j = 0;
    for (int i = 0; i < ps->nb_pile; i++)
        if (ps->pile[i] != note)
            ps->pile[j++] = ps->pile[i];
    ps->nb_pile = j;
}

static void pile_ajouter(piste_synthe_t *ps, int note)
{
    pile_retirer(ps, note);
    if (ps->nb_pile == sizeof(ps->pile))
    {
        memmove(ps->pile, ps->pile + 1, sizeof(ps->pile) - 1);
        ps->nb_pile--;
    }
    ps->pile[ps->nb_pile++] = (uint8_t)note;
}

// Un son dont le jeu ou l'unisson vient de changer, sous des notes tenues. En
// mono et en legato, chaque piste qui le joue n'en garde qu'une : la dernière
// jouée continue, sans nouvelle attaque, avec autant de voix que l'unisson en
// donne ; les autres se relâchent, et restent dans la pile tant que leurs
// touches sont tenues. En poly, rien à faire : la note entendue continue ;
// sans voix non plus (la box règle les sons d'un miroir sans synthe_init).
static void accorder_jeu(const piste_synthe_t *son)
{
    if (son->c.jeu == JEU_POLY || !S.voix)
        return;
    int n = unisson_de(&son->c);
    for (int p = 0; p < NB_PISTES; p++)
    {
        if (son_de(p) != son)
            continue;
        const voix_t *derniere = NULL;
        for (int i = 0; i < VOIX_MAX; i++)
        {
            const voix_t *v = &S.voix[i];
            if (v->etat == VOIX_TENUE && v->piste == p && (!derniere || v->age > derniere->age))
                derniere = v;
        }
        if (!derniere)
            continue;
        int note = derniere->note;
        for (int i = 0; i < VOIX_MAX; i++)
        {
            voix_t *v = &S.voix[i];
            if (v->etat != VOIX_TENUE || v->piste != p)
                continue;
            // Son rang est-il de ceux que joue le son ? (Sous LABO, les octaves
            // de la pile ont des rangs à part : sans cela elles se tairaient.)
            bool sien = false;
            for (int u = 0; u < n; u++)
                sien |= RANG(&son->c, u) == v->uni;
            if (v->note == note && sien)
                v->age = ++S.horloge;   // la voix de son rang (voix_mono), devant celles qui s'éteignent
            else
                relacher(v);
        }
    }
}

void synthe_note_on(int piste, int note, int velocite)
{
    if (piste < 0 || piste >= NB_PISTES || note < 0 || note > 127)
        return;
    if (velocite <= 0)
    {
        synthe_note_off(piste, note);
        return;
    }
    ESPION(ESPION_ON, piste, note, velocite);
    // La pile des notes tenues est celle de la piste ; le son, celui de la
    // piste ou de l'instrument unique.
    piste_synthe_t *ps = &S.pistes[piste];
    const cuit_t *c = &son_de(piste)->c;
    int32_t cible = note << 8;
    int n = unisson_de(c);
#if LABO
    uint32_t manquent = 0;      // en mono, les rangs qui ne sonnent pas encore
#endif

    pile_ajouter(ps, note);
    if (c->jeu != JEU_POLY)
    {
        bool trouvee = false;
        for (int u = 0; u < n; u++)
        {
            voix_t *v = voix_mono(piste, RANG(c, u));
#if LABO
            if (!v)
                manquent |= 1u << u;
            else if (v->pile_nb != c->pile)
                placer(v, RANG(c, u), n, c);
#endif
            if (!v)
                continue;
            trouvee = true;
            int lie = c->jeu == JEU_LEGATO && v->etat == VOIX_TENUE;
            v->note = (uint8_t)note;
            v->vel = (uint8_t)velocite;
            v->cible = cible;
            v->etat = VOIX_TENUE;
            v->coupee = 0;
            v->age = ++S.horloge;
            if (!c->glisse)
                v->hauteur = cible;
            if (!lie)
            {
                if (c->derive)
                    placer(v, RANG(c, u), n, c);
                declencher(v);
                lfo_partir(son_de(piste));
            }
#if SAMPLES
            v->nuage_place = ps->place_suivante;
            prendre_source(v, lie && v->zone != ZONE_FINIE ? SOURCE_SUITE : SOURCE_DEBUT, true);
#endif
        }
#if LABO
        // La pile a changé depuis la note d'avant : les voix en trop se
        // relâchent, celles qui manquent naissent plus bas. (Sans pile, avant
        // ou maintenant, rien de tout cela : la règle de TakoTakt DS.)
        for (int i = 0; i < VOIX_MAX; i++)
        {
            voix_t *v = &S.voix[i];
            if (v->etat == VOIX_TENUE && v->piste == piste && v->pile_nb && v->note != note)
                relacher(v);
        }
        if (trouvee && !c->pile)
            manquent = 0;
        trouvee = trouvee && !manquent;
#endif
        if (trouvee)
        {
            ps->derniere = cible;
            return;
        }
    }

    lfo_partir(son_de(piste));
    int32_t depart = (c->glisse && ps->derniere >= 0) ? ps->derniere : cible;
    for (int u = 0; u < n; u++)
    {
#if LABO
        if (manquent && !(manquent >> u & 1))
            continue;
        voix_t *v = allouer(piste, note, RANG(c, u));
        if (!v)
            break;          // les autres notes n'en ont pas plus
#else
        voix_t *v = allouer(piste, note, u);
#endif
#if SAMPLES
        bool sonnait = v->etat != VOIX_LIBRE;
#endif
        if (v->etat == VOIX_LIBRE)
        {
            // Les voix d'un unisson partent de phases différentes : sinon
            // elles s'additionnent d'abord en une seule.
            v->ph1 = u ? hasard_suivant(&v->bruit) : 0;
            // En FM, le modulant part avec la porteuse : d'une note à
            // l'autre le même son (et pas de composante continue à 1:1).
            v->ph2 = c->mode == MODE_FM ? v->ph1 : hasard_suivant(&v->bruit);
            v->ph3 = 0;
            if (c->phase)
                v->ph1 = v->ph2 = 0;
#if LABO
            if (c->pile && c->pile_phase == PHASE_CALEE)
                v->ph1 = v->ph2 = 0;
#endif
            v->ic1 = v->ic2 = 0;
            v->env_a = v->env_f = v->env_h = 0;
            v->gain = 0;
            v->indice = 0;
#if VOIX_EN_PLUS
            memset(v->decim, 0, sizeof(v->decim));
#endif
        }
        v->piste = (uint8_t)piste;
        v->note = (uint8_t)note;
        v->vel = (uint8_t)velocite;
        v->etat = VOIX_TENUE;
        v->coupee = 0;
        v->age = ++S.horloge;
        v->cible = cible;
        v->hauteur = depart;
        placer(v, RANG(c, u), n, c);
        declencher(v);
#if SAMPLES
        v->nuage_place = ps->place_suivante;
        prendre_source(v, SOURCE_DEBUT, sonnait);
#endif
    }
    ps->derniere = cible;
}

void synthe_note_off(int piste, int note)
{
    if (piste < 0 || piste >= NB_PISTES)
        return;
    ESPION(ESPION_OFF, piste, note, 0);
    piste_synthe_t *ps = &S.pistes[piste];
    const cuit_t *c = &son_de(piste)->c;

    // Toutes les voix de la note, quels que soient les rangs d'unisson qui
    // restent (une autre note a pu en prendre une).
    pile_retirer(ps, note);
    bool retour = c->jeu != JEU_POLY && ps->nb_pile > 0;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat != VOIX_TENUE || v->piste != piste || v->note != note)
            continue;
        if (retour)
        {
            // Mono, legato : revenir à la note encore tenue, sans relancer.
            int m = ps->pile[ps->nb_pile - 1];
            v->note = (uint8_t)m;
            v->cible = m << 8;
            if (!c->glisse)
                v->hauteur = v->cible;
            ps->derniere = v->cible;
#if SAMPLES
            prendre_source(v, SOURCE_SUITE, true);
#endif
        }
        else
        {
            relacher(v);
        }
    }
}

void synthe_relacher_tout(void)
{
    ESPION(ESPION_RELACHER, 0, 0, 0);
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE)
            relacher(&S.voix[i]);
    for (int p = 0; p < NB_PISTES; p++)
        S.pistes[p].nb_pile = 0;
#if SAMPLES
    for (int p = 0; p < NB_PISTES; p++)     // un pas sur deux : la prochaine note, à l'endroit
        S.pistes[p].envers_tour = 1;
#endif
}

void synthe_silence(void)
{
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        v->etat = VOIX_LIBRE;
        v->coupee = 0;
        v->etape_a = v->etape_f = v->etape_h = ETAPE_ARRET;
        v->env_a = v->env_f = v->env_h = 0;
        v->gain = 0;
        v->ic1 = v->ic2 = 0;
#if VOIX_EN_PLUS
        memset(v->decim, 0, sizeof(v->decim));
#endif
#if SAMPLES
        oublier_source(v);
#endif
    }
    for (int p = 0; p < NB_PISTES; p++)
        S.pistes[p].nb_pile = 0;
#if SAMPLES
    for (int p = 0; p < NB_PISTES; p++)
        S.pistes[p].envers_tour = 1;
#endif
#if AVEC_BANDE
    for (int p = 0; p < NB_PISTES; p++)     // la main et le stylet lâchent la bande
    {
        S.bande[p].main = 0;
        S.bande[p].doigt = false;
        bande_reposer(&S.bande[p]);
    }
#endif
    for (int f = 0; f < NB_FUTS; f++)
        S.bat_pos[f] = S.bat_long[f];
    memset(S.echo, 0, sizeof(S.echo));
#if AVEC_ECHO_GRAIN
    if (S.eg.gele)              // rien n'écrivait plus : il ne tient plus rien
        S.echo_calme = ECHO_MAX;
    S.eg.gele = false;
    S.eg.neuf = true;
#endif
    S.echo_lp_g = S.echo_lp_d = 0;
    S.dc_xg = S.dc_xd = S.dc_yg = S.dc_yd = 0;
#if AVEC_BEGAIEMENT
    begaiement_oublier();
#endif
}

void synthe_notes(uint8_t notes[128])
{
    memset(notes, 0, 128);
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat == VOIX_TENUE)
            notes[v->note] = v->piste + 1;
    }
}

void synthe_cretes(int *g, int *d)
{
    *g = S.crete_g;
    *d = S.crete_d;
    S.crete_g = S.crete_d = 0;
}

int synthe_voix_actives(void)
{
    int n = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        n += S.voix[i].etat != VOIX_LIBRE;
    return n;
}

int synthe_voix_par_piste(int n[NB_PISTES])
{
    int total = 0;
    for (int t = 0; t < NB_PISTES; t++)
        n[t] = 0;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat != VOIX_LIBRE && v->piste < NB_PISTES)
        {
            n[v->piste]++;
            total++;
        }
    }
    return total;
}

// Affichage des valeurs

static const char *const NOMS_FORMES[] = { "Scie", "Carré", "Tri.", "Sinus", "Bruit" };
static const char *const NOMS_FILTRES[] = { "Bas", "Bande", "Haut", "Bas 24", "Creux" };
static const char *const NOMS_JEUX[] = { "Poly", "Mono", "Legato" };
static const char *const NOMS_LFO[NB_LFO_FORMES] = { "Tri.", "Carré", "Scie", "Hasard", "Sinus", "Rampe", "Dérive", "Pompe" };
static const char *const NOMS_TEMPOS[NB_LFO_TEMPOS] = { "Libre", "4 mes.", "2 mes.", "1 mes.", "1/2", "1/4.", "1/4", "1/8.",
                                                        "1/4 T", "1/8", "1/8 T", "1/16", "1/16 T", "1/32" };
static const char *const NOMS_SUBS[NB_SUBS] = { "Carré", "Sinus", "Carré 2", "Sinus 2" };
static const char *const NOMS_SATURS[NB_SATURS] = { "Douce", "Dure", "Pli" };
static const char *const NOMS_MODES_OSC[NB_MODES_OSC] = { "Mix", "Sync", "FM", "Anneau" };

// Un nombre avec une décimale, virgule à la française : 14 → « 1,4 ».
static void decimale(char *buf, unsigned dixiemes, const char *unite)
{
    if (dixiemes >= 100)
        sprintf(buf, "%u%s", (dixiemes + 5) / 10, unite);
    else
        sprintf(buf, "%u,%u%s", dixiemes / 10, dixiemes % 10, unite);
}

int synthe_param_centre(int id)
{
    switch (PARAMS[id].genre)
    {
        case AFF_DEMITONS: return 24;
        case AFF_CENTS: return 50;
        case AFF_BIPOLAIRE:
        case AFF_PAN: return 64;
        default: return -1;
    }
}

void synthe_texte_valeur(int id, int v, char *buf)
{
    switch (PARAMS[id].genre)
    {
        case AFF_FORME:
            strcpy(buf, NOMS_FORMES[borner(v, 0, 4)]);
            break;
        case AFF_FILTRE:
            strcpy(buf, NOMS_FILTRES[borner(v, 0, 4)]);
            break;
        case AFF_JEU:
            strcpy(buf, NOMS_JEUX[borner(v, 0, 2)]);
            break;
        case AFF_LFO:
            strcpy(buf, NOMS_LFO[borner(v, 0, NB_LFO_FORMES - 1)]);
            break;
        case AFF_TEMPO:
            strcpy(buf, NOMS_TEMPOS[borner(v, 0, NB_LFO_TEMPOS - 1)]);
            break;
        case AFF_SUB:
            strcpy(buf, NOMS_SUBS[borner(v, 0, NB_SUBS - 1)]);
            break;
        case AFF_SATUR:
            strcpy(buf, NOMS_SATURS[borner(v, 0, NB_SATURS - 1)]);
            break;
        case AFF_PHASE:
            strcpy(buf, v ? "Calé" : "Libre");
            break;
        case AFF_MODE:
            strcpy(buf, NOMS_MODES_OSC[borner(v, 0, NB_MODES_OSC - 1)]);
            break;
        case AFF_UNISSON:
            if (v == 0)
                strcpy(buf, "Non");
            else
                sprintf(buf, "%d voix", v + 1);
            break;
        case AFF_ECART:
            sprintf(buf, "%dc", (v * 50 + 63) / 127);
            break;
        case AFF_DEMITONS:
            sprintf(buf, "%+d", v - 24);
            if (v == 24)
                strcpy(buf, "0");
            break;
        case AFF_CENTS:
            sprintf(buf, "%+dc", v - 50);
            if (v == 50)
                strcpy(buf, "0");
            break;
        case AFF_BIPOLAIRE:
            sprintf(buf, "%+d", v - 64);
            if (v == 64)
                strcpy(buf, "0");
            break;
        case AFF_PAN:
            if (v == 64)
                strcpy(buf, "Centre");
            else if (v < 64)
                sprintf(buf, "G %d", 64 - v);
            else
                sprintf(buf, "D %d", v - 64);
            break;
        case AFF_TENUE:
        case AFF_DEPART:
            if (v <= (PARAMS[id].genre == AFF_DEPART))
            {
                strcpy(buf, PARAMS[id].genre == AFF_TENUE ? "Non" : (v ? "Note" : "Libre"));
                break;
            }
            // fallthrough
        case AFF_TEMPS:
        {
            unsigned d = T_DIX_MS[PARAMS[id].genre == AFF_DEPART ? DEPART_ENV(borner(v, 0, 127)) : borner(v, 0, 127)];
            if (d < 10000)
                decimale(buf, d, "ms");
            else
                decimale(buf, d / 1000, "s");
            break;
        }
        case AFF_GLISSE:
        {
            if (v == 0)
            {
                strcpy(buf, "Non");
                break;
            }
            unsigned ms = T_GLISSE_MS[borner(v, 0, 127)];
            if (ms < 1000)
                sprintf(buf, "%ums", ms);
            else
                decimale(buf, ms / 100, "s");
            break;
        }
        case AFF_VITESSE:
        {
            unsigned c = T_LFO_CHZ[borner(v, 0, 127)];
            if (c < 100)
                sprintf(buf, "0,%02uHz", c);
            else
                decimale(buf, c / 10, "Hz");
            break;
        }
        case AFF_COUPURE:
        {
            unsigned hz = T_COUPURE_HZ[borner(v, 0, 127)];
            if (hz < 1000)
                sprintf(buf, "%uHz", hz);
            else
                decimale(buf, hz / 100, "k");
            break;
        }
        default:
            sprintf(buf, "%d", v);
            break;
    }
}
