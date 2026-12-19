// TakoTakt DS : jouer à plusieurs DS, sans box.
//
// Le sans-fil local des jeux à plusieurs (dswifi) : une DS mène (le chef),
// jusqu'à 15 la rejoignent (les membres). Le chef envoie à tous une trame
// toutes les 20 ms, et aussitôt à chaque départ, arrêt ou tempo changé (un
// membre l'apprend avant d'avoir à le jouer : le chef décide 62 ms en
// avance, comme avec une session MIDI) : l'heure de son
// envoi, son tempo, son repère (une impulsion et l'heure où il l'entend), sa
// progression d'accords et sa tonalité, et l'aller-retour qu'il a mesuré
// pour chaque membre. Chaque membre répond à chaque trame : son nom, son
// état, son écart au chef et ses demandes de départ ou d'arrêt (le chef les
// fait, pour tous).
//
// Les heures sont en tops du bus de chaque DS (HORLOGE_BUS par seconde). Un
// membre apprend l'écart entre l'horloge du chef et la sienne, échange par
// échange (comme NTP) : le chef dit, dans chaque trame, l'aller-retour qu'a
// pris le dernier échange avec chaque membre (une trame et sa réponse) ; le
// membre y retrouve l'arrivée de cette trame : son heure moins celle de
// l'envoi, moins la moitié de cet aller-retour. Dans chaque lot de ENS_LOT
// trames, les échanges possibles les plus rapides font un point (la moyenne
// du milieu de leurs écarts) ; une droite passe par les 16 derniers (les
// deux quartz ne vont pas tout à fait à la même vitesse), sa pente ramenée
// vers zéro selon le bruit des points. Sans échange connu, l'arrivée la
// moins retardée en tient lieu. Le repère du chef,
// converti à l'heure du membre puis à la trame de son flux du son, va au
// séquenceur (seq_suivre) ; ses accords et sa tonalité remplacent ceux du
// projet du membre, et son tempo le sien.
//
// Deux façons de passer : le sans-fil local (sans box), où la réponse d'un
// membre part d'elle-même dès que la trame du chef arrive ; ou par la box
// (« par_box » : des paquets UDP sur le réseau Wi-Fi, ce qui permet à un
// émulateur de suivre une vraie DS), où le membre répond quand sa boucle a
// lu la trame. Sa réponse dit alors à quelle trame elle répond et combien de
// temps elle l'a gardée : l'aller-retour n'en compte que le trajet.
//
// Ce module ne connaît pas la radio : reseau.c lui passe les trames reçues,
// avec l'heure de leur arrivée, et envoie celles qu'il rend.

#ifndef ENSEMBLE_H
#define ENSEMBLE_H

#include "projet.h"
#include "sequenceur.h"

#define ENS_MEMBRES_MAX 15
#define ENS_TAILLE_CHEF 240     // octets d'une trame du chef, au plus
#define ENS_TAILLE_MEMBRE 30    // octets d'une réponse
#define ENS_NOM 16              // octets d'un nom dans une réponse (UTF-8)
#define ENS_LOT 25              // trames par point de l'écart (0,5 s)
#define ENS_POINTS 16           // points de la droite de l'écart (8 s)
#define ENS_ENVOI_MS 20         // une trame du chef toutes les 20 ms
#define ENS_MUET_MS 1000        // un chef muet depuis une seconde

// L'état d'un membre, dans sa réponse.
#define ENS_CALE 1              // il connaît l'heure du chef
#define ENS_JOUE 2              // il joue

// La trame du flux du son où tombe une heure, et l'inverse (la plateforme).
typedef struct
{
    uint64_t (*tops_de_trame)(uint32_t trame);
    bool (*trame_de_tops)(uint64_t tops, uint32_t *trame);
} ens_horloge_t;

typedef struct
{
    bool present;           // associé au chef
    bool repond;            // une réponse reçue depuis son arrivée
    uint16_t id;
    char nom[NOM_MAX];
    uint8_t etat;           // ENS_CALE, ENS_JOUE
    int16_t ecart_us;       // son écart au chef, dans sa dernière réponse
    uint8_t demande;        // sa dernière demande vue
    uint32_t aller_retour;  // en tops : le plus court du lot d'avant (0 : pas encore)
    uint32_t ar_lot;        // le plus court du lot en cours
    uint8_t ar_n;
    uint64_t vu;            // l'heure de sa dernière réponse
    bool echange;           // le dernier échange : la trame (son numéro) et son aller-retour
    uint8_t echange_num;
    uint32_t echange_ar;
} ens_membre_t;

typedef struct
{
    int role;               // ENS_SEUL, ENS_CHEF, ENS_MEMBRE
    bool par_box;           // par la box (UDP) plutôt que par le sans-fil local
    projet_t *p;
    ens_horloge_t h;
    char nom[NOM_MAX];      // le nom de cette DS
    uint16_t id;

    // Le chef
    uint8_t numero;
    uint64_t t_envoi;       // l'heure de la dernière trame envoyée
    bool envoye;
    bool envoye_joue;       // ce qu'elle disait du transport et du tempo
    uint8_t envoye_departs;
    uint16_t envoye_tempo;
    struct
    {
        uint8_t numero;
        uint64_t t;
    } envois[16];           // par la box : l'heure d'envoi des dernières trames
    ens_membre_t membres[ENS_MEMBRES_MAX + 1];  // par numéro d'association, 1 à 15
    uint32_t demandes;      // demandes de départ ou d'arrêt faites

    // Le membre
    char chef[NOM_MAX];     // le nom du chef (celui de son annonce)
    uint64_t t_vu;          // l'arrivée de la dernière trame du chef (0 : aucune)
    uint32_t recues;
    uint8_t nb_chef;        // les DS de l'ensemble, chef compris, d'après lui
    bool chef_joue;
    int64_t lot_min;        // la trame la moins retardée du lot en cours
    uint64_t lot_t;
    int lot_n;
    struct
    {
        int64_t ecart;      // l'écart qu'il donne
        uint64_t t;
        uint32_t ar;        // son aller-retour
    } echanges[ENS_LOT];    // les échanges du lot en cours
    int nb_echanges;
    struct
    {
        uint8_t numero;
        bool attend;        // son aller-retour pas encore reçu
        int64_t d;          // l'heure d'arrivée moins celle de l'envoi
        uint64_t t;
    } arrivees[16];         // les dernières trames du chef, par numéro
    struct
    {
        int64_t t, d;
        int64_t bruit;      // la variance de son écart, en tops²
    } points[ENS_POINTS];
    int nb_points;
    int64_t decalage, t_ref;    // l'heure du membre moins celle du chef, à t_ref
    double pente;
    bool cale;
    uint32_t aller_retour;  // le sien, mesuré par le chef (tops, 0 : pas encore)
    uint8_t demande;
    bool voulu;
    uint8_t numero_recu;
    uint32_t accords_changes;   // fois où les accords du chef ont remplacé ceux du projet
} ens_t;

void ens_init(ens_t *e, projet_t *p, const ens_horloge_t *h, const char *nom, uint16_t id);
void ens_mener(ens_t *e, bool par_box);
void ens_rejoindre(ens_t *e, const char *chef, bool par_box);
void ens_quitter(ens_t *e);     // la DS redevient seule (elle garde sa lecture)

// Le chef. Une trame à envoyer maintenant (t) ? La trame : sa longueur.
bool ens_a_envoyer(const ens_t *e, uint64_t t);
int ens_trame_chef(ens_t *e, uint64_t t, uint8_t buf[ENS_TAILLE_CHEF]);
// La même, d'un repère donné (celui du séquenceur pour ens_trame_chef ; un
// chef simulé dans les essais).
int ens_trame_repere(ens_t *e, uint64_t t, const seq_repere_t *r, uint8_t buf[ENS_TAILLE_CHEF]);
// Une réponse d'un membre (aid : son numéro d'association), arrivée à t.
void ens_recevoir_membre(ens_t *e, int aid, const uint8_t *buf, int len, uint64_t t);
// Les membres associés, d'après la radio (bit 1 à 15).
void ens_associes(ens_t *e, uint16_t masque);
int ens_nb_membres(const ens_t *e);

// Le membre. Une trame du chef arrivée à t ; la réponse à préparer.
void ens_recevoir_chef(ens_t *e, const uint8_t *buf, int len, uint64_t t);
int ens_trame_membre(ens_t *e, uint8_t buf[ENS_TAILLE_MEMBRE]);
// Par la box : la réponse, partie « attente » tops après l'arrivée de la
// trame du chef à laquelle elle répond.
int ens_trame_membre_a(ens_t *e, uint8_t buf[ENS_TAILLE_MEMBRE], uint64_t attente);
void ens_demander(ens_t *e, bool joue);     // demander au chef de lancer ou d'arrêter
bool ens_chef_muet(const ens_t *e, uint64_t t);
int64_t ens_decalage(const ens_t *e, uint64_t t);  // l'heure du membre moins celle du chef, à t

// Des tops en microsecondes (pour l'écran).
static inline uint32_t ens_us(uint64_t tops)
{
    return (uint32_t)(tops * 1000000u / HORLOGE_BUS);
}

#endif
