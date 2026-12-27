// TakoTakt DS : Wi-Fi et MIDI réseau ; l'ensemble (plusieurs DS, sans box).
//
// La DS (DS, DS Lite) ne se connecte qu'aux réseaux ouverts ou en WEP ; une
// DSi en mode DSi accepte aussi le WPA2. Deux prises UDP : 5004 (contrôle) et
// 5005 (données), les ports habituels d'une session MIDI réseau.
//
// L'ensemble passe par le sans-fil local des jeux à plusieurs : le chef
// annonce « TakoTakt » (identifiant ENS_JEU) et envoie ses trames (CMD) ;
// chaque membre y répond (REPLY), sa réponse préparée d'avance. Les trames
// arrivent dans une interruption : elles y sont copiées avec l'heure de leur
// arrivée, et lues dans la boucle (ensemble_pomper).
//
// Le chef y envoie aussi son projet (coeur/envoi.h) : des trames de données
// (DATA) à chaque membre, qui les accuse de même ; par la box, des paquets
// UDP sur la prise de l'ensemble. Leurs premiers octets disent leur sorte.

#include <errno.h>
#include <string.h>

#include <netinet/in.h>
#include <sys/socket.h>

#include <dswifi9.h>
#include <nds.h>
#include <nds/utf.h>

#include "../coeur/ensemble.h"
#include "../coeur/envoi.h"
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

// L'ensemble
#define ENS_JEU 0x54414B54u     // « TAKT » : l'identifiant des annonces de TakoTakt
#define ENS_CANAL 6
static ens_t ens;
static bool ens_pret;               // ens_init fait
static int ens_etat = ENS_E_AUCUN;
static int ens_voulu;               // le mode que la radio prend (ENS_E_CHEF, ENS_E_RECHERCHE ou ENS_E_AUCUN)
static Wifi_AccessPoint chef_ap;    // le chef rejoint
static char chef_nom[NOM_MAX];
static uint32_t perdu_ms;           // l'heure où le chef s'est tu (ENS_E_PERDU)
static uint32_t essai_ms;           // le dernier essai pour le retrouver
static projet_t *ens_projet;
static envoi_t envoi_pj;            // le projet envoyé (le chef) ou reçu (un membre)

// Par la box : une prise UDP (PORT_ENSEMBLE) sur le réseau Wi-Fi. Le chef
// répond à ceux qui lui écrivent (l'adresse et le port d'où ils écrivent : un
// émulateur derrière le partage de son téléphone aussi) ; un membre écrit à
// l'adresse du chef, puis répond à chacune de ses trames, aussitôt lue.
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

// L'ensemble passe par la radio (sans box) : plus de Wi-Fi ni de Mac.
static bool radio_ensemble(void)
{
    return ens_etat != ENS_E_AUCUN && !ens_box;
}

// Les trames reçues dans l'interruption, avec l'heure de leur arrivée.
#define FILE_ENS 16
static struct
{
    uint64_t t;
    int16_t aid, len;
    uint8_t o[ENS_TAILLE_CHEF];
} file_ens[FILE_ENS];
static volatile uint32_t ens_ecrit, ens_lu;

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

// Les paquets de la session et de l'ensemble marqués « voix » (DSCP EF) : un
// point d'accès qui suit le WMM les fait passer par sa file voix, la plus
// rapide (la box Android, vers l'iPhone).
static void marquer_voix(int s)
{
    int tos = 0xB8;
    setsockopt(s, IPPROTO_IP, IP_TOS, &tos, sizeof(tos));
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
        marquer_voix(s);
        prises[i] = s;
    }
    return true;
}

void reseau_wfc(void)
{
    if (radio_ensemble())
        return;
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
    if (radio_ensemble())
        return;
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
    if (!initialise || radio_ensemble())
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
        // dswifi dit « compatible » ce que la radio sait parler (les débits du
        // 802.11b, la protection) ; le reste ne se montre pas.
        if (!reseau_joignable((ap.flags & WFLAG_APDATA_COMPATIBLE) != 0, ap.security_type,
                              (ap.flags & WFLAG_APDATA_CONFIG_IN_WFC) != 0))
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
    if (radio_ensemble() || !initialiser())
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
    if (radio_ensemble())
        return;
    reseau_fermer_session();
    couper_radio();
    veille_ms = 0;
    etat = WIFI_ETEINT;
}

void reseau_veille(void)
{
    if (!initialise || etat == WIFI_VEILLE || etat == WIFI_ETEINT || ens_etat != ENS_E_AUCUN)
        return;
    // Le BY part tout de suite ; la DS se déconnecte un peu après, qu'il ait le
    // temps de sortir.
    reseau_fermer_session();
    veille_ms = (horloge_ms() + 300) | 1;
}

bool reseau_demarrer(const config_t *c)
{
    if (radio_ensemble())
        return false;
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
        case WIFI_ENSEMBLE: return "Ensemble";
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
    if (etat == WIFI_CONNECTE && initialise && !radio_ensemble())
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

// L'ensemble

// Les conversions de l'heure en trame du flux du son, pour le protocole.
static uint64_t tops_de_trame(uint32_t trame)
{
    return audio_tops_trame(trame);
}

static bool trame_de_tops(uint64_t tops, uint32_t *trame)
{
    return audio_trame_tops(tops, trame);
}

// Le nom de la console (réglages de la DS), en UTF-8.
void reseau_nom_console(char *nom, int n)
{
    memset(nom, 0, (size_t)n);
    int l = PersonalData->nameLen;
    if (l > 10)
        l = 10;
    if (l <= 0 || utf16_to_utf8(nom, (size_t)n - 1, (char16_t *)PersonalData->name, (size_t)l * 2) <= 0)
        strcpy(nom, "DS");
}

void ensemble_init(projet_t *p)
{
    ens_projet = p;
    envoi_init(&envoi_pj);
}

// Les membres là à qui envoyer le projet, d'après le protocole (bit 1 à
// 15) : pas les miroirs, qui montrent l'écran du chef (leurs touches ne
// font rien : ils ne pourraient ni l'ouvrir ni le garder).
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
    char nom[NOM_MAX];
    reseau_nom_console(nom, sizeof(nom));
    uint8_t mac[6] = { 0 };
    Wifi_GetData(WIFIGETDATA_MACADDRESS, 6, mac);
    ens_init(&ens, ens_projet, &h, nom, (uint16_t)(mac[4] << 8 | mac[5]));
}

// Une trame arrivée (dans l'interruption) : copiée avec son heure.
static void garder_trame(int aid, int base, int len)
{
    if (ens_ecrit - ens_lu >= FILE_ENS || len <= 0)
        return;
    uint64_t t = horloge_tops64();
    int n = len > ENS_TAILLE_CHEF ? ENS_TAILLE_CHEF : len;
    file_ens[ens_ecrit % FILE_ENS].t = t;
    file_ens[ens_ecrit % FILE_ENS].aid = (int16_t)aid;
    file_ens[ens_ecrit % FILE_ENS].len = (int16_t)n;
    Wifi_RxRawReadPacket((u32)base, (u32)((n + 1) & ~1), file_ens[ens_ecrit % FILE_ENS].o);
    ens_ecrit++;
}

// Les trames du chef (CMD), et ses morceaux de projet (DATA).
static void du_chef(Wifi_MPPacketType type, int base, int len)
{
    if (type == WIFI_MPTYPE_CMD || type == WIFI_MPTYPE_DATA)
        garder_trame(0, base, len);
}

// Les réponses d'un membre (REPLY), et ses accusés (DATA).
static void d_un_membre(Wifi_MPPacketType type, int aid, int base, int len)
{
    if (type == WIFI_MPTYPE_REPLY || type == WIFI_MPTYPE_DATA)
        garder_trame(aid, base, len);
}

// La réponse du membre, prête pour la prochaine trame du chef.
static void preparer_reponse(void)
{
    uint8_t r[ENS_TAILLE_MEMBRE];
    int n = ens_trame_membre(&ens, r);
    Wifi_MultiplayerClientReplyTxFrame(r, (size_t)n);
}

// Les trames reçues, puis celle du chef à envoyer. Appelée aussi pendant le
// dessin (après chaque remplissage du son).
// Par la box

static void fermer_prise_ens(void)
{
    if (prise_ens >= 0)
        closesocket(prise_ens);
    prise_ens = -1;
}

static bool ouvrir_prise_ens(void)
{
    fermer_prise_ens();
    int s = socket(AF_INET, SOCK_DGRAM, 0);
    if (s < 0)
        return false;
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_port = htons(PORT_ENSEMBLE);
    a.sin_addr.s_addr = INADDR_ANY;
    if (bind(s, (struct sockaddr *)&a, sizeof(a)) < 0)
    {
        closesocket(s);
        return false;
    }
    int oui = 1;
    ioctl(s, FIONBIO, &oui);
    marquer_voix(s);
    prise_ens = s;
    return true;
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
        int n = recvfrom(prise_ens, b, sizeof(b), 0, (struct sockaddr *)&de, &l);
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

// Par la box, à chaque tour de boucle : la prise suit le Wi-Fi ; le chef
// oublie les membres muets depuis 3 s ; un membre dit bonjour au chef tant
// qu'il ne l'entend pas (toutes les 200 ms, puis 500 ms s'il l'a perdu).
static void ensemble_tache_box(void)
{
    if (etat != WIFI_CONNECTE)
    {
        fermer_prise_ens();
        if (ens_etat == ENS_E_MEMBRE)
            ens_etat = ENS_E_PERDU;
        return;
    }
    if (prise_ens < 0 && !ouvrir_prise_ens())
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
    if ((ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE) || etat != WIFI_CONNECTE || !initialise)
        return false;
    uint32_t a = (uint32_t)ip[0] | (uint32_t)ip[1] << 8 | (uint32_t)ip[2] << 16 | (uint32_t)ip[3] << 24;
    if (!ip[0] || a == 0xFFFFFFFFu)
        return false;
    ens_preparer();
    if (!ouvrir_prise_ens())
        return false;
    memset(&chef_adr, 0, sizeof(chef_adr));
    chef_adr.sin_family = AF_INET;
    chef_adr.sin_port = htons(PORT_ENSEMBLE);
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

static void ensemble_pomper(void)
{
    if (ens_box)
    {
        pomper_box();
        return;
    }
    while (ens_lu != ens_ecrit)
    {
        uint32_t i = ens_lu % FILE_ENS;
        const uint8_t *o = file_ens[i].o;
        int len = file_ens[i].len, sorte = envoi_sorte(o, len);
        if (ens.role == ENS_CHEF && sorte == PAQUET_ACCUSE)
        {
            envoi_accuse(&envoi_pj, file_ens[i].aid, o, len, file_ens[i].t);
        }
        else if (ens.role == ENS_CHEF)
        {
            ens_recevoir_membre(&ens, file_ens[i].aid, o, len, file_ens[i].t);
        }
        else if (ens.role == ENS_MEMBRE && sorte == PAQUET_MORCEAU)
        {
            static uint8_t a[ENVOI_TAILLE_ACCUSE];
            int na = envoi_recevoir(&envoi_pj, o, len, file_ens[i].t, ens.chef, a);
            if (na)
                Wifi_MultiplayerClientToHostDataTxFrame(a, (size_t)na);
        }
        else if (ens.role == ENS_MEMBRE)
        {
            ens_recevoir_chef(&ens, o, len, file_ens[i].t);
            preparer_reponse();
        }
        ens_lu++;
    }
    if (ens_etat == ENS_E_CHEF && Wifi_MultiplayerGetNumClients() > 0 && ens_a_envoyer(&ens, horloge_tops64()))
    {
        static uint8_t b[ENS_TAILLE_CHEF];
        int n = ens_trame_chef(&ens, horloge_tops64(), b);
        Wifi_MultiplayerHostCmdTxFrame(b, (size_t)n);
    }
    // Les morceaux du projet, à chaque membre, à leur cadence.
    if (ens_etat == ENS_E_CHEF)
    {
        static uint8_t m[ENVOI_TAILLE_PAQUET];
        int aid;
        for (int k = 0, n; k < ENVOI_RAFALE && (n = envoi_paquet(&envoi_pj, horloge_tops64(), membres_la(), &aid, m)) > 0;
             k++)
            Wifi_MultiplayerHostToClientDataTxFrame(aid, m, (size_t)n);
    }
}

// Quitter le réseau et le Mac, puis passer la radio dans un mode de
// l'ensemble.
static bool ens_quitter_wifi(void)
{
    if (isDSiMode() || !initialiser())
    {
        ens_etat = ENS_E_IMPOSSIBLE;
        return false;
    }
    ens_preparer();
    reseau_fermer_session();
    fermer_prises();
    ssid_voulu[0] = 0;
    veille_ms = 0;
    Wifi_DisconnectAP();
    etat = WIFI_ENSEMBLE;
    ens_lu = ens_ecrit;
    return true;
}

// Mener : par la box (le Wi-Fi connecté), ou sans box depuis le Wi-Fi ou
// pendant la recherche d'un chef.
bool ensemble_mener(bool par_box)
{
    envoi_arreter(&envoi_pj);
    if (par_box)
    {
        if ((ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE) || etat != WIFI_CONNECTE || !initialise)
            return false;
        ens_preparer();
        if (!ouvrir_prise_ens())
            return false;
        memset(box_m, 0, sizeof(box_m));
        ens_box = true;
        ens_mener(&ens, true);
        ens_etat = ENS_E_CHEF;
        return true;
    }
    if (ens_etat == ENS_E_RECHERCHE)
        Wifi_IdleMode();
    else if (ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE)
        return false;
    else if (!ens_quitter_wifi())
        return false;
    if (Wifi_MultiplayerHostMode(ENS_MEMBRES_MAX, ENS_TAILLE_CHEF, ENS_TAILLE_MEMBRE) != 0)
    {
        ens_etat = ENS_E_IMPOSSIBLE;
        return false;
    }
    Wifi_MultiplayerFromClientSetPacketHandler(d_un_membre);
    ens_voulu = ENS_E_CHEF;
    ens_etat = ENS_E_PREPARATION;
    return true;
}

bool ensemble_chercher(void)
{
    if (ens_etat == ENS_E_RECHERCHE)
    {
        Wifi_ScanMode();
        return true;
    }
    if (ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE)
        return false;
    if (!ens_quitter_wifi())
        return false;
    if (Wifi_MultiplayerClientMode(ENS_TAILLE_MEMBRE) != 0)
    {
        ens_etat = ENS_E_IMPOSSIBLE;
        return false;
    }
    Wifi_MultiplayerFromHostSetPacketHandler(du_chef);
    ens_voulu = ENS_E_RECHERCHE;
    ens_etat = ENS_E_PREPARATION;
    return true;
}

static void nom_de_chef(const Wifi_AccessPoint *ap, char *nom)
{
    memset(nom, 0, NOM_MAX);
    int l = ap->nintendo.name_len;
    if (l > DSWIFI_BEACON_NAME_SIZE / 2)
        l = DSWIFI_BEACON_NAME_SIZE / 2;
    if (l <= 0 || utf16_to_utf8(nom, NOM_MAX - 1, (char16_t *)ap->nintendo.name, (size_t)l * 2) <= 0)
        strcpy(nom, "DS");
}

static bool est_chef(const Wifi_AccessPoint *ap)
{
    return (ap->flags & WFLAG_APDATA_NINTENDO_TAG) && ap->nintendo.game_id == ENS_JEU;
}

int ensemble_liste(chef_trouve_t *l, int max)
{
    if (ens_etat != ENS_E_RECHERCHE)
        return 0;
    int n = Wifi_GetNumAP(), k = 0;
    for (int i = 0; i < n && k < max; i++)
    {
        Wifi_AccessPoint ap;
        if (Wifi_GetAPData(i, &ap) != WIFI_RETURN_OK || !est_chef(&ap))
            continue;
        chef_trouve_t *c = &l[k++];
        nom_de_chef(&ap, c->nom);
        memcpy(c->bssid, ap.bssid, 6);
        c->membres = ap.nintendo.players_current;
        c->max = ap.nintendo.players_max;
        c->ouvert = ap.nintendo.allows_connections != 0;
        int f = ap.rssi * 100 / 255;
        c->force = f < 0 ? 0 : (f > 100 ? 100 : f);
    }
    return k;
}

// Le chef à rejoindre, dans la liste de la recherche (par son adresse).
static bool trouver_chef(const uint8_t bssid[6], Wifi_AccessPoint *ap)
{
    int n = Wifi_GetNumAP();
    for (int i = 0; i < n; i++)
        if (Wifi_GetAPData(i, ap) == WIFI_RETURN_OK && est_chef(ap) && memcmp(ap->bssid, bssid, 6) == 0)
            return true;
    return false;
}

static bool connecter_chef(const uint8_t bssid[6])
{
    Wifi_AccessPoint ap;
    if (!trouver_chef(bssid, &ap) || Wifi_ConnectOpenAP(&ap) != 0)
        return false;
    chef_ap = ap;
    ens_etat = ENS_E_CONNEXION;
    return true;
}

bool ensemble_rejoindre(const chef_trouve_t *c)
{
    if (ens_etat != ENS_E_RECHERCHE)
        return false;
    snprintf(chef_nom, sizeof(chef_nom), "%s", c->nom);
    snprintf(ens.chef, sizeof(ens.chef), "%s", c->nom);
    return connecter_chef(c->bssid);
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
        ens_etat = ENS_E_AUCUN;
        return;
    }
    if (ens_etat == ENS_E_IMPOSSIBLE)
    {
        ens_etat = ENS_E_AUCUN;
        etat = WIFI_ETEINT;
        return;
    }
    // Le membre garde sa lecture, à son tempo (celui du chef).
    if (ens_pret)
        ens_quitter(&ens);
    Wifi_DisconnectAP();
    Wifi_IdleMode();
    Wifi_InternetMode();
    ens_voulu = ENS_E_AUCUN;
    ens_etat = ENS_E_PREPARATION;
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
        case ENS_E_PREPARATION: return ens_voulu == ENS_E_AUCUN ? "Retour au Wi-Fi" : "Préparation…";
        case ENS_E_CHEF: return "Chef";
        case ENS_E_RECHERCHE: return "Recherche…";
        case ENS_E_CONNEXION: return "Connexion…";
        case ENS_E_MEMBRE: return ens_chef_muet(&ens, horloge_tops64()) ? "Chef muet" : "Membre";
        case ENS_E_PERDU: return "Chef perdu";
        case ENS_E_IMPOSSIBLE: return isDSiMode() ? "Pas en mode DSi" : "Radio refusée";
        default: return "Seule";
    }
}

static void ensemble_tache(void)
{
    switch (ens_etat)
    {
        case ENS_E_PREPARATION:
            if (!Wifi_LibraryModeReady())
                break;
            if (ens_voulu == ENS_E_CHEF)
            {
                Wifi_SetChannel(ENS_CANAL);
                Wifi_MultiplayerAllowNewClients(true);
                Wifi_BeaconStart("TakoTakt", ENS_JEU);
                ens_mener(&ens, false);
                ens_etat = ENS_E_CHEF;
            }
            else if (ens_voulu == ENS_E_RECHERCHE)
            {
                Wifi_ScanMode();
                ens_etat = ENS_E_RECHERCHE;
            }
            else
            {
                // De retour sur le Wi-Fi : l'écran le rallume s'il sert.
                ens_etat = ENS_E_AUCUN;
                etat = WIFI_ETEINT;
            }
            break;
        case ENS_E_CONNEXION:
        {
            int a = Wifi_AssocStatus();
            if (a == ASSOCSTATUS_ASSOCIATED)
            {
                // Rejoint (ou retrouvé) : l'heure du chef se réapprend.
                if (ens.role != ENS_MEMBRE || perdu_ms == 0)
                    ens_rejoindre(&ens, chef_nom, false);
                perdu_ms = 0;
                ens_lu = ens_ecrit;
                preparer_reponse();
                ens_etat = ENS_E_MEMBRE;
            }
            else if (a == ASSOCSTATUS_CANNOTCONNECT)
            {
                Wifi_ScanMode();
                ens_etat = perdu_ms ? ENS_E_PERDU : ENS_E_RECHERCHE;
            }
            break;
        }
        case ENS_E_MEMBRE:
            if (Wifi_AssocStatus() != ASSOCSTATUS_ASSOCIATED)
            {
                // Plus de chef : la lecture continue à son tempo ; on le
                // cherche pour le rejoindre.
                perdu_ms = essai_ms = horloge_ms() | 1;
                Wifi_ScanMode();
                ens_etat = ENS_E_PERDU;
            }
            break;
        case ENS_E_PERDU:
            // Une fois par seconde : est-il revenu dans la recherche ?
            if (horloge_ms() - essai_ms >= 1000)
            {
                essai_ms = horloge_ms();
                connecter_chef(chef_ap.bssid);
            }
            break;
        case ENS_E_CHEF:
            ens_associes(&ens, Wifi_MultiplayerGetClientMask());
            break;
        default:
            break;
    }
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
    ensemble_pomper();
}

// L'envoi du projet à l'Atelier (vers_atelier.c) : une prise à lui, le temps de
// l'envoi, sur un port quelconque (l'Atelier répond d'où on lui écrit).

static int prise_colis = -1;

void reseau_colis_fermer(void)
{
    if (prise_colis >= 0)
        closesocket(prise_colis);
    prise_colis = -1;
}

bool reseau_colis_ouvrir(void)
{
    reseau_colis_fermer();
    const int s = socket(AF_INET, SOCK_DGRAM, 0);
    if (s < 0)
        return false;
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_addr.s_addr = INADDR_ANY;
    if (bind(s, (struct sockaddr *)&a, sizeof(a)) < 0)
    {
        closesocket(s);
        return false;
    }
    int sans_attendre = 1;
    ioctl(s, FIONBIO, &sans_attendre);
    prise_colis = s;
    int oui = 1;
    setsockopt(prise_colis, SOL_SOCKET, SO_BROADCAST, &oui, sizeof(oui));
    return true;
}

void reseau_colis_ecrire(uint32_t ip, uint16_t port, const uint8_t *b, int n)
{
    struct sockaddr_in a;
    memset(&a, 0, sizeof(a));
    a.sin_family = AF_INET;
    a.sin_port = htons(port);
    a.sin_addr.s_addr = ip;
    // Un paquet refusé (la file de la radio pleine) est un paquet perdu :
    // l'Atelier le redemande.
    if (prise_colis >= 0)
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
    if (radio_ensemble())
    {
        // Un envoi à l'Atelier en route : il n'a plus de Wi-Fi.
        if (atelier_occupe())
            atelier_arreter();
        ensemble_tache();
        reseau_envoyer_midi();
        return;
    }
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

    atelier_tache();
    reseau_envoyer_midi();
}

// La mise à jour de l'app est celle de l'iPhone (ios/TakoTaktDS/maj.c) : la
// DS n'en a pas, et Réglages › Écran garde ses deux lignes sur la couleur.
void maj_lire(maj_t *m)
{
    m->etat = MAJ_ABSENTE;
    m->version = m->nouvelle = 0;
}

void maj_chercher(void)
{
}

void maj_installer(void)
{
}
