// TakoTakt DS : envoyer un projet d'une DS à l'autre, dans un ensemble.
//
// Le chef envoie son projet (ses octets, tels qu'ils s'enregistrent sur la
// carte) à ses membres, sur la liaison de l'ensemble : sans box, des trames
// de données de DS à DS, à part des trames du chef (elles ne demandent pas
// de réponse et ne faussent pas l'aller-retour) ; par la box, des paquets
// UDP sur le port de l'ensemble. Le projet part en morceaux de
// ENVOI_MORCEAU octets, un paquet par morceau et par membre, un paquet
// toutes les ENVOI_ECART_MS en moyenne (tous membres confondus).
//
// Chaque membre accuse chaque morceau reçu : il dit tous ceux qu'il a. Le
// chef envoie à chacun ceux qui lui manquent, une fois par tour, et au moins
// ENVOI_TOUR_MIN paquets : s'il en manque moins, ils repartent chacun à son
// tour (un seul paquet par tour, le dernier morceau attendrait plusieurs
// tours avec des pertes dans les deux sens). Un tour fini, il attend
// ENVOI_TOUR_MS les accusés avant de renvoyer ce qui manque encore. Il
// abandonne un membre parti, ou qui n'a rien reçu de nouveau depuis
// ENVOI_ABANDON_MS.
//
// Un envoi se reconnaît à son numéro, à sa taille et à son CRC (un chef
// redémarré reprend ses numéros). Un membre qui a tous les morceaux vérifie
// le CRC (faux : il les redemande tous), puis relit le projet
// (projet_relire, comme un fichier de la carte) : il le garde en attendant
// que la DS l'ouvre, l'enregistre ou l'ignore. Un projet illisible (d'une
// version plus récente) est dit au chef.
//
// Ce module ne connaît pas la radio : reseau.c lui passe les paquets reçus
// et envoie ceux qu'il rend, comme pour ensemble.c.

#ifndef ENVOI_H
#define ENVOI_H

#include "ensemble.h"
#include "projet.h"

// Un paquet tient juste dans une trame de l'ensemble (ENS_TAILLE_CHEF). Un projet à plusieurs progressions (4 312 octets) en
// demande 19 : l'accusé, qui n'en savait dire que 16, dit les autres dans deux octets qui n'y servaient pas.
#define ENVOI_MORCEAU 228       // octets de projet par paquet
#define ENVOI_TAILLE_MAX ((int)sizeof(projet_t))
#define ENVOI_MORCEAUX_MAX 32   // un bit chacun dans un accusé
#define ENVOI_ENTETE 12         // l'en-tête d'un paquet de morceau
#define ENVOI_TAILLE_PAQUET (ENVOI_ENTETE + ENVOI_MORCEAU)
#define ENVOI_TAILLE_ACCUSE 16
#define ENVOI_ECART_MS 4        // un paquet toutes les 4 ms en moyenne
#define ENVOI_RAFALE 4          // au plus 4 d'affilée (après une attente)
#define ENVOI_TOUR_MS 200       // un tour fini : le temps des accusés
#define ENVOI_TOUR_MIN 4        // au moins 4 paquets par tour à un membre
#define ENVOI_ABANDON_MS 5000   // un membre qui ne reçoit plus rien
#define ENVOI_MUET_MS 1000      // un membre sans morceau depuis 1 s : plus rien n'arrive

_Static_assert(ENVOI_TAILLE_MAX <= ENVOI_MORCEAU * ENVOI_MORCEAUX_MAX, "un projet tient dans un envoi");
// Un paquet passe par la file des trames de l'ensemble (reseau.c).
_Static_assert(ENVOI_TAILLE_PAQUET <= ENS_TAILLE_CHEF, "un paquet de morceau");

// Où en est un membre, pour le chef.
enum
{
    ENVOI_RIEN,         // pas dans l'envoi
    ENVOI_EN_COURS,
    ENVOI_RECU,         // il a tout, et le projet se relit
    ENVOI_ILLISIBLE,    // il a tout, mais ne peut pas le relire
    ENVOI_PERDU,        // parti, ou plus rien reçu depuis ENVOI_ABANDON_MS
};

typedef struct
{
    uint8_t etat;           // ENVOI_…
    uint32_t acquis;        // les morceaux qu'il a, d'après son dernier accusé
    uint32_t envoyes;       // ceux envoyés pendant le tour en cours
    uint8_t tour;           // les paquets de ce tour
    uint8_t dernier;        // le dernier morceau envoyé
    uint64_t t_envoi;       // l'heure du dernier morceau envoyé
    uint64_t t_progres;     // celle de son dernier progrès (le départ, d'abord)
} envoi_membre_t;

typedef struct
{
    // L'envoi (le chef)
    bool actif;             // des membres attendent encore des morceaux
    uint8_t numero;         // celui du dernier envoi
    uint16_t taille;
    uint8_t nb;             // les morceaux
    uint32_t crc;
    char nom[NOM_MAX];      // le projet envoyé
    uint8_t octets[ENVOI_TAILLE_MAX];
    envoi_membre_t membres[ENS_MEMBRES_MAX + 1];    // par numéro d'association, 1 à 15
    uint8_t suivant;        // le membre à servir d'abord
    uint64_t t_cadence;     // la cadence des paquets
    uint32_t paquets;       // envoyés, en tout

    // La réception (un membre) : l'envoi en cours (r_…), le dernier fini
    // (f_… : ses morceaux renvoyés s'accusent sans rien changer).
    bool r_actif;
    uint8_t r_numero;
    uint16_t r_taille;
    uint32_t r_crc;
    uint32_t r_acquis;
    uint64_t r_vu;          // l'arrivée du dernier morceau
    char r_de[NOM_MAX];     // le chef qui l'envoie
    uint8_t r_octets[ENVOI_TAILLE_MAX];
    bool f_ok;
    uint8_t f_numero;
    uint16_t f_taille;
    uint32_t f_crc;
    uint8_t f_etat;         // ENVOI_RECU ou ENVOI_ILLISIBLE
    // Le dernier projet reçu, qui attend qu'on l'ouvre, le garde ou l'ignore
    bool pret;
    projet_t recu;
    char de[NOM_MAX];
    uint32_t recus;         // projets reçus (et relus), en tout
    uint32_t illisibles;
    uint32_t crc_faux;
} envoi_t;

void envoi_init(envoi_t *v);

// Le chef. Envoyer ce projet aux membres du masque (bit 1 à 15), à partir
// de t : un nouvel envoi remplace celui en cours.
void envoi_projet(envoi_t *v, const projet_t *p, uint16_t membres, uint64_t t);
// Le prochain paquet à envoyer, à t, aux membres encore là (masque) : sa
// longueur, et le membre (aid) ; 0 s'il n'y en a pas maintenant.
int envoi_paquet(envoi_t *v, uint64_t t, uint16_t la, int *aid, uint8_t buf[ENVOI_TAILLE_PAQUET]);
// L'accusé d'un membre (aid), arrivé à t.
void envoi_accuse(envoi_t *v, int aid, const uint8_t *buf, int len, uint64_t t);
// Les morceaux qu'a un membre (pour l'écran).
int envoi_morceaux(const envoi_t *v, int aid);
// L'envoi s'arrête (la DS quitte l'ensemble) : plus rien ne part.
void envoi_arreter(envoi_t *v);

// Le membre. Un paquet du chef (« de » : son nom), arrivé à t ; l'accusé à
// lui renvoyer (sa longueur, 0 si le paquet n'est pas un morceau).
int envoi_recevoir(envoi_t *v, const uint8_t *buf, int len, uint64_t t, const char *de,
                   uint8_t accuse[ENVOI_TAILLE_ACCUSE]);
// Un projet arrive (un morceau depuis moins de ENVOI_MUET_MS) : les
// morceaux reçus, sur combien.
bool envoi_arrive(const envoi_t *v, uint64_t t, int *recus, int *nb);
// Le projet reçu ouvert, enregistré ou ignoré : il n'attend plus.
void envoi_oublier(envoi_t *v);

// La sorte d'un paquet de l'ensemble, d'après ses premiers octets : une
// trame de l'ensemble (« TK »), un morceau (« TP »), un accusé (« TQ »).
enum { PAQUET_AUTRE, PAQUET_ENSEMBLE, PAQUET_MORCEAU, PAQUET_ACCUSE };
int envoi_sorte(const uint8_t *buf, int len);

uint32_t envoi_crc(const uint8_t *o, size_t n);

#endif
