// TakoTakt DS : le MIDI réseau d'Apple (RTP-MIDI, RFC 6295, et le protocole de
// session « AppleMIDI »), celui de Configuration audio et MIDI › Réseau.
//
// Une session se fait sur deux ports UDP qui se suivent : contrôle (5004 par
// défaut) et données (5005). La DS invite le Mac (IN, puis OK sur chaque
// port), puis synchronise les horloges (CK) et échange les paquets MIDI. Le
// Mac peut aussi inviter la DS : elle accepte.
//
// Celui qui invite synchronise : CK 0 tout de suite, six fois toutes les
// 1,5 s, puis toutes les 10 s ; sans synchro pendant une minute, macOS ferme
// la session. Si le Mac ne répond plus aux synchros pendant 30 s, la session
// est tenue pour coupée : BY, puis une nouvelle invitation. Une session
// voulue (rtp_connecter) se relance seule après un refus, une fermeture ou
// un silence, jusqu'à rtp_fermer().
//
// Ce module ne connaît pas les prises réseau : il reçoit les paquets et rend
// ceux à envoyer par des fonctions données à rtp_init(). Le temps est compté
// en dixièmes de milliseconde (l'unité des horodatages d'AppleMIDI).

#ifndef RTPMIDI_H
#define RTPMIDI_H

#include <stdint.h>
#include <stdbool.h>

#define RTP_NOM_MAX 40

enum { RTP_CTRL = 0, RTP_DONNEES = 1 };

enum
{
    RTP_ARRET,          // rien en cours
    RTP_INVITE_CTRL,    // invitation envoyée au port de contrôle
    RTP_INVITE_DONNEES, // invitation envoyée au port de données
    RTP_CONNECTE,
    RTP_REFUSE,         // le Mac a refusé (NO)
    RTP_SANS_REPONSE,   // personne n'a répondu
    RTP_FERME,          // le Mac a fermé la session (BY)
    RTP_PERDU,          // plus de réponse aux synchros : coupée
};

typedef void (*rtp_envoi_f)(void *ctx, int canal, const uint8_t *buf, int len);
typedef void (*rtp_midi_f)(void *ctx, const uint8_t *msg, int len);

typedef struct
{
    int etat;
    bool invite;            // la session vient du Mac
    uint32_t ssrc, jeton, ssrc_distant;
    char nom[RTP_NOM_MAX];
    char nom_distant[RTP_NOM_MAX];
    uint16_t seq;           // prochain numéro de paquet envoyé
    uint16_t seq_recu;
    bool a_recu;            // des paquets MIDI reçus depuis le dernier RS
    uint64_t t_essai, t_ck, t_rs, t_vu;
    int essais, nb_ck;
    bool voulu;             // la DS veut la session : elle la relance seule
    int canal_muet;         // le port qui n'a pas répondu (RTP_SANS_REPONSE)
    uint64_t t_relance;     // l'heure de la prochaine invitation (0 : aucune)
    bool attend_ck1;        // un CK 0 envoyé, pas encore de réponse
    // L'horloge du Mac moins celle de la DS (0,1 ms), d'après les synchros :
    // l'heure d'un paquet du Mac devient une heure de la DS. Les deux quartz
    // ne vont pas tout à fait à la même vitesse : une droite passe par les
    // dernières synchros, decalage à l'heure t_ref, pente en plus par unité.
    int64_t decalage, t_ref;
    double pente;
    bool decalage_connu;
    int32_t aller_retour;   // moyen, en 0,1 ms
    struct
    {
        int64_t t, d;
    } points[8];
    int nb_points;
    uint64_t heure_msg;     // pendant l'appel de midi() : l'heure DS du message (0 : inconnue)
    uint32_t ts_courant;    // horodatage RTP du message en cours de lecture
    uint64_t t_paquet;      // l'heure d'arrivée du paquet en cours de lecture
    uint64_t t_synchro;     // la dernière synchro terminée (0 : aucune)
    uint32_t ck_envoyes, synchros, ouvertures;
    int32_t latence;        // aller simple mesuré, en 0,1 ms
    uint8_t statut;         // statut courant (« running status ») reçu
    uint32_t paquets_recus, paquets_envoyes;
    rtp_envoi_f envoyer;
    rtp_midi_f midi;
    void *ctx;
} rtp_t;

void rtp_init(rtp_t *r, uint32_t ssrc, const char *nom, rtp_envoi_f envoyer,
              rtp_midi_f midi, void *ctx);
void rtp_connecter(rtp_t *r, uint64_t t);   // inviter le Mac
void rtp_fermer(rtp_t *r);                   // BY si connecté, puis arrêt
void rtp_recevoir(rtp_t *r, int canal, const uint8_t *buf, int len, uint64_t t);
void rtp_tache(rtp_t *r, uint64_t t);        // relances, synchro, accusés
// Envoie des messages MIDI complets (avec leur statut). Rend 1 si envoyé.
int rtp_envoyer_midi(rtp_t *r, const uint8_t *midi, int len, uint64_t t);
const char *rtp_texte_etat(const rtp_t *r);
// L'état de la session en détail, pour l'écran : le port en défaut, l'essai,
// la latence, le prochain essai. port : celui du Mac (contrôle).
void rtp_texte_detail(const rtp_t *r, int port, uint64_t t, char *buf, int n);
// La session est ouverte, en cours, ou se relancera seule.
bool rtp_actif(const rtp_t *r);

// Lecture d'une liste de commandes MIDI d'un paquet RTP (pour les essais).
void rtp_lire_liste(rtp_t *r, const uint8_t *liste, int len, bool z);
// L'heure DS d'un horodatage RTP du Mac (0 si le décalage n'est pas connu, ou
// si l'heure tombe à plus d'une seconde de « maintenant »).
uint64_t rtp_heure_ds(const rtp_t *r, uint32_t ts, uint64_t maintenant);
int64_t rtp_decalage(const rtp_t *r, uint64_t t);     // le décalage à l'heure t (DS)

#endif
