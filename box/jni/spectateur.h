// La box : un miroir sourd du chef.
//
// La box (un téléphone Android, box/) suit le chef par la box comme le fait
// le miroir de l'iPhone, avec le protocole de source/coeur/ensemble.c tel
// quel : ses trames, le flot du miroir, ses reçus. Mais elle ne joue rien :
// le séquenceur et le synthé qu'appelle ensemble.c sont remplacés ici par
// des appels qui notent ce qu'il fait jouer (les décisions, avec l'heure où
// on les entend), le projet, le Live et le repère du chef ; l'écran de scène
// et la boîte noire (le jam en MIDI) les lisent. Ses réponses disent qu'elle
// est sourde : un chef qui se tait tant qu'un miroir le suit (Son ici
// éteint) ne la compte pas.
//
// Les heures sont celles de l'horloge monotone de la box, en ns
// (CLOCK_MONOTONIC, celle de System.nanoTime) ; le cœur compte en tops du
// bus. Sans libnds ni Android : essayé sur le Mac (box/essais).

#ifndef SPECTATEUR_H
#define SPECTATEUR_H

#include "../../source/coeur/ensemble.h"

#define SPECT_FILE 2048     // décisions gardées en attendant la box (puissance de 2)

typedef struct
{
    uint8_t type;           // SEQ_M_…
    uint8_t a, b, c;        // une note : la piste, la note, la vélocité ; une frappe : le fût, la vélocité
    bool date;              // sinon : à faire tout de suite
    uint64_t ns;            // datée : l'heure où on l'entend ici
    uint32_t v1, v2;        // la position : l'impulsion, le début de l'accord ; la scène : son début
} spect_decision_t;

typedef struct
{
    bool suit;              // un chef répond
    bool cale;              // son heure est sue
    bool pret;              // l'état entier reçu
    bool joue;              // le chef joue (son dernier repère)
    int tempo;              // BPM
    uint32_t tick;          // son repère : une impulsion (PPQN par noire)…
    uint64_t tick_ns;       // … et l'heure où on l'entend ici
    uint32_t projets;       // projets reçus
    uint32_t recus, sauts, tard, perdues;
    uint32_t aller_retour_us;   // le sien, mesuré par le chef
} spect_etat_t;

void spect_init(const char *nom, uint16_t id, uint64_t ns);
// Suivre un chef (le premier qui répond, à « ns ») ; ne plus suivre.
void spect_rejoindre(uint64_t ns);
void spect_quitter(void);
// Le bonjour à envoyer au chef tant qu'il ne répond pas (sa longueur).
int spect_bonjour(uint8_t buf[ENS_TAILLE_MEMBRE]);
// Un paquet du chef, arrivé à « arrivee » ; « maintenant » : l'heure de la
// réponse. Rend la longueur de la réponse à lui envoyer (0 : aucune).
int spect_recevoir(const uint8_t *b, int n, uint64_t arrivee, uint64_t maintenant, uint8_t rep[ENS_TAILLE_MEMBRE]);
bool spect_chef_muet(uint64_t ns);
// Les décisions reçues depuis la dernière fois, dans l'ordre (au plus max).
int spect_decisions(spect_decision_t *d, int max);
void spect_etat(spect_etat_t *e, uint64_t ns);
// Le projet du chef (NULL tant qu'il n'est pas reçu) ; l'état du Live
// (SEQ_MIROIR_ETAT octets, NULL avant).
const projet_t *spect_projet(void);
const uint8_t *spect_live(void);
// Le chef, pour les essais ; le repère d'un chef simulé (ce que rend
// seq_repere : la box n'en a pas).
const ens_t *spect_ens(void);
void spect_repere_chef(const seq_repere_t *r);

// L'horloge, pour les essais : des ns aux tops et l'inverse.
uint64_t spect_tops(uint64_t ns);
uint64_t spect_ns(uint64_t tops);

#endif
