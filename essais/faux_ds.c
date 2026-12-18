// Synthé DS, banc d'essai : une fausse DS.
//
// Les touches et le stylet que le banc décide, la mémoire vidéo, une carte en
// mémoire (les projets), un Wi-Fi et une session MIDI simulés. Rien ne part
// sur le réseau ; les messages MIDI que la DS enverrait sont comptés.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#include <nds.h>

#include "../source/coeur/sequenceur.h"
#include "../source/ds/plateforme.h"
#include "faux_ds.h"

// Touches et stylet

static u32 tenues, avant, appuyees, lachees;
static int stylet_x, stylet_y;

void faux_entrees(u32 touches, bool stylet, int x, int y)
{
    tenues = touches | (stylet ? KEY_TOUCH : 0);
    stylet_x = x;
    stylet_y = y;
}

void scanKeys(void)
{
    appuyees = tenues & ~avant;
    lachees = avant & ~tenues;
    avant = tenues;
}

u32 keysDown(void) { return appuyees; }
u32 keysUp(void) { return lachees; }
u32 keysHeld(void) { return tenues; }
u32 keysDownRepeat(void) { return appuyees; }
void keysSetRepeat(u8 delai, u8 cadence) { (void)delai; (void)cadence; }

void touchRead(touchPosition *t)
{
    memset(t, 0, sizeof(*t));
    t->px = (u16)stylet_x;
    t->py = (u16)stylet_y;
}

// Vidéo

static u16 vram[2][256 * 256];

void videoSetMode(u32 mode) { (void)mode; }
void videoSetModeSub(u32 mode) { (void)mode; }
void vramSetBankA(int r) { (void)r; }
void vramSetBankC(int r) { (void)r; }
void lcdMainOnTop(void) {}
int bgInit(int c, int t, int s, int m, int g) { (void)c; (void)t; (void)s; (void)m; (void)g; return 0; }
int bgInitSub(int c, int t, int s, int m, int g) { (void)c; (void)t; (void)s; (void)m; (void)g; return 4; }
u16 *bgGetGfxPtr(int id) { return vram[id >= 4]; }
void DC_FlushRange(const void *p, size_t n) { (void)p; (void)n; }
void dmaCopyWords(int canal, const void *src, void *dst, size_t n) { (void)canal; memmove(dst, src, n); }

const u16 *faux_vram(int ecran)
{
    return vram[ecran];
}

// Horloge, son, processeur

static uint64_t micro;

void faux_temps(uint32_t us)
{
    micro += us;
}

void horloge_init(void (*m)(void)) { (void)m; }
uint32_t horloge_tops(void) { return (uint32_t)(micro * 33513982u / 1000000u); }
uint32_t horloge_frequence(void) { return 33513982u; }
uint64_t horloge_100us(void) { return micro / 100; }
uint32_t horloge_ms(void) { return (uint32_t)(micro / 1000); }
void audio_init(void) {}
void audio_tache(void) {}
uint32_t audio_decrochages(void) { return 0; }
uint32_t audio_tops_son(void) { return 0; }
bool audio_decrochage_recent(void) { return false; }
void charge_ajouter(int quoi, uint32_t tops) { (void)quoi; (void)tops; }

int charge(int quoi)
{
    static const int parts[NB_CHARGES] = { 38, 50, 10, 2 };
    return quoi >= 0 && quoi < NB_CHARGES ? parts[quoi] : 0;
}

int charge_totale(void) { return 62; }

// Carte : les projets en mémoire

#define CARTE_MAX 600

static struct
{
    int numero;
    projet_t p;
} carte[CARTE_MAX];
static int nb_carte;
static bool carte_presente = true;
static config_t config_carte;
static bool config_ecrite;

void faux_carte(bool presente)
{
    carte_presente = presente;
    nb_carte = 0;
    config_ecrite = false;
}

int faux_carte_nb(void)
{
    return nb_carte;
}

bool stockage_init(void) { return carte_presente; }
bool stockage_pret(void) { return carte_presente; }

static int trouver(int numero)
{
    for (int i = 0; i < nb_carte; i++)
        if (carte[i].numero == numero)
            return i;
    return -1;
}

static int comparer(const void *a, const void *b)
{
    const fiche_projet_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : x->numero - y->numero;
}

int stockage_lister(fiche_projet_t *liste, int max)
{
    if (!carte_presente)
        return 0;
    int n = 0;
    for (int i = 0; i < nb_carte && n < max; i++)
    {
        if (!projet_nom_de(&carte[i].p, sizeof(projet_t), liste[n].nom))
            continue;
        liste[n].numero = (uint16_t)carte[i].numero;
        n++;
    }
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer);
    return n;
}

int stockage_numero_libre(void)
{
    for (int i = 1; i <= NUMERO_MAX; i++)
        if (trouver(i) < 0)
            return i;
    return 0;
}

bool stockage_enregistrer(int numero, const projet_t *p)
{
    if (!carte_presente || numero <= 0 || numero > NUMERO_MAX)
        return false;
    int i = trouver(numero);
    if (i < 0)
    {
        if (nb_carte == CARTE_MAX)
            return false;
        i = nb_carte++;
        carte[i].numero = numero;
    }
    carte[i].p = *p;
    return true;
}

bool stockage_charger(int numero, projet_t *p)
{
    int i = carte_presente ? trouver(numero) : -1;
    if (i < 0)
        return false;
    projet_t lu;
    if (!projet_relire(&carte[i].p, sizeof(projet_t), &lu))
        return false;
    *p = lu;
    return true;
}

bool stockage_existe(int numero)
{
    return carte_presente && trouver(numero) >= 0;
}

bool stockage_supprimer(int numero)
{
    int i = carte_presente ? trouver(numero) : -1;
    if (i < 0)
        return false;
    carte[i] = carte[--nb_carte];
    return true;
}

void config_defaut(config_t *c)
{
    memset(c, 0, sizeof(*c));
    memcpy(c->magie, "SYD2", 4);
    c->ip[0] = 192;
    c->ip[1] = 168;
    c->ip[2] = 1;
    c->ip[3] = 10;
    c->port = 5004;
}

bool config_lire(config_t *c)
{
    if (!config_ecrite)
        return false;
    *c = config_carte;
    config_corriger(c);     // comme stockage.c
    return true;
}

bool config_ecrire(const config_t *c)
{
    if (!carte_presente)
        return false;
    config_carte = *c;
    config_ecrite = true;
    return true;
}

// Wi-Fi et session simulés

static int etat_wifi = WIFI_ETEINT;
static rtp_t rtp;
static int tenues_midi[16][128];
static uint32_t notes_envoyees;

void faux_reseau_init(void)
{
    etat_wifi = WIFI_ETEINT;
    memset(&rtp, 0, sizeof(rtp));
    memset(tenues_midi, 0, sizeof(tenues_midi));
    notes_envoyees = 0;
}

void reseau_wfc(void) { etat_wifi = WIFI_CONNECTE; }
void reseau_chercher(void) { etat_wifi = WIFI_RECHERCHE; }

int reseau_liste(point_acces_t *aps, int max)
{
    static const point_acces_t faux[3] =
    {
        { "Studio-DS", 0, 90, false },
        { "Box-Maison", 3, 60, false },
        { "Vieux-routeur", 1, 35, true },
    };
    int n = max < 3 ? max : 3;
    memcpy(aps, faux, sizeof(faux[0]) * (size_t)n);
    return n;
}

bool reseau_rejoindre(const point_acces_t *ap)
{
    if (!ap->wfc && ap->securite != 0)
        return false;
    etat_wifi = WIFI_CONNECTE;
    return true;
}

void reseau_couper(void)
{
    etat_wifi = WIFI_ETEINT;
    rtp.etat = RTP_ARRET;
}

int reseau_etat(void) { return etat_wifi; }

const char *reseau_texte(void)
{
    switch (etat_wifi)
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
    return etat_wifi == WIFI_CONNECTE ? 0x2A01A8C0u : 0;    // 192.168.1.42
}

void reseau_session(const uint8_t ip[4], int port)
{
    (void)ip;
    (void)port;
    if (etat_wifi != WIFI_CONNECTE)
        return;
    rtp.etat = RTP_CONNECTE;
    rtp.voulu = true;
    strcpy(rtp.nom_distant, "Session 1");
    rtp.latence = 23;
    rtp.t_synchro = horloge_100us() + 1;
}

void reseau_fermer_session(void)
{
    rtp.etat = RTP_ARRET;
    rtp.voulu = false;
}

void reseau_veille(void)
{
    if (etat_wifi != WIFI_CONNECTE && etat_wifi != WIFI_CONNEXION)
        return;
    reseau_fermer_session();
    etat_wifi = WIFI_VEILLE;
}

bool reseau_demarrer(const config_t *c)
{
    if (!c->wifi)
        return false;
    etat_wifi = WIFI_CONNECTE;
    reseau_session(c->ip, c->port);
    return true;
}

static bool invite_simulee;
static uint8_t invite_ip[4];
static int invite_port;

void faux_mac_invite(const uint8_t ip[4], int port)
{
    memcpy(invite_ip, ip, 4);
    invite_port = port;
    invite_simulee = true;
}

void reseau_paquets(paquets_t *p)
{
    memset(p, 0, sizeof(*p));
    p->envoyes = notes_envoyees;
}

bool reseau_mac_invite(uint8_t ip[4], int *port)
{
    if (!invite_simulee)
        return false;
    invite_simulee = false;
    memcpy(ip, invite_ip, 4);
    *port = invite_port;
    return true;
}

const rtp_t *reseau_rtp(void) { return &rtp; }
uint32_t reseau_messages_recus(void) { return 0; }
uint32_t reseau_messages_envoyes(void) { return notes_envoyees; }

// Vide la file MIDI comme le ferait le réseau, en suivant les notes tenues.
void reseau_tache(void)
{
    uint8_t b[512];
    int n;
    while ((n = seq_midi_a_envoyer(b, sizeof(b))) > 0)
    {
        for (int i = 0; i < n;)
        {
            uint8_t st = b[i];
            int l = st >= 0xF8 ? 1 : ((st & 0xF0) == 0xC0 || (st & 0xF0) == 0xD0 ? 2 : 3);
            if ((st & 0xF0) == 0x90 && b[i + 2])
            {
                tenues_midi[st & 15][b[i + 1] & 127]++;
                notes_envoyees++;
            }
            else if ((st & 0xF0) == 0x80 || ((st & 0xF0) == 0x90 && !b[i + 2]))
            {
                if (tenues_midi[st & 15][b[i + 1] & 127] > 0)
                    tenues_midi[st & 15][b[i + 1] & 127]--;
            }
            i += l;
        }
    }
}

void faux_notes_midi_detail(void)
{
    for (int c = 0; c < 16; c++)
        for (int k = 0; k < 128; k++)
            if (tenues_midi[c][k])
                printf("    tenue : canal %d, note %d (×%d)\n", c + 1, k, tenues_midi[c][k]);
}

int faux_notes_midi_tenues(void)
{
    int n = 0;
    for (int c = 0; c < 16; c++)
        for (int k = 0; k < 128; k++)
            n += tenues_midi[c][k];
    return n;
}

uint32_t faux_notes_envoyees(void)
{
    return notes_envoyees;
}
