// Le MIDI réseau d'Apple (RTP-MIDI) du côté de celui qu'on appelle : la DS invite, la carte décroche. En face, celui de la DS,
// source/coeur/rtpmidi.c, dont ceci est le répondant ; les numéros de port et l'ordre des octets y sont expliqués.
//
// Deux ports qui se suivent, le contrôle et les données. L'invitation (IN) arrive sur l'un puis sur l'autre, on répond OK. Ensuite la DS
// demande l'heure toutes les dix secondes (CK) : sans réponse pendant trente, elle raccroche. Elle accuse réception de nos messages une
// fois par seconde au plus (RS) : c'est ainsi qu'on sait qu'un réglage lui est bien parvenu.
//
// Ni réseau ni trames ici : des paquets qui entrent, ceux qu'il faut rendre (ligne.c les porte).
#ifndef SESSION_H
#define SESSION_H
#include <stdbool.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

enum { PORT_CONTROLE, PORT_DONNEES };
enum { SESSION_RIEN, SESSION_APPEL, SESSION_OUVERTE };      // APPEL : décroché sur le contrôle, les données vont suivre
#define SESSION_SILENCE 31000       // ms : la DS n'a plus rien dit, elle est partie (elle raccroche elle-même à trente secondes)
#define SESSION_ATTENTE 13000       // ms : décroché, et les données ne viennent pas
#define SESSION_PAQUET 110          // le plus long de nos paquets : tous les réglages à la fois

typedef struct
{
    uint8_t etat;
    uint32_t moi;                   // notre numéro, toujours le même : la carte redémarrée peut raccrocher à sa place d'avant
    uint32_t jeton, elle;           // le jeton de son invitation, son numéro
    uint16_t seq;                   // celui de notre prochain paquet
    uint16_t recu;                  // le dernier dont elle accuse réception
    bool accuse;                    // un accusé vient d'arriver
    uint32_t vu_ms, ouvertures;
} session_t;

void session_init(session_t *s, const uint8_t mac[6]);
/** Une invitation ? Son jeton dans *jeton. */
bool session_invite(const uint8_t *b, int n, uint32_t *jeton);
/** Un paquet de notes ou de contrôles, et de celle avec qui on est. */
bool session_d_elle(const session_t *s, const uint8_t *b, int n);
/** Les messages de trois octets au plus que porte un paquet de la DS, un à un, dans l'ordre. N'importe quels octets : rien n'est lu dehors. */
void session_lire(const uint8_t *b, int n, void (*dire)(void *ctx, const uint8_t m[3]), void *ctx);
/** Ce que la DS ne dit qu'une fois en ligne : des notes, une demande d'heure, un accusé. */
bool session_parle(const uint8_t *b, int n);
/** Décrocher : l'invitation reçue sur le contrôle. Rend la longueur de la réponse. */
int session_decrocher(session_t *s, const uint8_t *b, int n, uint32_t ms, uint8_t *o);
/** Un paquet de la DS pour cette session ; rend la longueur de la réponse, à renvoyer par le même port. */
int session_recevoir(session_t *s, int port, const uint8_t *b, int n, uint32_t ms, uint8_t *o);
/** Des messages de trois octets, en un seul paquet pour le port des données. */
int session_midi(session_t *s, const uint8_t *m, int combien, uint32_t ms, uint8_t *o);
/** Raccrocher : à envoyer sur le contrôle. Sans session aussi : la DS ne l'écoute que si c'est avec nous qu'elle parlait. */
int session_raccrocher(session_t *s, uint8_t *o);

#ifdef __cplusplus
}
#endif
#endif
