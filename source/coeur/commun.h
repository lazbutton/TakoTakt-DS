// TakoTakt DS : constantes et outils communs au cœur.
//
// Le dossier coeur/ n'utilise ni libnds ni le matériel : il se compile aussi
// sur le Mac pour les essais (essais/). Ce qui touche à la DS est dans ds/.

#ifndef COMMUN_H
#define COMMUN_H

#include <stdint.h>
#include <stdbool.h>

// Son
#define FREQ_ECH   32768   // fréquence d'échantillonnage (Hz), celle des calculs du synthé
#define BLOC       32      // trames calculées d'un coup (≈ 1 ms)

// Le son sort en vrai à HORLOGE_BUS / TOPS_PAR_TRAME = 32 728,5 trames par
// seconde, pas à FREQ_ECH : maxmod cadence le flux sur l'horloge du bus
// divisée par 1024 (TIMER0 en mode manuel, et la voix qui le joue : la moitié
// du bus divisée par 512). Le synthé calcule comme à 32 768 Hz (ses notes
// sortent 2 centièmes de demi-ton plus bas) ; tout ce qui compte le temps
// (tempo, horloge MIDI, marges, heure des trames) compte en vraies trames.
// Compter à 32 768 faisait jouer la DS 0,12 % trop lentement (119,86 BPM au
// lieu de 120 : 70 ms de retard par minute sur une autre machine).
#define HORLOGE_BUS     33513982u   // Hz (BUS_CLOCK de libnds)
#define TOPS_PAR_TRAME  1024u       // tops du bus par trame du son

// Des millisecondes en trames du son, et l'inverse (arrondis).
#define TRAMES_MS(ms) ((uint32_t)(((uint64_t)(ms) * HORLOGE_BUS + 500u * TOPS_PAR_TRAME) / (1000u * TOPS_PAR_TRAME)))
#define MS_TRAMES(t) ((uint32_t)(((uint64_t)(t) * 1000u * TOPS_PAR_TRAME + HORLOGE_BUS / 2) / HORLOGE_BUS))
#define NB_VOIX    12      // polyphonie totale, partagée par les pistes
#define NB_VOIX_SOLO 14    // un projet à un seul instrument (au-delà, la démo dépasse 80 % du processeur)
// Le processeur léger (Réglages › Lecture) : moins de voix, plus de marge.
#define NB_VOIX_LEGER 8
#define NB_VOIX_LEGER_SOLO 10
// Les voix qui existent. La DS n'en a que NB_VOIX_SOLO (elles sont dans sa
// mémoire rapide, presque pleine) ; l'iPhone, qui a du processeur de reste,
// en a plus pour le processeur au maximum : son projet Xcode et l'essai de
// l'iPhone le donnent (-DNB_VOIX_MAX=32).
#ifndef NB_VOIX_MAX
#define NB_VOIX_MAX NB_VOIX_SOLO
#endif

// Le processeur (Réglages › Lecture, gardé dans les réglages de la machine) :
// léger (NB_VOIX_LEGER), normal (NB_VOIX), ou au maximum là où il y a des
// voix en plus (NB_VOIX_MAX, et les oscillateurs calculés finement :
// oscillateurs_fins de rendu.itcm.arm.c). Les réglages gardent PROC_DEFAUT
// pour celui de la machine : normal sur la DS, au maximum sur l'iPhone.
enum { PROC_DEFAUT, PROC_LEGER, PROC_NORMAL, PROC_MAX, NB_PROCS };
// Le processeur au maximum n'existe que là où il y a des voix en plus
// (VOIX_EN_PLUS) ; PROC_HAUT est le plus fort de la machine, celui qu'elle
// prend par défaut.
#if NB_VOIX_MAX > NB_VOIX_SOLO
#define VOIX_EN_PLUS 1
#define PROC_HAUT PROC_MAX
#else
#define VOIX_EN_PLUS 0
#define PROC_HAUT PROC_NORMAL
#endif
// Une machine qui a du processeur et de la mémoire de reste : là où il y a
// des voix en plus, hors de la DS (TakoTakt Lab s'y compile aussi avec 32
// voix) et de la 3DS (pas mesurée) : l'iPhone, et le Mac des essais. Au
// processeur maximum, elle lit aussi les samples finement (lire_fin de
// rendu.itcm.arm.c), et un projet y tient bien plus de samples (sample.h).
#if VOIX_EN_PLUS && !defined(ARM9) && !defined(__3DS__)
#define MACHINE_FORTE 1
#else
#define MACHINE_FORTE 0
#endif

// Séquenceur
#define NB_PISTES  4
// Une piste (et la batterie) a de 1 à PAS_MAX pas, quatre mesures. Ils se
// montrent par pages de NB_PAS, une mesure : la longueur d'un projet neuf.
#define PAS_MAX    64
#define NB_PAS     16
#define NB_ACCORDS 16
#define PPQN       24      // impulsions d'horloge MIDI par noire
#define TICKS_PAS  6       // une double croche = 6 impulsions
// Un pas de batterie frappe de 1 à FRAPPES_MAX fois (pas_t.duree) : à 2, des
// triples croches ; à 3, trois frappes par double croche.
#define FRAPPES_MAX 3

// Pistes : les quatre du synthé, puis la batterie (ses sons ne passent pas
// par les voix du synthé : NB_PISTES ne la compte pas).
enum { PISTE_ACCORDS, PISTE_BASSE, PISTE_ARPEGE, PISTE_MELODIE, PISTE_BATTERIE };

// La batterie : trois fûts, chacun réglé par quatre valeurs de 0 à 127.
#define NB_FUTS 3
enum { FUT_KICK, FUT_CAISSE, FUT_CHARLEY };
enum { SON_ACCORD, SON_DECLIN, SON_TIMBRE, SON_VOLUME, NB_SONS_FUT };
// Les sons au choix de chaque fût (batterie.h). NB_MODELES_FUT est le plus
// grand nombre ; un son de plus va à la fin de ceux de son fût, et se compte ici.
#define NB_MODELES_FUT 61
static inline int nb_modeles_fut(int fut)
{
    return fut == FUT_KICK ? 61 : fut == FUT_CAISSE ? 51 : 55;
}

// Sorties d'une piste (bits)
#define SORTIE_SYNTHE 1
#define SORTIE_MIDI   2

// Le nuage d'une piste à sample (le sampler granulaire) : GRAIN_OCTETS octets,
// les mêmes dans le projet (projet_t.grains), dans le fichier .son (« GRAI »)
// et dans le Lab. Des zéros partout : la lecture d'un trait, comme avant.
// grain.h nomme les octets (G_…) et dit ce qu'ils règlent ; ici, seulement
// leurs bornes, pour qui relit un projet ou un fichier sans le moteur de
// grains (la DS, la box) : un octet au-delà revient à sa borne, la réserve
// (les sept derniers) à zéro.
#define GRAIN_OCTETS 32
static inline void grain_octets_borner(uint8_t bloc[GRAIN_OCTETS])
{
    static const uint8_t BORNES[GRAIN_OCTETS] =
    {
        2,                  // G_LECTURE : d'un trait, par grains, en table d'ondes
        127, 127, 127,      // G_TAILLE, G_DENSITE, G_PLACE
        200,                // G_VITESSE : 100, à l'arrêt
        1,                  // G_GEL
        127, 127, 127, 127, // G_D_PLACE, G_D_HAUTEUR, G_D_PAN, G_D_NIVEAU
        3,                  // G_FORME
        127, 127,           // G_FENETRE_DE, G_FENETRE_A
        5, 100,             // G_INTERVALLE, G_INT_PART
        100,                // G_ENVERS
        6,                  // G_TEMPO
        127, 127, 127, 127, // G_LFO_PLACE, G_LFO_TAILLE, G_ENV_PLACE, G_VEL_PLACE
        1,                  // G_NUAGE
        3,                  // G_EPAIS
        127,                // G_MELANGE
        1,                  // G_SUIVRE
    };
    for (int i = 0; i < GRAIN_OCTETS; i++)
        if (bloc[i] > BORNES[i])
            bloc[i] = BORNES[i];
}

// Sur la DS, une donnée « RAPIDE » va dans la mémoire rapide des données
// (DTCM : un cycle par accès, sans passer par le cache ni par le bus de la
// mémoire principale). Il n'y en a que 6 Ko pour les données (Makefile ; le
// reste de ses 16 Ko est la pile), dont 1,5 pris par BlocksDS : seulement
// ce que le calcul du son lit sans cesse. Sans valeur initiale (calculée au
// démarrage). Sur le Mac, rien.
#if defined(ARM9)
#define RAPIDE __attribute__((section(".sbss.rapide")))
#else
#define RAPIDE
#endif

static inline int borner(int v, int lo, int hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

// Produit en virgule fixe : (a × b) >> 16 sur 64 bits.
static inline int32_t mulq16(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 16);
}

// Hasard semé (xorshift32) : rejoue la même suite pour la même graine.
static inline uint32_t hasard_suivant(uint32_t *etat)
{
    uint32_t x = *etat;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *etat = x ? x : 0x9E3779B9u;
    return *etat;
}

// Noms des notes en lettres. MIDI 60 = C3.
extern const char *const NOMS_NOTES[12];
void texte_note(int note, char *buf);   // « C#3 », 6 octets au plus

#endif
