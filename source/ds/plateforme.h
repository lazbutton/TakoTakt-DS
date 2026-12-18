// TakoTakt DS : ce qui touche au matériel (horloge, son, carte SD, Wi-Fi).

#ifndef PLATEFORME_H
#define PLATEFORME_H

#include <stdbool.h>
#include <stdint.h>

#include "../coeur/projet.h"
#include "../coeur/rtpmidi.h"

// Horloge : TIMER1 (une milliseconde, qui réveille la boucle) et TIMER2 en
// cascade, à la fréquence du bus (33,5 MHz). TIMER3 est au Wi-Fi.
void horloge_init(void (*milliseconde)(void));
uint32_t horloge_tops(void);    // fait le tour en 128 s : n'en prendre que des écarts
uint32_t horloge_frequence(void);
uint64_t horloge_100us(void);   // en dixièmes de milliseconde, depuis le démarrage
uint32_t horloge_ms(void);

// Son : un flux maxmod en mode manuel, rempli par moteur_rendre().
void audio_init(void);
void audio_tache(void);         // à appeler souvent (≥ toutes les 10 ms)
uint32_t audio_decrochages(void);       // fois où le tampon du son a failli se vider
uint32_t audio_tops_son(void);          // le temps passé à calculer le son, en tops
// L'heure (en 0,1 ms, celle de horloge_100us) où la trame du son sera entendue.
uint64_t audio_heure_trame(uint32_t trame);
bool audio_trame_heure(uint64_t heure, uint32_t *trame);   // l'inverse ; faux avant le premier son
bool audio_decrochage_recent(void);     // un décrochage dans les 3 dernières secondes

// Mesure du processeur, par poste, sur la dernière demi-seconde (en %).
enum { CHARGE_LIBRE, CHARGE_SON, CHARGE_ECRAN, CHARGE_RESEAU, NB_CHARGES };
void charge_ajouter(int quoi, uint32_t tops);
int charge(int quoi);
int charge_totale(void);        // 100 − la part libre

// Réglages de la machine (pas du projet)
typedef struct
{
    char magie[4];              // "SYD2"
    uint8_t ip[4];              // adresse du Mac
    uint16_t port;              // port de contrôle de sa session (5004)
    uint8_t wifi;               // 0 : aucun, 1 : réglages WFC, 2 : réseau ouvert
    uint8_t automatique;        // se connecter au démarrage
    char ssid[33];
    uint8_t sortie_jack;        // casque_t : 0 stéréo, 1 son à gauche + clic à droite, 2 synthé à gauche + batterie à droite
    uint16_t projet;            // numéro du projet en cours (0 : jamais enregistré)
    uint8_t wifi_fixe;          // 0 : en veille quand rien ne se sert du MIDI, 1 : toujours allumé
    uint8_t accent;             // la couleur de l'écran : 0 rose, 1 lilas, 2 menthe, 3 citron
    uint8_t reserve[6];
} config_t;

#define NB_ACCENTS 4            // les palettes de dessin.h (NB_PALETTES)

// Carte : projets numérotés, chacun avec son nom.
#define NUMERO_MAX 9999
#define PROJETS_MAX 500         // ceux que la liste montre au plus

// Des réglages lus sur la carte : chaque valeur dans ses bornes (une valeur
// inconnue revient à celle par défaut).
static inline void config_corriger(config_t *c)
{
    c->ssid[32] = 0;
    if (c->port == 0)
        c->port = 5004;
    if (c->projet > NUMERO_MAX)
        c->projet = 0;
    if (c->sortie_jack >= NB_CASQUES)
        c->sortie_jack = CASQUE_STEREO;
    c->wifi_fixe = c->wifi_fixe ? 1 : 0;
    // Une pièce de « reserve » jusqu'ici : 0 (rose) dans les réglages d'avant.
    if (c->accent >= NB_ACCENTS)
        c->accent = 0;
}

typedef struct
{
    uint16_t numero;
    char nom[NOM_MAX];
} fiche_projet_t;

bool stockage_init(void);
bool stockage_pret(void);
int stockage_lister(fiche_projet_t *liste, int max);   // triés par nom
int stockage_numero_libre(void);                         // 0 : plus de place
bool stockage_enregistrer(int numero, const projet_t *p);
bool stockage_charger(int numero, projet_t *p);
bool stockage_existe(int numero);
bool stockage_supprimer(int numero);
void config_defaut(config_t *c);
bool config_lire(config_t *c);          // ramène dans leurs bornes les réglages lus (config_corriger)
bool config_ecrire(const config_t *c);

// Wi-Fi et MIDI réseau
enum { WIFI_ETEINT, WIFI_RECHERCHE, WIFI_CONNEXION, WIFI_CONNECTE, WIFI_ECHEC,
       WIFI_VEILLE };      // déconnecté parce que rien ne se sert du MIDI

typedef struct
{
    char ssid[33];
    int securite;               // 0 ouvert, 1 WEP, 2 WPA, 3 WPA2
    int force;                  // 0 à 100
    bool wfc;                   // réglé dans les paramètres WFC de la console
} point_acces_t;

void reseau_wfc(void);                      // se connecter par les réglages WFC
void reseau_chercher(void);                 // lister les réseaux
int reseau_liste(point_acces_t *aps, int max);
bool reseau_rejoindre(const point_acces_t *ap);   // ouvert ou WFC
void reseau_couper(void);                   // fermer la session et se déconnecter
// Rien ne se sert du MIDI : fermer la session (BY au Mac), puis se déconnecter.
void reseau_veille(void);
// Se reconnecter comme au démarrage (le réseau et la session de la config) ;
// faux si aucun réseau n'a été choisi.
bool reseau_demarrer(const config_t *c);
int reseau_etat(void);
const char *reseau_texte(void);
uint32_t reseau_ip(void);                   // l'adresse de la DS (0 sans)

void reseau_session(const uint8_t ip[4], int port);
void reseau_fermer_session(void);
const rtp_t *reseau_rtp(void);
// Les paquets de la session : envoyés et reçus par les prises, envois refusés
// (et le dernier errno), et ce que dit la pile Wi-Fi (file d'envoi, paquets
// rejetés faute de place, trames émises).
typedef struct
{
    uint32_t envoyes, recus, echecs;
    int erreur;
    uint32_t file, rejetes, emis;
} paquets_t;
void reseau_paquets(paquets_t *p);
// Le Mac a invité la DS : son adresse, une fois (pour corriger celle tapée).
bool reseau_mac_invite(uint8_t ip[4], int *port);
void reseau_tache(void);
void reseau_envoyer_midi(void);             // vider la file MIDI du séquenceur (reseau_tache le fait aussi)
uint32_t reseau_messages_recus(void);
uint32_t reseau_messages_envoyes(void);

#endif
