// Le pont : un réseau ouvert en 2,4 GHz (la DS ne sait pas rejoindre autre chose), le câble USB du Mac et la carte elle-même,
// réunis en un seul réseau local, 192.168.4.x. Isolé : il ne mène ni à la box de la maison, ni à Internet.
//
// La puce passe d'elle-même les trames d'un appareil sans fil à un autre, et nous en donne une copie. Ici : ce qui va au Mac et
// ce qui en vient, les adresses (toujours la même pour le même appareil), et la porte. Le réseau est ouvert, donc un appareil
// inconnu frappe : il a son adresse tout de suite et reste connecté, mais rien ne passe entre lui et le Mac tant qu'on ne l'a pas
// laissé entrer, d'une molette ou depuis le Mac. Personne n'est renvoyé faute de réponse : seulement sur un « non ».
//
// La maison : si la carte sait rejoindre le Wi-Fi de la maison, les appareils entrés y passent à travers elle. Elle n'y est qu'un seul
// appareil : elle met donc son adresse radio à la place de la leur, et la leur au retour, d'après l'adresse IP (que la box donne,
// comme à tous). Le câble ne sert alors plus de réseau. Qui frappe encore reste dehors, avec une adresse d'attente de la carte.
// Le réseau d'ici est ouvert, et une adresse radio s'imite : une DS n'a donc pas le droit d'ouvrir une connexion TCP vers la maison.
// Elle n'en a pas besoin (le MIDI et l'envoi des morceaux sont en UDP) ; le Mac, lui, peut en ouvrir une vers elle.
//
// Ni Wi-Fi ni USB ici : des trames Ethernet, une heure, et ce qu'il faut en faire. Une trame vient de n'importe qui : rien de
// ce qu'elle dit n'est cru sans être borné.
#ifndef PONT_H
#define PONT_H
#include <stdbool.h>
#include <stdint.h>
#include "ligne.h"
#ifdef __cplusplus
extern "C" {
#endif

#define PONT_NOM "Pupitre"          // le nom du réseau
#define PONT_CONNUS 32              // ceux qu'on a laissés entrer, gardés d'une fois sur l'autre
#define PONT_PRESENTS 12
#define PONT_TRAME 1514
#define PONT_MOI 1                  // 192.168.4.1 : la carte
#define PONT_MAC 2                  // .2 : le Mac, par le câble (.3 et .4 s'il en a d'autres)
#define PONT_PREMIER 10             // .10 et la suite : les appareils sans fil, chacun la sienne
#define PONT_REFUS 300000           // ms : qui est refusé ne revient pas, qui n'a pas eu de réponse ne frappe plus, pendant ce temps
#define PONT_JOURNAL 8

enum { COTE_AIR, COTE_CABLE, COTE_MAISON };
enum { PONT_RIEN, PONT_AIR, PONT_CABLE, PONT_R_AIR, PONT_R_MAISON };    // où passe la trame reçue ; R_ : réécrite dans `r`, c'est elle qui passe
enum { SORTE_AUTRE, SORTE_DS, SORTE_IPHONE, SORTE_IPAD, SORTE_MAC, SORTE_ANDROID, NB_SORTES };

typedef struct { uint8_t mac[6], sorte, pris; uint32_t rang; char nom[12]; } connu_t;       // rang : du plus ancien au plus récent

typedef struct
{
    uint8_t mac[6];
    int8_t connu, promis;           // sa place parmi les connus ; −1 : il frappe, et c'est celle qu'on lui garde
    uint8_t pris, aid, cote, ip;    // ip : le dernier nombre de son adresse ; 0 : il ne s'en est pas encore servi
    uint8_t chasse, tu;             // chasse, 1 : à renvoyer ; 2 : c'est demandé. tu : il attend sans frapper
    uint8_t ttl, sorte;             // la durée de vie de ses réponses : 255, c'est une DS
    uint8_t demande;                // sa dernière demande d'adresse (DHCP, option 53 : 1 cherche, 3 demande, 8 s'informe) ; 0 : aucune
    char nom[12];
    uint8_t ip4[4], ip4_sert;       // son adresse à la maison (0 : pas encore sue) ; vrai quand il s'en est servi
    uint16_t seq, rtt;              // son dernier ping ; l'aller-retour, en dixièmes de ms (0 : pas su)
    uint32_t arrive_ms, vu_ms, ping_ms, reponse_ms, envoye_us[4], octets;
} present_t;

typedef struct pont
{
    uint8_t moi[6], moi_maison[6];  // la carte, dans l'air et chez la box
    bool maison;                    // reliée à la maison : on y passe
    bool maison_pareille;           // la box donne aussi des 192.168.4.x : on ne peut plus les croire d'ici
    connu_t connus[PONT_CONNUS];
    present_t presents[PONT_PRESENTS];
    struct { uint8_t mac[6]; bool pris, doux; uint32_t ms; } refus[8];      // doux : pas refusé, resté sans réponse
    uint32_t rang;
    bool a_garder;                  // les connus ont changé : les écrire
    bool ouverte;                   // pas de porte, tout le monde passe : jamais sans que l'utilisateur l'ait choisi (rien ne le met aujourd'hui)
    struct { uint32_t ms; char quoi; uint8_t fin, n; } journal[PONT_JOURNAL];     // + arrivé, a son adresse, o entré, x renvoyé, - parti (n : pourquoi)
    uint8_t journal_n;
    // Un morceau que la DS envoie à l'Atelier (source/coeur/colis.h) : son nom, le dernier paquet vu
    uint32_t colis_numero, colis_dit, colis_ms;
    char colis_nom[25];
    bool colis_neuf;
    ligne_t ligne;                  // la DS qui appelle le Mac, et la carte qui décroche quand il n'est pas là
    uint32_t passees, jetees;
} pont_t;

void pont_init(pont_t *p, const uint8_t moi[6], const connu_t *connus, int nb);
void pont_arrive(pont_t *p, const uint8_t mac[6], int aid, uint32_t ms);
void pont_part(pont_t *p, const uint8_t mac[6], int pourquoi, uint32_t ms);
void pont_vider(pont_t *p, int cote);           // le réseau s'éteint, ou le câble s'enlève

/** La maison se relie, ou se perd : chacun revient demander son adresse. */
void pont_maison(pont_t *p, bool oui, const uint8_t moi_maison[6]);
/** L'adresse d'un présent ; faux : pas encore sue. */
bool pont_ip(const pont_t *p, int i, uint8_t ip[4]);

/** Une trame reçue : où elle passe (PONT_…), et notre réponse, à rendre du côté d'où elle vient (*nr : 0 s'il n'y en a pas ; `r` : PONT_TRAME octets). PONT_R_… : `r` est la trame à passer, il n'y a pas de réponse. */
int pont_trame(pont_t *p, int cote, const uint8_t *t, int n, uint32_t ms, uint32_t us, uint8_t *r, int *nr);
/** À appeler sans cesse : un ping à envoyer dans l'air (sa longueur ; 0 : plus rien pour l'instant). */
int pont_ping(pont_t *p, uint32_t ms, uint32_t us, uint8_t *t);

/** Qui frappe : sa place parmi les présents, ou −1. `aussi` : ceux qui attendent sans frapper. */
int pont_frappe(const pont_t *p, bool aussi);
static inline bool pont_attend(const pont_t *p, int i) { return p->presents[i].cote == COTE_AIR && p->presents[i].connu < 0 && !p->ouverte; }
void pont_taire(pont_t *p, int i, uint32_t ms); // personne ne lui a répondu : il reste, il ne frappe plus
void pont_accepter(pont_t *p, int i, uint32_t ms);
void pont_refuser(pont_t *p, int i, uint32_t ms);
void pont_oublier(pont_t *p, int i);            // un présent qu'on ne veut plus connaître
void pont_pardonner(pont_t *p);                 // les refusés peuvent frapper à nouveau
/** Un appareil à renvoyer du réseau : son numéro d'association, ou 0. */
int pont_chasser(pont_t *p, uint32_t ms);

/** Son nom à l'écran, connu ou pas encore. */
void pont_nom(const pont_t *p, int i, char nom[12]);
/** Ceux qui sont là, entrés ou qui attendent, le Mac en dernier ; rend leur nombre. */
int pont_liste(const pont_t *p, int *i, int max);
bool pont_colis(pont_t *p);                     // vrai une fois, au premier morceau d'un envoi
static inline bool pont_colis_passe(const pont_t *p, uint32_t ms) { return p->colis_ms && ms - p->colis_ms < 1500; }

#ifdef __cplusplus
}
#endif
#endif
