// TakoTakt DS sur l'iPhone : le réseau.
//
// Le Wi-Fi est celui de l'iPhone : connecté dès qu'il a une adresse sur le
// réseau local (en0, sinon le partage de connexion). Les prises UDP sont
// celles de la DS, et leur code est repris de source/ds/reseau.c : la
// session MIDI réseau avec le Mac (5004 et 5005), l'ensemble par la box
// (5008 : chef, membre ou miroir), l'envoi du projet, et celui à l'Atelier
// (5009 : vers_atelier.c). L'ensemble sans box
// (le sans-fil local des jeux de la DS) n'existe pas ici.
//
// Un changement des prises ou de leurs paquets se reporte dans les deux
// fichiers : reseau.c pour la DS, celui-ci pour l'iPhone. Le protocole, lui,
// est dans source/coeur (rtpmidi.c, ensemble.c, envoi.c), commun aux deux.
//
// La version 3DS (3ds/) compile ce fichier tel quel : seuls changent les noms
// et la façon de lire l'adresse (__3DS__).

#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#ifndef __3DS__
#include <ifaddrs.h>
#include <net/if.h>
#endif
#include <netinet/in.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>

#include "../../source/coeur/ensemble.h"
#include "../../source/coeur/envoi.h"
#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/plateforme.h"
#include "console.h"

#ifdef __3DS__
#define NOM_SESSION "TakoTakt 3DS"
#define NOM_CONSOLE "3DS"
#define NOM_WIFI "Wi-Fi de la console"
#define hasard_systeme materiel_hasard
#else
#define NOM_SESSION "TakoTakt iPhone"
#define NOM_CONSOLE "iPhone"
#define NOM_WIFI "Wi-Fi de l'iPhone"
#define hasard_systeme arc4random
#endif

// Les ports : ceux de la DS, sauf pour les essais (reseau_essai).
static int port_session = 5004, port_ensemble = PORT_ENSEMBLE, port_colis = PORT_COLIS;
static bool boucle_locale;          // les essais : la boucle locale compte comme un réseau

void reseau_essai(int session, int ensemble, bool boucle)
{
    port_session = session;
    port_ensemble = ensemble;
    boucle_locale = boucle;
}

void reseau_essai_colis(int port)
{
    port_colis = port;
}

static bool initialise;
static int etat = WIFI_CONNEXION;   // l'iPhone se connecte seul : son réseau est déjà là
static uint32_t veille_ms;          // l'heure où fermer les prises (0 : rien de prévu)
static uint32_t adresse;            // l'adresse de l'iPhone (0 : pas de réseau)
static int prises[2] = { -1, -1 };
static struct sockaddr_in pair[2];
static bool session_voulue;
static rtp_t rtp;
static uint32_t recus, envoyes;
static uint32_t paquets_envoyes, paquets_recus, echecs_envoi;
static int erreur_envoi;            // errno du dernier envoi refusé
static bool mac_invite;             // le Mac vient d'inviter l'iPhone
static uint8_t mac_ip[4];
static int mac_port;

// L'ensemble, par la box : le chef répond à ceux qui lui écrivent (l'adresse
// et le port d'où ils écrivent) ; un membre écrit à l'adresse du chef, puis
// répond à chacune de ses trames, aussitôt lue.
static ens_t ens;
static bool ens_pret;               // ens_init fait
static int ens_etat = ENS_E_AUCUN;
static projet_t *ens_projet;
static envoi_t envoi_pj;            // le projet envoyé (le chef) ou reçu (un membre)
static bool ens_box;
static int prise_ens = -1;
static struct sockaddr_in chef_adr;
static struct
{
    bool la;
    struct sockaddr_in a;
    uint32_t vu_ms;
} box_m[ENS_MEMBRES_MAX + 1];
static uint32_t box_bonjour_ms, box_trame_ms;

// L'adresse de l'iPhone sur le réseau local : celle du Wi-Fi (en0), sinon
// celle d'une autre carte (le partage de connexion), jamais le cellulaire ni
// un VPN ; la boucle locale pour les essais seulement.
static uint32_t adresse_locale(void)
{
#ifdef __3DS__
    (void)boucle_locale;
    return materiel_adresse();
#else
    struct ifaddrs *liste;
    if (getifaddrs(&liste) != 0)
        return 0;
    uint32_t wifi = 0, autre = 0, boucle = 0;
    for (struct ifaddrs *i = liste; i; i = i->ifa_next)
    {
        if (!i->ifa_addr || i->ifa_addr->sa_family != AF_INET || !(i->ifa_flags & IFF_UP))
            continue;
        uint32_t a = ((const struct sockaddr_in *)(const void *)i->ifa_addr)->sin_addr.s_addr;
        if (i->ifa_flags & IFF_LOOPBACK)
            boucle = a;
        else if (!strcmp(i->ifa_name, "en0"))
            wifi = a;
        else if (!autre && (!strncmp(i->ifa_name, "en", 2) || !strncmp(i->ifa_name, "bridge", 6)))
            autre = a;
    }
    freeifaddrs(liste);
    return wifi ? wifi : (autre ? autre : (boucle_locale ? boucle : 0));
#endif
}

static void envoi(void *ctx, int canal, const uint8_t *buf, int len)
{
    (void)ctx;
    if (prises[canal] < 0)
        return;
    if (sendto(prises[canal], buf, (size_t)len, 0, (struct sockaddr *)&pair[canal], sizeof(pair[canal])) < 0)
    {
        echecs_envoi++;
        erreur_envoi = errno;
    }
    else
    {
        paquets_envoyes++;
    }
}

// Un message du Mac. S'il a une heure (le Mac date ses paquets, et les
// synchros donnent l'écart des deux horloges), l'horloge et le transport
// sont joués à la trame du son qui tombe à cette heure.
static void midi_recu(void *ctx, const uint8_t *msg, int len)
{
    (void)ctx;
    recus++;
    uint32_t trame = 0;
    bool date = rtp.heure_msg && audio_trame_heure(rtp.heure_msg, &trame);
    seq_midi_recu_a(msg, len, date, trame);
}

static void initialiser(void)
{
    if (initialise)
        return;
    initialise = true;
    uint32_t ssrc = hasard_systeme();
    rtp_init(&rtp, ssrc ? ssrc : 0x5D5D5D5D, NOM_SESSION, envoi, midi_recu, NULL);
}

// Une prise UDP sur ce port, sans attente ; sur un port quelconque s'il est
// pris et que « ailleurs » le permet (-1 : refusée).
static int prise(int port, bool ailleurs)
{
    int s = socket(AF_INET, SOCK_DGRAM, 0);
    if (s < 0)
        return -1;
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_port = htons((uint16_t)port);
    a.sin_addr.s_addr = INADDR_ANY;
    if (bind(s, (struct sockaddr *)&a, sizeof(a)) < 0)
    {
        a.sin_port = 0;
        if (!ailleurs || bind(s, (struct sockaddr *)&a, sizeof(a)) < 0)
        {
            close(s);
            return -1;
        }
    }
    fcntl(s, F_SETFL, fcntl(s, F_GETFL) | O_NONBLOCK);
    // La session et l'ensemble : de la voix interactive (un paquet toutes les
    // 20 ms, de taille presque fixe, qui ne souffre aucun retard). Le Wi-Fi
    // d'Apple les envoie par la file voix du WMM, et marque leur DSCP.
#ifdef SO_NET_SERVICE_TYPE
    int voix = NET_SERVICE_TYPE_VO;
    setsockopt(s, SOL_SOCKET, SO_NET_SERVICE_TYPE, &voix, sizeof(voix));
#endif
    return s;
}

static void fermer_prises(void)
{
    for (int i = 0; i < 2; i++)
    {
        if (prises[i] >= 0)
            close(prises[i]);
        prises[i] = -1;
    }
}

// Les ports de la session : 5004 et 5005 s'ils sont libres. Pris (sur le
// Mac, sa propre session les tient : le simulateur), l'iPhone invite quand
// même le Mac depuis d'autres ports ; c'est seulement le Mac qui ne pourra
// pas l'inviter.
static bool ouvrir_prises(void)
{
    fermer_prises();
    for (int i = 0; i < 2; i++)
    {
        prises[i] = prise(port_session ? port_session + i : 0, true);
        if (prises[i] < 0)
            return false;
    }
    return true;
}

void reseau_wfc(void)
{
    initialiser();
    veille_ms = 0;
    if (etat != WIFI_CONNECTE)
        etat = WIFI_CONNEXION;
}

// Les réseaux : celui de l'iPhone, le seul possible.
void reseau_chercher(void)
{
    initialiser();
    veille_ms = 0;
    fermer_prises();
    etat = WIFI_RECHERCHE;
}

int reseau_liste(point_acces_t *aps, int max)
{
    if (etat != WIFI_RECHERCHE || !adresse || max < 1)
        return 0;
    memset(&aps[0], 0, sizeof(aps[0]));
    strcpy(aps[0].ssid, NOM_WIFI);
    aps[0].force = 100;
    aps[0].wfc = true;
    return 1;
}

bool reseau_rejoindre(const point_acces_t *ap)
{
    (void)ap;
    reseau_wfc();
    return true;
}

void reseau_couper(void)
{
    reseau_fermer_session();
    fermer_prises();
    veille_ms = 0;
    etat = WIFI_ETEINT;
}

void reseau_veille(void)
{
    if (!initialise || etat == WIFI_VEILLE || etat == WIFI_ETEINT || ens_etat != ENS_E_AUCUN)
        return;
    // Le BY part tout de suite ; les prises se ferment un peu après, qu'il ait
    // le temps de sortir.
    reseau_fermer_session();
    veille_ms = (horloge_ms() + 300) | 1;
}

bool reseau_demarrer(const config_t *c)
{
    if (!c->wifi)
        return false;
    reseau_wfc();
    reseau_session(c->ip, c->port);
    return true;
}

int reseau_etat(void)
{
    return etat;
}

const char *reseau_texte(void)
{
    switch (etat)
    {
        case WIFI_RECHERCHE: return "Recherche…";
        case WIFI_CONNEXION: return adresse ? "Connexion…" : "Pas de Wi-Fi";
        case WIFI_CONNECTE: return "Connecté";
        case WIFI_ECHEC: return "Échec";
        case WIFI_VEILLE: return "En veille";
        default: return "Éteint";
    }
}

uint32_t reseau_ip(void)
{
    return etat == WIFI_CONNECTE ? adresse : 0;
}

void reseau_session(const uint8_t ip[4], int port)
{
    initialiser();
    for (int i = 0; i < 2; i++)
    {
        memset(&pair[i], 0, sizeof(pair[i]));
        pair[i].sin_family = AF_INET;
        pair[i].sin_port = htons((uint16_t)(port + i));
        pair[i].sin_addr.s_addr = (uint32_t)ip[0] | (uint32_t)ip[1] << 8
                                  | (uint32_t)ip[2] << 16 | (uint32_t)ip[3] << 24;
    }
    session_voulue = true;
    if (etat == WIFI_CONNECTE)
        rtp_connecter(&rtp, horloge_100us());
}

void reseau_fermer_session(void)
{
    session_voulue = false;
    if (initialise)
        rtp_fermer(&rtp);
}

const rtp_t *reseau_rtp(void)
{
    return &rtp;
}

void reseau_paquets(paquets_t *p)
{
    memset(p, 0, sizeof(*p));
    p->envoyes = paquets_envoyes;
    p->recus = paquets_recus;
    p->echecs = echecs_envoi;
    p->erreur = erreur_envoi;
}

bool reseau_mac_invite(uint8_t ip[4], int *port)
{
    if (!mac_invite)
        return false;
    mac_invite = false;
    memcpy(ip, mac_ip, 4);
    *port = mac_port;
    return true;
}

uint32_t reseau_messages_recus(void)
{
    return recus;
}

uint32_t reseau_messages_envoyes(void)
{
    return envoyes;
}

// L'ensemble

// L'heure des trames : la vraie quand l'iPhone mène (ses membres sonnent avec
// lui, sa sortie comprise) ; quand il suit, celle d'une DS, sans le retard de
// sa sortie, pour qu'aucune décision du chef n'arrive trop tard (son.c).
static uint64_t tops_de_trame(uint32_t trame)
{
    return ens.role == ENS_CHEF ? audio_tops_trame(trame) : audio_tops_trame_suivi(trame);
}

static bool trame_de_tops(uint64_t tops, uint32_t *trame)
{
    return ens.role == ENS_CHEF ? audio_trame_tops(tops, trame) : audio_trame_tops_suivi(tops, trame);
}

void ensemble_init(projet_t *p)
{
    ens_projet = p;
    envoi_init(&envoi_pj);
}

// Les membres là à qui envoyer le projet : pas les miroirs, qui montrent
// l'écran du chef (leurs touches ne font rien).
static uint16_t membres_la(void)
{
    uint16_t m = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        if (ens.membres[aid].present && !ens.membres[aid].miroir)
            m |= (uint16_t)(1u << aid);
    return m;
}

bool ensemble_envoyer(void)
{
    uint16_t m = membres_la();
    if (ens_etat != ENS_E_CHEF || !m)
        return false;
    envoi_projet(&envoi_pj, ens_projet, m, horloge_tops64());
    return true;
}

envoi_t *ensemble_envoi(void)
{
    return &envoi_pj;
}

static void ens_preparer(void)
{
    if (ens_pret)
        return;
    ens_pret = true;
    static const ens_horloge_t h = { tops_de_trame, trame_de_tops };
    ens_init(&ens, ens_projet, &h, NOM_CONSOLE, (uint16_t)hasard_systeme());
}

static void fermer_prise_ens(void)
{
    if (prise_ens >= 0)
        close(prise_ens);
    prise_ens = -1;
}

// Le chef écoute sur le port de l'ensemble ; un membre aussi s'il est libre
// (sinon ailleurs : le chef répond d'où on lui écrit).
static bool ouvrir_prise_ens(bool chef)
{
    fermer_prise_ens();
    prise_ens = prise(port_ensemble, !chef);
    return prise_ens >= 0;
}

static void box_envoyer(const struct sockaddr_in *a, const uint8_t *b, int n)
{
    if (prise_ens >= 0)
        sendto(prise_ens, b, (size_t)n, 0, (const struct sockaddr *)a, sizeof(*a));
}

// Le membre qui écrit de cette adresse, s'il est connu (0 sinon).
static int box_membre_connu(const struct sockaddr_in *de)
{
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        if (box_m[aid].la && box_m[aid].a.sin_addr.s_addr == de->sin_addr.s_addr
            && box_m[aid].a.sin_port == de->sin_port)
            return aid;
    return 0;
}

// Le membre qui écrit de cette adresse (une place nouvelle s'il en reste).
static int box_membre_de(const struct sockaddr_in *de)
{
    int libre = 0;
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        if (box_m[aid].la && box_m[aid].a.sin_addr.s_addr == de->sin_addr.s_addr
            && box_m[aid].a.sin_port == de->sin_port)
            return aid;
        if (!box_m[aid].la && !libre)
            libre = aid;
    }
    if (libre)
    {
        box_m[libre].la = true;
        box_m[libre].a = *de;
    }
    return libre;
}

// Le chef et ses miroirs : ce qu'il fait jouer et son état vont au flot,
// puis à chaque miroir le paquet qui lui revient (s'il en faut un
// maintenant).
static void miroir_chef(void)
{
    bool actif = ens.role == ENS_CHEF && ens_nb_miroirs(&ens) > 0;
    seq_miroir_capter(actif);
    if (!actif)
        return;
    static uint32_t perdues;
    if (seq_miroir_perdues() != perdues)
    {
        perdues = seq_miroir_perdues();
        ens_miroir_perte(&ens);
    }
    seq_miroir_t m;
    while (seq_miroir_lire(&m))
        ens_miroir_decision(&ens, &m);
    uint8_t patchs[NB_PISTES * NB_PARAMS], s[SEQ_MIROIR_ETAT];
    for (int t = 0; t < NB_PISTES; t++)
        memcpy(patchs + t * NB_PARAMS, synthe_lire_patch(t)->p, NB_PARAMS);
    seq_miroir_etat(s);
    uint64_t t = horloge_tops64();
    ens_miroir_etat(&ens, t, patchs, s);
    static uint8_t p[MIR_PAQUET];
    for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
    {
        if (!box_m[aid].la)
            continue;
        int n = ens_miroir_paquet(&ens, aid, t, p);
        if (n)
            box_envoyer(&box_m[aid].a, p, n);
    }
}

static void pomper_box(void)
{
    if (prise_ens < 0)
        return;
    static uint8_t b[(ENS_TAILLE_CHEF > MIR_PAQUET ? ENS_TAILLE_CHEF : MIR_PAQUET) + 16];
    for (int k = 0; k < 16; k++)
    {
        struct sockaddr_in de;
        socklen_t l = sizeof(de);
        int n = (int)recvfrom(prise_ens, b, sizeof(b), 0, (struct sockaddr *)&de, &l);
        if (n <= 0)
            break;
        uint64_t t = horloge_tops64();
        int sorte = envoi_sorte(b, n);
        if (ens.role == ENS_CHEF && sorte == PAQUET_ACCUSE)
        {
            int aid = box_membre_connu(&de);
            if (aid)
                envoi_accuse(&envoi_pj, aid, b, n, t);
        }
        else if (ens.role == ENS_MEMBRE && sorte == PAQUET_MORCEAU && de.sin_addr.s_addr == chef_adr.sin_addr.s_addr)
        {
            static uint8_t a[ENVOI_TAILLE_ACCUSE];
            int na = envoi_recevoir(&envoi_pj, b, n, t, ens.chef, a);
            if (na)
                box_envoyer(&chef_adr, a, na);
        }
        else if (ens.role == ENS_CHEF)
        {
            if (n < ENS_REPONSE_MIN || sorte != PAQUET_ENSEMBLE)
                continue;
            int aid = box_membre_de(&de);
            if (!aid)
                continue;
            box_m[aid].vu_ms = horloge_ms();
            ens_recevoir_membre(&ens, aid, b, n, t);
        }
        else if (ens.role == ENS_MEMBRE && de.sin_addr.s_addr == chef_adr.sin_addr.s_addr && n >= 2
                 && b[0] == 'T' && b[1] == 'M')
        {
            // Le flot du miroir : ce qu'il en a reçu, tout de suite.
            if (ens_miroir_recevoir(&ens, b, n, t))
            {
                uint8_t r[ENS_TAILLE_MEMBRE];
                uint64_t maintenant = horloge_tops64();
                int nr = ens_trame_membre_a(&ens, r, ens.t_vu ? maintenant - ens.t_vu : 0);
                box_envoyer(&chef_adr, r, nr);
            }
        }
        else if (ens.role == ENS_MEMBRE && de.sin_addr.s_addr == chef_adr.sin_addr.s_addr)
        {
            uint32_t avant = ens.recues;
            ens_recevoir_chef(&ens, b, n, t);
            if (ens.recues == avant)
                continue;
            box_trame_ms = horloge_ms();
            ens_etat = ENS_E_MEMBRE;
            // La réponse, avec le temps qu'il a gardé la trame.
            uint8_t r[ENS_TAILLE_MEMBRE];
            int nr = ens_trame_membre_a(&ens, r, horloge_tops64() - t);
            box_envoyer(&chef_adr, r, nr);
        }
    }
    if (ens.role == ENS_CHEF && ens_nb_membres(&ens) > 0 && ens_a_envoyer(&ens, horloge_tops64()))
    {
        static uint8_t c[ENS_TAILLE_CHEF];
        int n = ens_trame_chef(&ens, horloge_tops64(), c);
        for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
            if (box_m[aid].la)
                box_envoyer(&box_m[aid].a, c, n);
    }
    // Les morceaux du projet, à leur cadence.
    if (ens.role == ENS_CHEF)
    {
        static uint8_t m[ENVOI_TAILLE_PAQUET];
        int aid;
        for (int k = 0, n; k < ENVOI_RAFALE && (n = envoi_paquet(&envoi_pj, horloge_tops64(), membres_la(), &aid, m)) > 0;
             k++)
            if (box_m[aid].la)
                box_envoyer(&box_m[aid].a, m, n);
    }
    miroir_chef();
}

// À chaque tour de boucle : la prise suit le Wi-Fi ; le chef oublie les
// membres muets depuis 3 s ; un membre dit bonjour au chef tant qu'il ne
// l'entend pas (toutes les 200 ms, puis 500 ms s'il l'a perdu).
static void ensemble_tache_box(void)
{
    if (etat != WIFI_CONNECTE)
    {
        fermer_prise_ens();
        if (ens_etat == ENS_E_MEMBRE)
            ens_etat = ENS_E_PERDU;
        return;
    }
    if (prise_ens < 0 && !ouvrir_prise_ens(ens_etat == ENS_E_CHEF))
        return;
    uint32_t ms = horloge_ms();
    if (ens_etat == ENS_E_CHEF)
    {
        uint16_t masque = 0;
        for (int aid = 1; aid <= ENS_MEMBRES_MAX; aid++)
        {
            if (box_m[aid].la && ms - box_m[aid].vu_ms > 3000)
                box_m[aid].la = false;
            if (box_m[aid].la)
                masque |= (uint16_t)(1 << aid);
        }
        ens_associes(&ens, masque);
        return;
    }
    if (ens_etat == ENS_E_MEMBRE && ms - box_trame_ms > 2000)
        ens_etat = ENS_E_PERDU;
    if ((ens_etat == ENS_E_CONNEXION && ms - box_bonjour_ms >= 200)
        || (ens_etat == ENS_E_PERDU && ms - box_bonjour_ms >= 500))
    {
        box_bonjour_ms = ms;
        uint8_t r[ENS_TAILLE_MEMBRE];
        int n = ens_trame_membre(&ens, r);
        box_envoyer(&chef_adr, r, n);
    }
}

bool ensemble_par_box(void)
{
    return ens_box && ens_etat != ENS_E_AUCUN;
}

bool ensemble_rejoindre_adresse(const uint8_t ip[4], bool miroir)
{
    if ((ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE) || etat != WIFI_CONNECTE)
        return false;
    uint32_t a = (uint32_t)ip[0] | (uint32_t)ip[1] << 8 | (uint32_t)ip[2] << 16 | (uint32_t)ip[3] << 24;
    if (!ip[0] || a == 0xFFFFFFFFu)
        return false;
    ens_preparer();
    if (!ouvrir_prise_ens(false))
        return false;
    memset(&chef_adr, 0, sizeof(chef_adr));
    chef_adr.sin_family = AF_INET;
    chef_adr.sin_port = htons((uint16_t)port_ensemble);
    chef_adr.sin_addr.s_addr = a;
    char nom[20];
    snprintf(nom, sizeof(nom), "%u.%u.%u.%u", ip[0], ip[1], ip[2], ip[3]);
    ens_box = true;
    if (miroir)
        ens_rejoindre_miroir(&ens, nom);
    else
        ens_rejoindre(&ens, nom, true);
    box_bonjour_ms = horloge_ms() - 1000;   // le premier bonjour part tout de suite
    box_trame_ms = 0;
    ens_etat = ENS_E_CONNEXION;
    return true;
}

// Mener : par la box seulement (le Wi-Fi connecté).
bool ensemble_mener(bool par_box)
{
    envoi_arreter(&envoi_pj);
    if (!par_box)
    {
        if (ens_etat == ENS_E_AUCUN)
            ens_etat = ENS_E_IMPOSSIBLE;
        return false;
    }
    if ((ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE) || etat != WIFI_CONNECTE)
        return false;
    ens_preparer();
    if (!ouvrir_prise_ens(true))
        return false;
    memset(box_m, 0, sizeof(box_m));
    ens_box = true;
    ens_mener(&ens, true);
    ens_etat = ENS_E_CHEF;
    return true;
}

// Sans box : pas sur l'iPhone.
bool ensemble_chercher(void)
{
    if (ens_etat == ENS_E_AUCUN)
        ens_etat = ENS_E_IMPOSSIBLE;
    return false;
}

int ensemble_liste(chef_trouve_t *l, int max)
{
    (void)l;
    (void)max;
    return 0;
}

bool ensemble_rejoindre(const chef_trouve_t *c)
{
    (void)c;
    return false;
}

void ensemble_quitter(void)
{
    if (ens_etat == ENS_E_AUCUN)
        return;
    envoi_arreter(&envoi_pj);      // le projet reçu, lui, attend toujours
    if (ens_box)
    {
        // Le Wi-Fi reste tel quel ; le membre garde sa lecture.
        fermer_prise_ens();
        ens_quitter(&ens);
        ens_box = false;
    }
    ens_etat = ENS_E_AUCUN;
}

int ensemble_etat(void)
{
    return ens_etat;
}

ens_t *ensemble(void)
{
    return &ens;
}

const char *ensemble_texte(void)
{
    switch (ens_etat)
    {
        case ENS_E_CHEF: return "Chef";
        case ENS_E_CONNEXION: return "Connexion…";
        case ENS_E_MEMBRE: return ens_chef_muet(&ens, horloge_tops64()) ? "Chef muet" : "Membre";
        case ENS_E_PERDU: return "Chef perdu";
        case ENS_E_IMPOSSIBLE: return "Par la box seulement";
        default: return "Seule";
    }
}

// La file MIDI du séquenceur se vide toujours, même sans session. Chaque
// paquet porte l'heure où ses messages sonnent sur l'iPhone (pas celle de
// l'envoi) : le Mac les replace à cette heure. Un paquet par heure. Appelée
// aussi pendant le dessin, après chaque remplissage du son.
void reseau_envoyer_midi(void)
{
    static uint8_t a_envoyer[256];
    bool session = rtp.etat == RTP_CONNECTE && etat == WIFI_CONNECTE;
    seq_midi_ouvert(session);
    midi_horodate_t e;
    int n = 0;
    uint64_t t_lot = 0;
    while (seq_midi_horodate(&e))
    {
        if (!session)
            continue;
        uint64_t te = audio_heure_trame(e.trame);
        if (n && (te != t_lot || n + e.n > (int)sizeof(a_envoyer)))
        {
            rtp_envoyer_midi(&rtp, a_envoyer, n, t_lot);
            envoyes++;
            n = 0;
        }
        if (!n)
            t_lot = te;
        memcpy(a_envoyer + n, e.m, e.n);
        n += e.n;
    }
    if (n)
    {
        rtp_envoyer_midi(&rtp, a_envoyer, n, t_lot);
        envoyes++;
    }
    if (ens_box)
        pomper_box();
}

void reseau_nom_console(char *nom, int n)
{
    memset(nom, 0, (size_t)n);
    strncpy(nom, NOM_CONSOLE, (size_t)n - 1);
}

// L'envoi du projet à l'Atelier (vers_atelier.c) : une prise à lui, le temps de
// l'envoi, sur un port quelconque (l'Atelier répond d'où on lui écrit).

static int prise_colis = -1;

void reseau_colis_fermer(void)
{
    if (prise_colis >= 0)
        close(prise_colis);
    prise_colis = -1;
}

bool reseau_colis_ouvrir(void)
{
    reseau_colis_fermer();
    prise_colis = prise(0, false);
    if (prise_colis < 0)
        return false;
    int oui = 1;
    setsockopt(prise_colis, SOL_SOCKET, SO_BROADCAST, &oui, sizeof(oui));
    return true;
}

void reseau_colis_ecrire(uint32_t ip, uint16_t port, const uint8_t *b, int n)
{
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_port = htons(port == PORT_COLIS ? (uint16_t)port_colis : port);
    a.sin_addr.s_addr = ip;
    // Un paquet refusé (la file de la radio pleine) est un paquet perdu :
    // l'Atelier le redemande. Écrire à tout le réseau demande à iOS un droit que
    // l'app n'a pas : là, l'offre n'arrive qu'à l'adresse du Mac. Un essai
    // n'écrit qu'au Mac où il tourne.
    if (prise_colis >= 0 && !(boucle_locale && ip == ATELIER_A_TOUS))
        sendto(prise_colis, b, (size_t)n, 0, (struct sockaddr *)&a, sizeof(a));
}

int reseau_colis_lire(uint32_t *ip, uint16_t *port, uint8_t *b, int n)
{
    struct sockaddr_in de;
    socklen_t l = sizeof(de);
    const int lu = prise_colis < 0 ? 0 : (int)recvfrom(prise_colis, b, (size_t)n, 0, (struct sockaddr *)&de, &l);
    if (lu <= 0)
        return 0;
    *ip = de.sin_addr.s_addr;
    *port = ntohs(de.sin_port);
    return lu;
}

void reseau_tache(void)
{
    initialiser();
    uint64_t t = horloge_100us();

    if (veille_ms && (int32_t)(horloge_ms() - veille_ms) >= 0)
    {
        veille_ms = 0;
        fermer_prises();
        etat = WIFI_VEILLE;
    }

    // Le réseau de l'iPhone, deux fois par seconde.
    static uint32_t vu_ms;
    static bool vu;
    if (!vu || horloge_ms() - vu_ms >= 500)
    {
        vu = true;
        vu_ms = horloge_ms();
        adresse = adresse_locale();
    }
    if (etat == WIFI_CONNEXION && adresse)
    {
        etat = ouvrir_prises() ? WIFI_CONNECTE : WIFI_ECHEC;
        if (etat == WIFI_CONNECTE && session_voulue)
            rtp_connecter(&rtp, t);
    }
    else if (etat == WIFI_CONNECTE && !adresse)
    {
        // Perdu le réseau : on attend qu'il revienne.
        fermer_prises();
        etat = WIFI_CONNEXION;
    }

    if (ens_box)
        ensemble_tache_box();

    if (etat == WIFI_CONNECTE)
    {
        static uint8_t paquet[1500];
        for (int canal = 0; canal < 2; canal++)
        {
            for (int k = 0; k < 16; k++)
            {
                struct sockaddr_in de;
                socklen_t l = sizeof(de);
                int n = (int)recvfrom(prises[canal], paquet, sizeof(paquet), 0, (struct sockaddr *)&de, &l);
                if (n <= 0)
                    break;
                paquets_recus++;
                // Une invitation du Mac : c'est à lui qu'on répondra.
                if (n >= 4 && paquet[0] == 0xFF && paquet[1] == 0xFF && paquet[2] == 'I' && paquet[3] == 'N')
                {
                    pair[canal] = de;
                    if (canal == RTP_CTRL)
                    {
                        pair[RTP_DONNEES] = de;
                        pair[RTP_DONNEES].sin_port = htons((uint16_t)(ntohs(de.sin_port) + 1));
                        // Son adresse est retenue : l'IP tapée à la main se corrige.
                        uint32_t a = de.sin_addr.s_addr;
                        for (int i = 0; i < 4; i++)
                            mac_ip[i] = (uint8_t)(a >> (8 * i));
                        mac_port = ntohs(de.sin_port);
                        mac_invite = true;
                    }
                }
                rtp_recevoir(&rtp, canal, paquet, n, t);
            }
        }
        rtp_tache(&rtp, t);
    }

    atelier_tache();
    reseau_envoyer_midi();
}
