// TakoTakt DS : Wi-Fi et MIDI réseau.
//
// La DS (DS, DS Lite) ne se connecte qu'aux réseaux ouverts ou en WEP ; une
// DSi en mode DSi accepte aussi le WPA2. Deux prises UDP : 5004 (contrôle) et
// 5005 (données), les ports habituels d'une session MIDI réseau.

#include <errno.h>
#include <string.h>

#include <netinet/in.h>
#include <sys/socket.h>

#include <dswifi9.h>
#include <nds.h>

#include "../coeur/sequenceur.h"
#include "plateforme.h"

#define PORT_LOCAL 5004

static bool initialise;
// La veille déconnecte du réseau, sans arrêter la radio : dans melonDS, une
// radio arrêtée (Wifi_DisableWifi) ne retrouvait plus aucun réseau une fois
// relancée (Wifi_EnableWifi, même après une demi-seconde), et fermer la
// bibliothèque (Wifi_Deinit) figeait la DS. Pas essayé sur la console.
static uint32_t veille_ms;          // l'heure où se déconnecter (0 : rien de prévu)

#ifdef RADIO_ETEINTE
// ROM d'essai (make RADIO=1) : la veille et « Couper » éteignent aussi la
// radio (Wifi_DisableWifi) ; le prochain besoin la rallume (Wifi_EnableWifi)
// et attend une demi-seconde avant de chercher ou de se connecter. Si la
// radio rallumée ne voit aucun réseau en 10 s, l'état le dit : « Radio muette ».
static bool radio_eteinte, radio_muette, wfc_differe;
static uint32_t radio_prete_ms, radio_rallumee_ms;
#endif
// Rejoindre un réseau ouvert par son seul nom : dswifi veut sa description
// complète (canal, adresse du point d'accès), qu'une recherche donne.
static char ssid_voulu[33];
static uint32_t recherche_ms;
static int etat = WIFI_ETEINT;
static int prises[2] = { -1, -1 };
static struct sockaddr_in pair[2];
static bool session_voulue;
static rtp_t rtp;
static uint32_t recus, envoyes;
static uint32_t paquets_envoyes, paquets_recus, echecs_envoi;
static int erreur_envoi;            // errno du dernier envoi refusé
static bool mac_invite;             // le Mac vient d'inviter la DS
static uint8_t mac_ip[4];
static int mac_port;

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

static bool initialiser(void)
{
    if (initialise)
    {
        veille_ms = 0;
#ifdef RADIO_ETEINTE
        if (radio_eteinte)
        {
            Wifi_EnableWifi();
            radio_eteinte = false;
            radio_muette = false;
            radio_prete_ms = (horloge_ms() + 500) | 1;
            radio_rallumee_ms = 0;
        }
#endif
        return true;
    }
    if (!Wifi_InitDefault(INIT_ONLY | WIFI_ATTEMPT_DSI_MODE))
        return false;
    initialise = true;

    // Un identifiant de session tiré de l'adresse MAC de la console.
    uint8_t mac[6] = { 0 };
    Wifi_GetData(WIFIGETDATA_MACADDRESS, 6, mac);
    uint32_t ssrc = ((uint32_t)mac[2] << 24 | (uint32_t)mac[3] << 16 | (uint32_t)mac[4] << 8 | mac[5])
                    ^ horloge_tops();
    rtp_init(&rtp, ssrc ? ssrc : 0x5D5D5D5D, "TakoTakt DS", envoi, midi_recu, NULL);
    return true;
}

// Chercher les réseaux ; dans la ROM d'essai, pas avant que la radio rallumée
// soit prête (reseau_tache s'en charge alors).
static void lancer_recherche(void)
{
#ifdef RADIO_ETEINTE
    if (radio_prete_ms)
        return;
#endif
    Wifi_ScanMode();
}

static void fermer_prises(void)
{
    for (int i = 0; i < 2; i++)
    {
        if (prises[i] >= 0)
            closesocket(prises[i]);
        prises[i] = -1;
    }
}

static bool ouvrir_prises(void)
{
    fermer_prises();
    for (int i = 0; i < 2; i++)
    {
        int s = socket(AF_INET, SOCK_DGRAM, 0);
        if (s < 0)
            return false;
        struct sockaddr_in a;
        memset(&a, 0, sizeof(a));
        a.sin_family = AF_INET;
        a.sin_port = htons(PORT_LOCAL + i);
        a.sin_addr.s_addr = INADDR_ANY;
        if (bind(s, (struct sockaddr *)&a, sizeof(a)) < 0)
        {
            closesocket(s);
            return false;
        }
        int oui = 1;
        ioctl(s, FIONBIO, &oui);
        prises[i] = s;
    }
    return true;
}

void reseau_wfc(void)
{
    if (!initialiser())
    {
        etat = WIFI_ECHEC;
        return;
    }
#ifdef RADIO_ETEINTE
    if (radio_prete_ms)
    {
        wfc_differe = true;
        etat = WIFI_RECHERCHE;
        return;
    }
#endif
    Wifi_AutoConnect();
    etat = WIFI_CONNEXION;
}

void reseau_chercher(void)
{
    ssid_voulu[0] = 0;
    if (!initialiser())
    {
        etat = WIFI_ECHEC;
        return;
    }
    fermer_prises();
    lancer_recherche();
    etat = WIFI_RECHERCHE;
}

int reseau_liste(point_acces_t *aps, int max)
{
    if (!initialise)
        return 0;
    int n = Wifi_GetNumAP();
    int k = 0;
    for (int i = 0; i < n && k < max; i++)
    {
        Wifi_AccessPoint ap;
        if (Wifi_GetAPData(i, &ap) != WIFI_RETURN_OK)
            continue;
        if (ap.ssid_len == 0)
            continue;
        point_acces_t *p = &aps[k++];
        memcpy(p->ssid, ap.ssid, 33);
        p->ssid[32] = 0;
        p->securite = ap.security_type;
        p->wfc = (ap.flags & WFLAG_APDATA_CONFIG_IN_WFC) != 0;
        int f = ap.rssi;
        if (f < 0)                      // DSi : en dBm
            f = (f + 90) * 2;
        else
            f = f * 100 / 255;
        p->force = f < 0 ? 0 : (f > 100 ? 100 : f);
    }
    return k;
}

bool reseau_rejoindre(const point_acces_t *p)
{
    if (!initialiser())
        return false;
    Wifi_AccessPoint ap;
    memset(&ap, 0, sizeof(ap));
    memcpy(ap.ssid, p->ssid, 33);
    ap.ssid_len = (u8)strlen(p->ssid);
    Wifi_SetIP(0, 0, 0, 0, 0);          // adresse par DHCP
    int r;
    if (p->wfc)
        r = Wifi_ConnectWfcAP(&ap);
    else if (p->securite == AP_SECURITY_OPEN)
        r = Wifi_ConnectSecureAP(&ap, NULL, 0);
    else
        return false;                   // il faudrait un mot de passe
    if (r != 0)
        return false;
    etat = WIFI_CONNEXION;
    return true;
}

static void couper_radio(void)
{
    fermer_prises();
    if (!initialise)
        return;
    Wifi_DisconnectAP();
#ifdef RADIO_ETEINTE
    if (!radio_eteinte)
    {
        Wifi_DisableWifi();
        radio_eteinte = true;
        radio_prete_ms = radio_rallumee_ms = 0;
        wfc_differe = false;
    }
#endif
}

void reseau_couper(void)
{
    reseau_fermer_session();
    couper_radio();
    veille_ms = 0;
    etat = WIFI_ETEINT;
}

void reseau_veille(void)
{
    if (!initialise || etat == WIFI_VEILLE || etat == WIFI_ETEINT)
        return;
    // Le BY part tout de suite ; la DS se déconnecte un peu après, qu'il ait le
    // temps de sortir.
    reseau_fermer_session();
    veille_ms = (horloge_ms() + 300) | 1;
}

bool reseau_demarrer(const config_t *c)
{
    if (c->wifi == 1)
    {
        reseau_wfc();
    }
    else if (c->wifi == 2)
    {
        if (!c->ssid[0] || !initialiser())
            return false;
        memcpy(ssid_voulu, c->ssid, sizeof(ssid_voulu));
        ssid_voulu[32] = 0;
        fermer_prises();
        lancer_recherche();
        recherche_ms = horloge_ms();
        etat = WIFI_RECHERCHE;
    }
    else
    {
        return false;
    }
    reseau_session(c->ip, c->port);
    return true;
}

int reseau_etat(void)
{
    return etat;
}

const char *reseau_texte(void)
{
#ifdef RADIO_ETEINTE
    if (radio_muette)
        return "Radio muette";
    if (radio_eteinte)
        return etat == WIFI_VEILLE ? "En veille · radio éteinte" : "Éteint · radio éteinte";
#endif
    switch (etat)
    {
        case WIFI_RECHERCHE: return "Recherche…";
        case WIFI_CONNEXION: return "Connexion…";
        case WIFI_CONNECTE: return "Connecté";
        case WIFI_ECHEC: return "Échec";
        case WIFI_VEILLE: return "En veille";
        default: return "Éteint";
    }
}

uint32_t reseau_ip(void)
{
    return etat == WIFI_CONNECTE ? Wifi_GetIP() : 0;
}

void reseau_session(const uint8_t ip[4], int port)
{
    for (int i = 0; i < 2; i++)
    {
        memset(&pair[i], 0, sizeof(pair[i]));
        pair[i].sin_family = AF_INET;
        pair[i].sin_port = htons((uint16_t)(port + i));
        pair[i].sin_addr.s_addr = (uint32_t)ip[0] | (uint32_t)ip[1] << 8
                                  | (uint32_t)ip[2] << 16 | (uint32_t)ip[3] << 24;
    }
    session_voulue = true;
    if (etat == WIFI_CONNECTE && initialise)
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
    p->envoyes = paquets_envoyes;
    p->recus = paquets_recus;
    p->echecs = echecs_envoi;
    p->erreur = erreur_envoi;
    p->file = initialise ? Wifi_GetStats(WSTAT_TXQUEUEDPACKETS) : 0;
    p->rejetes = initialise ? Wifi_GetStats(WSTAT_TXQUEUEDREJECTED) : 0;
    p->emis = initialise ? Wifi_GetStats(WSTAT_TXPACKETS) : 0;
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

// La file MIDI du séquenceur se vide toujours, même sans session. Chaque
// paquet porte l'heure où ses messages sonnent sur la DS (pas celle de
// l'envoi) : le Mac les replace à cette heure, quels que soient les à-coups
// du calcul du son et du Wi-Fi, s'ils arrivent avant. Un paquet par heure.
// Appelée aussi pendant le dessin, après chaque remplissage du son : un
// message ne perd pas à attendre la fin d'un écran le temps qu'il a pour
// traverser le Wi-Fi.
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
}

void reseau_tache(void)
{
    uint64_t t = horloge_100us();

    if (veille_ms && (int32_t)(horloge_ms() - veille_ms) >= 0)
    {
        veille_ms = 0;
        couper_radio();
        etat = WIFI_VEILLE;
    }

#ifdef RADIO_ETEINTE
    // La radio rallumée et prête : la connexion ou la recherche demandée part.
    if (radio_prete_ms && (int32_t)(horloge_ms() - radio_prete_ms) >= 0)
    {
        radio_prete_ms = 0;
        radio_rallumee_ms = horloge_ms() | 1;
        if (wfc_differe)
        {
            wfc_differe = false;
            Wifi_AutoConnect();
            etat = WIFI_CONNEXION;
        }
        else if (etat == WIFI_RECHERCHE)
        {
            Wifi_ScanMode();
        }
    }
    // Rallumée, voit-elle des réseaux ? Un réseau vu une seconde au moins après
    // le début de la recherche (avant, c'est la liste d'avant la coupure), ou
    // la connexion faite : l'essai a réussi. Rien en 10 s : « Radio muette ».
    if (radio_rallumee_ms && initialise)
    {
        uint32_t depuis = horloge_ms() - radio_rallumee_ms;
        if (etat == WIFI_CONNECTE || (depuis > 1000 && Wifi_GetNumAP() > 0))
        {
            radio_rallumee_ms = 0;
        }
        else if (depuis > 10000)
        {
            radio_rallumee_ms = 0;
            radio_muette = true;
        }
    }
#endif

    // La recherche du réseau à rejoindre par son nom : trouvé, on s'y connecte ;
    // pas en 10 s, échec.
    if (ssid_voulu[0] && etat == WIFI_RECHERCHE)
    {
        int n = Wifi_GetNumAP();
        for (int i = 0; i < n; i++)
        {
            Wifi_AccessPoint ap;
            if (Wifi_GetAPData(i, &ap) != WIFI_RETURN_OK || ap.ssid_len == 0)
                continue;
            if (strncmp((const char *)ap.ssid, ssid_voulu, 32) != 0 || ap.ssid_len != strlen(ssid_voulu))
                continue;
            ssid_voulu[0] = 0;
            Wifi_SetIP(0, 0, 0, 0, 0);
            int r = (ap.flags & WFLAG_APDATA_CONFIG_IN_WFC) ? Wifi_ConnectWfcAP(&ap)
                                                            : Wifi_ConnectSecureAP(&ap, NULL, 0);
            etat = r == 0 ? WIFI_CONNEXION : WIFI_ECHEC;
            break;
        }
        if (ssid_voulu[0] && horloge_ms() - recherche_ms > 10000)
        {
            ssid_voulu[0] = 0;
            etat = WIFI_ECHEC;
        }
    }

    if (etat == WIFI_CONNEXION)
    {
        int s = Wifi_AssocStatus();
        if (s == ASSOCSTATUS_ASSOCIATED)
        {
            etat = ouvrir_prises() ? WIFI_CONNECTE : WIFI_ECHEC;
            if (etat == WIFI_CONNECTE && session_voulue)
                rtp_connecter(&rtp, t);
        }
        else if (s == ASSOCSTATUS_CANNOTCONNECT)
        {
            etat = WIFI_ECHEC;
        }
    }
    else if (etat == WIFI_CONNECTE && Wifi_AssocStatus() != ASSOCSTATUS_ASSOCIATED)
    {
        // Perdu le réseau : on attend qu'il revienne.
        etat = WIFI_CONNEXION;
    }

    if (etat == WIFI_CONNECTE)
    {
        static uint8_t paquet[1500];
        for (int canal = 0; canal < 2; canal++)
        {
            for (int k = 0; k < 16; k++)
            {
                struct sockaddr_in de;
                socklen_t l = sizeof(de);
                int n = recvfrom(prises[canal], paquet, sizeof(paquet), 0, (struct sockaddr *)&de, &l);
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
                        for (int k = 0; k < 4; k++)
                            mac_ip[k] = (uint8_t)(a >> (8 * k));
                        mac_port = ntohs(de.sin_port);
                        mac_invite = true;
                    }
                }
                rtp_recevoir(&rtp, canal, paquet, n, t);
            }
        }
        rtp_tache(&rtp, t);
    }

    reseau_envoyer_midi();
}
