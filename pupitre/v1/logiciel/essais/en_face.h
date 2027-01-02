// Ceux d'en face, pour les essais de la ligne vers la DS (ds.c) : une DS et un Mac, chacun avec son petit réseau (ARP, DHCP, UDP, comme le
// lwIP de dswifi) et le vrai code de la DS au bout : source/coeur/rtpmidi.c pour la session, sequenceur.c et synthe.c pour les contrôles.
#ifndef EN_FACE_H
#define EN_FACE_H
#include <stdbool.h>
#include <stdint.h>

typedef struct machine machine_t;
typedef void (*fil_f)(const uint8_t *trame, int n);         // ses trames partent par là

/** Une DS : ses réglages gardent l'adresse du Mac, et elle l'appelle dès qu'elle a le réseau. `fil` : l'air. */
machine_t *ds_neuve(const uint8_t mac[6], const uint8_t ip_du_mac[4], int port, fil_f fil);
/** Un Mac : sa session MIDI attend qu'on l'appelle (`session` faux : personne n'écoute). Il prend l'adresse qu'on lui donne. */
machine_t *mac_neuf(const uint8_t mac[6], bool session, fil_f fil);
void machine_branche(machine_t *m, bool oui, uint32_t ms);      // le réseau arrive (elle demande une adresse), ou s'en va
void machine_adresse(machine_t *m, const uint8_t ip[4]);        // sans rien demander : et elle l'annonce
void machine_redemarre(machine_t *m, uint32_t ms);              // rien dit à personne, et tout oublié sauf ses réglages
void machine_recevoir(machine_t *m, const uint8_t *t, int n);
void machine_tic(machine_t *m, uint32_t ms);
void machine_libre(machine_t *m);

bool en_ligne(const machine_t *m);
const char *avec_qui(const machine_t *m);                       // le nom que l'autre a donné
int ouvertures(const machine_t *m);
int invitations(const machine_t *m);                            // celles qu'elle a envoyées
void mac_au_reglage(const machine_t *m, uint8_t ip[4], int *port);  // l'adresse du Mac que gardent ses réglages
bool a_une_adresse(const machine_t *m, uint8_t ip[4]);
void session_du_mac(machine_t *m, bool oui);
void appeler(machine_t *m, uint32_t ms);                        // le bouton « connecter » de la DS ; un Mac appelle la DS dont il a l'adresse
void appeler_a(machine_t *m, const uint8_t ip[4], uint32_t ms);
void ds_joue(machine_t *m, bool oui);                           // ses notes et son horloge partent
void ds_veille(machine_t *m);                                   // elle raccroche, puis s'endort

/** Le vrai séquenceur de la DS (un seul) : le bras montré à l'écran (0 à 3, 4 : la batterie), et la valeur d'un réglage de son.h. */
void ds_bras(int piste);
int ds_valeur(int piste, int reglage);                          // piste 4, la batterie : l'écho seulement
void ds_regle(int piste, int reglage, int v);                   // à la main, sur la DS
int ds_controles(void);                                         // combien de contrôles elle a reçus
enum { ROM_NEUVE, ROM_D_AVANT, ROM_DES_NEUF };
/** La ROM : celle d'aujourd'hui ; celle d'avant le 2 janvier 2027, qui ne dit rien ; celle de ce soir-là, qui dit neuf réglages. */
void ds_rom(int laquelle);
void ds_solo(bool oui);                                         // un projet à un seul instrument
int mac_reglages(void);                                         // les contrôles et les programmes qu'un Mac a reçus d'elle
/** Ce que la DS écrirait pour ce réglage, à son écran ; et son nom. */
void ds_texte(int reglage, int v, char t[24]);
void ds_nom(int reglage, char t[24]);
#endif
