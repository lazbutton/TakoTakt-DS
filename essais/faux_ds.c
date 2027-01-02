// Synthé DS, banc d'essai : une fausse DS.
//
// Les touches et le stylet que le banc décide, la mémoire vidéo, une carte en
// mémoire (les projets), un Wi-Fi et une session MIDI simulés. Rien ne part
// sur le réseau ; les messages MIDI que la DS enverrait sont comptés.

#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#include <nds.h>

#include "../source/coeur/ensemble.h"
#include "../source/coeur/sequenceur.h"
#include "../source/ds/autre_jeu.h"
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
uint64_t horloge_tops64(void) { return micro * 33513982u / 1000000u; }

// Le son : la trame rendue maintenant s'entend un tampon (31 ms) plus tard,
// 1 023 tops par trame (546 trames par image de 16 667 µs).
#define FAUX_LATENCE (1024u * 1024u)
uint64_t audio_tops_trame(uint32_t trame)
{
    int32_t d = (int32_t)(trame - moteur_trames_sorties());
    return (uint64_t)((int64_t)horloge_tops64() + FAUX_LATENCE + (int64_t)d * 1023);
}

bool audio_trame_tops(uint64_t tops, uint32_t *trame)
{
    int64_t d = (int64_t)tops - (int64_t)horloge_tops64() - FAUX_LATENCE;
    *trame = moteur_trames_sorties() + (uint32_t)(int32_t)(d / 1023);
    return true;
}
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
    char fichier[FICHIER_MAX];
    projet_t p;
} carte[CARTE_MAX];
static int nb_carte;
static bool carte_presente = true;
bool stockage_vivant;
static config_t config_carte;
static bool config_ecrite;

// Et des sons du Lab : le contenu de leurs fichiers.
#define SONS_CARTE_MAX 16
static struct
{
    char fichier[FICHIER_MAX];
    uint8_t *octets;
    uint32_t n;
    uint32_t date;          // l'ordre où ils sont arrivés
} sons[SONS_CARTE_MAX];
static int nb_sons;
static uint32_t date_sons;

void faux_carte(bool presente)
{
    carte_presente = presente;
    nb_carte = 0;
    while (nb_sons)
        free(sons[--nb_sons].octets);
    config_ecrite = false;
}

int faux_carte_nb(void)
{
    return nb_carte;
}

bool stockage_init(void) { return carte_presente; }
bool stockage_pret(void) { return carte_presente; }

// Comme la carte (FAT) : Demo et demo sont le même fichier.
static int trouver(const char *fichier)
{
    for (int i = 0; i < nb_carte; i++)
        if (!strcasecmp(carte[i].fichier, fichier))
            return i;
    return -1;
}

static bool pris(const char *fichier, void *ctx)
{
    (void)ctx;
    return trouver(fichier) >= 0;
}

static int comparer(const void *a, const void *b)
{
    const fiche_projet_t *x = a, *y = b;
    int c = strcasecmp(x->nom, y->nom);
    return c ? c : strcmp(x->fichier, y->fichier);
}

int faux_listes;
bool faux_liste_son;

int stockage_lister(fiche_projet_t *liste, int max, void (*entre)(void))
{
    faux_listes++;
    faux_liste_son = entre != NULL;
    if (!carte_presente)
        return 0;
    int n = 0;
    for (int i = 0; i < nb_carte && n < max; i++)
    {
        if (!projet_nom_de(&carte[i].p, sizeof(projet_t), liste[n].nom))
            continue;
        strcpy(liste[n].fichier, carte[i].fichier);
        n++;
        if (entre)
            entre();
    }
    qsort(liste, (size_t)n, sizeof(liste[0]), comparer);
    return n;
}

bool stockage_enregistrer(const char *actuel, const projet_t *p, char fichier[FICHIER_MAX])
{
    char choisi[FICHIER_MAX];
    if (!carte_presente || !projet_fichier_choisir(p->nom, actuel, pris, NULL, choisi))
        return false;
    int i = trouver(choisi);
    if (i < 0)
    {
        if (nb_carte == CARTE_MAX)
            return false;
        i = nb_carte++;
    }
    strcpy(carte[i].fichier, choisi);
    carte[i].p = *p;
    if (actuel && actuel[0] && strcasecmp(actuel, choisi) != 0)
        stockage_supprimer(actuel);
    strcpy(fichier, choisi);
    return true;
}

bool stockage_charger(const char *fichier, projet_t *p)
{
    int i = carte_presente ? trouver(fichier) : -1;
    if (i < 0)
        return false;
    projet_t lu;
    if (!projet_relire(&carte[i].p, sizeof(projet_t), &lu))
        return false;
    *p = lu;
    return true;
}

bool stockage_existe(const char *fichier)
{
    return carte_presente && trouver(fichier) >= 0;
}

bool stockage_supprimer(const char *fichier)
{
    int i = carte_presente ? trouver(fichier) : -1;
    if (i < 0)
        return false;
    carte[i] = carte[--nb_carte];
    return true;
}

void faux_son(const char *fichier, const void *octets, uint32_t n)
{
    if (nb_sons == SONS_CARTE_MAX)
        abort();
    snprintf(sons[nb_sons].fichier, FICHIER_MAX, "%s", fichier);
    sons[nb_sons].octets = malloc(n);
    memcpy(sons[nb_sons].octets, octets, n);
    sons[nb_sons].date = ++date_sons;
    sons[nb_sons++].n = n;
}

static int trouver_son(const char *fichier)
{
    for (int i = 0; carte_presente && i < nb_sons; i++)
        if (!strcasecmp(sons[i].fichier, fichier))
            return i;
    return -1;
}

bool stockage_son_ouvrir(const char *fichier, son_ouvert_t *s)
{
    int i = trouver_son(fichier);
    if (i < 0)
        return false;
    *s = (son_ouvert_t){ .f = i, .octets = sons[i].n, .date = sons[i].date };
    return true;
}

static const uint8_t *son_octets(int f);
bool stockage_son_lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    const son_ouvert_t *s = ctx;
    if ((uint64_t)position + n > s->octets)
        return false;
    memcpy(octets, son_octets(s->f) + position, n);
    return true;
}

void stockage_son_fermer(son_ouvert_t *s) { s->f = -1; }

int stockage_lister_sons(fiche_lab_t *liste, int max, void (*entre)(void))
{
    int n = 0;
    for (int i = 0; carte_presente && i < nb_sons && n < max; i++)
    {
        strcpy(liste[n].fichier, sons[i].fichier);
        if (son_fiche(&liste[n]))
            n++;
        if (entre)
            entre();
    }
    qsort(liste, (size_t)n, sizeof(liste[0]), fiches_comparer);
    return n;
}

// Ranger les sons, comme stockage.c, sur les fichiers gardés en mémoire.

static bool son_pris(const char *fichier, void *ctx)
{
    (void)ctx;
    return trouver_son(fichier) >= 0;
}

bool stockage_son_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX])
{
    int i = trouver_son(fichier);
    char choisi[FICHIER_MAX];
    if (i < 0 || sons[i].n < FSON_ENTETE || fson_renommer(sons[i].octets, nom) != FSON_OK
        || !projet_fichier_choisir(nom, fichier, son_pris, NULL, choisi))
        return false;
    strcpy(sons[i].fichier, choisi);
    strcpy(nouveau, choisi);
    return true;
}

typedef struct
{
    uint8_t *octets;
    uint32_t n;
} copie_son_t;

static bool ecrire_copie(void *ctx, const void *octets, uint32_t n)
{
    copie_son_t *c = ctx;
    c->octets = realloc(c->octets, c->n + n);
    memcpy(c->octets + c->n, octets, n);
    c->n += n;
    return true;
}

// Une copie du son i, avec une autre étiquette si « e » n'est pas nul ; faux
// s'il ne se recopie pas (abîmé).
static bool recopier_son(int i, const fson_etiquette_t *e, copie_son_t *c)
{
    static fson_lecteur_t l;
    static uint8_t tampon[FSON_BLOC];
    son_ouvert_t s = { .f = i, .octets = sons[i].n };
    *c = (copie_son_t){ NULL, 0 };
    if (fson_ouvrir(&l, stockage_son_lire, &s, s.octets) == FSON_OK
        && fson_recopier(&l, NULL, e, ecrire_copie, c, tampon, sizeof(tampon)) == FSON_OK)
        return true;
    free(c->octets);
    return false;
}

bool stockage_son_dupliquer(const char *fichier, char copie[FICHIER_MAX])
{
    int i = trouver_son(fichier);
    fson_entete_t entete;
    son_ouvert_t s = { .f = i, .octets = i < 0 ? 0 : sons[i].n };
    char choisi[FICHIER_MAX];
    copie_son_t c;
    if (i < 0 || nb_sons == SONS_CARTE_MAX || fson_lire_entete(stockage_son_lire, &s, s.octets, &entete) != FSON_OK
        || !projet_fichier_choisir(entete.nom, "", son_pris, NULL, choisi) || !recopier_son(i, NULL, &c))
        return false;
    faux_son(choisi, c.octets, c.n);
    free(c.octets);
    strcpy(copie, choisi);
    return true;
}

bool stockage_son_supprimer(const char *fichier)
{
    int i = trouver_son(fichier);
    if (i < 0)
        return false;
    free(sons[i].octets);
    sons[i] = sons[--nb_sons];
    return true;
}

bool stockage_son_marquer(const char *fichier, uint8_t favori, const char *etiquette)
{
    int i = trouver_son(fichier);
    fson_etiquette_t e;
    copie_son_t c;
    fson_etiquette_regler(&e, favori, etiquette);
    if (i < 0 || !recopier_son(i, &e, &c))
        return false;
    free(sons[i].octets);
    sons[i].octets = c.octets;
    sons[i].n = c.n;
    sons[i].date = ++date_sons;
    return true;
}

// Un morceau qui arrive du Mac : ses sons à part, puis parmi les autres ; rien
// n'y est remplacé (stockage.c, essayé pour de vrai par recevoir.c).
int faux_carte_pleine;
static struct { uint8_t *octets; uint32_t n; } arrives[1 + COLIS_SONS_MAX];
static char ranges[COLIS_SONS_MAX][FICHIER_MAX];
static int nb_ranges;
#define SON_ARRIVE 1000         // « f » d'un son à part : son rang, après ceux de la carte

static const uint8_t *son_octets(int f)
{
    return f >= SON_ARRIVE ? arrives[f - SON_ARRIVE].octets : sons[f].octets;
}
bool stockage_arrivee_ouvrir(int n, son_ouvert_t *s)
{
    if (!carte_presente || n < 0 || n > COLIS_SONS_MAX)
        return false;
    free(arrives[n].octets);
    arrives[n].octets = NULL;
    arrives[n].n = 0;
    *s = (son_ouvert_t){ .f = SON_ARRIVE + n };
    return true;
}
bool stockage_arrivee_ecrire(son_ouvert_t *s, const void *octets, uint32_t n)
{
    const int i = s->f - SON_ARRIVE;
    if (!carte_presente || faux_carte_pleine)
    {
        errno = faux_carte_pleine ? faux_carte_pleine : EIO;
        return false;
    }
    arrives[i].octets = realloc(arrives[i].octets, arrives[i].n + n);
    memcpy(arrives[i].octets + arrives[i].n, octets, n);
    s->octets = arrives[i].n += n;
    return true;
}
static bool son_pris_ou_nomme(const char *fichier, void *ctx) { return son_pris(fichier, NULL) || colis_nomme(ctx, fichier); }
bool stockage_arrivee_ranger_son(int n, const char *voulu, const projet_t *p, char nom[FICHIER_MAX])
{
    char libre[FICHIER_MAX] = { 0 };
    strcpy(libre, voulu);
    if (!carte_presente || nb_sons == SONS_CARTE_MAX
        || (son_pris(libre, NULL) && !projet_fichier_choisir(voulu, "", son_pris_ou_nomme, (void *)p, libre)))
        return false;
    faux_son(libre, arrives[n].octets, arrives[n].n);
    strcpy(ranges[nb_ranges++], libre);
    strcpy(nom, libre);
    return true;
}
bool stockage_arrivee_ranger_projet(const projet_t *p, char fichier[FICHIER_MAX])
{
    if (!stockage_enregistrer("", p, fichier))
        return false;
    nb_ranges = 0;
    return true;
}
void stockage_arrivee_finir(void)
{
    for (int i = 0; i <= COLIS_SONS_MAX; i++)
    {
        free(arrives[i].octets);
        arrives[i].octets = NULL;
        arrives[i].n = 0;
    }
    while (nb_ranges)
        stockage_son_supprimer(ranges[--nb_ranges]);
}

// Les dossiers que se partagent les deux jeux et la coque : de vrais fichiers,
// sous essais/captures/carte/ (« make clean » les ôte avec les captures).
bool stockage_chemin(const char *dossier, const char *nom, char *chemin, size_t n)
{
    if (!carte_presente || !dossier[0] || !nom[0] || strchr(dossier, '/') || strchr(nom, '/') || nom[0] == '.')
        return false;
    char d[160];
    mkdir("captures", 0777);
    mkdir("captures/carte", 0777);
    snprintf(d, sizeof(d), "captures/carte/%s", dossier);
    mkdir(d, 0777);
    int l = snprintf(chemin, n, "%s/%s", d, nom);
    return l > 0 && (size_t)l < n;
}

// La coque : absente au départ, comme sur la DS ; présente, elle note ce
// qu'on lui demande.
static bool coque_la;
static int coque_n, coque_quoi;
static char coque_fichier[160];

void faux_coque(bool presente)
{
    coque_la = presente;
    coque_n = 0;
    coque_quoi = -1;
    coque_fichier[0] = 0;
}

int faux_coque_demandes(int *quoi, const char **fichier)
{
    if (quoi)
        *quoi = coque_quoi;
    if (fichier)
        *fichier = coque_fichier;
    return coque_n;
}

bool coque_demander(int quoi, const char *fichier)
{
    if (!coque_la || quoi == COQUE_PRESENTE)
        return coque_la;
    coque_n++;
    coque_quoi = quoi;
    snprintf(coque_fichier, sizeof(coque_fichier), "%s", fichier ? fichier : "");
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
    atelier_arreter();
    faux_atelier(FAUX_ATELIER_ABSENT);
}

static int ens_etat = ENS_E_AUCUN;

void reseau_wfc(void)
{
    if (ens_etat == ENS_E_AUCUN)
        etat_wifi = WIFI_CONNECTE;
}

void reseau_chercher(void)
{
    if (ens_etat == ENS_E_AUCUN)
        etat_wifi = WIFI_RECHERCHE;
}

// Ce que capte la radio : deux réseaux joignables et deux qu'elle ne montre
// pas (protégé sans réglage WFC ; ouvert, mais pas en 802.11b).
int reseau_liste(point_acces_t *aps, int max)
{
    static const struct
    {
        point_acces_t ap;
        bool compatible;
    } ondes[] =
    {
        { { "Box-Maison", 3, 80, false }, true },
        { { "Studio-DS", 0, 90, false }, true },
        { { "Box-Rapide", 0, 70, false }, false },
        { { "Vieux-routeur", 1, 35, true }, true },
    };
    int k = 0;
    for (size_t i = 0; i < sizeof(ondes) / sizeof(ondes[0]) && k < max; i++)
        if (reseau_joignable(ondes[i].compatible, ondes[i].ap.securite, ondes[i].ap.wfc))
            aps[k++] = ondes[i].ap;
    return k;
}

bool reseau_rejoindre(const point_acces_t *ap)
{
    if (ens_etat != ENS_E_AUCUN || (!ap->wfc && ap->securite != 0))
        return false;
    etat_wifi = WIFI_CONNECTE;
    return true;
}

void reseau_couper(void)
{
    if (ens_etat != ENS_E_AUCUN)
        return;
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
        case WIFI_ENSEMBLE: return "Ensemble";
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
    if (etat_wifi != WIFI_CONNECTE || ens_etat != ENS_E_AUCUN)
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
    if (!c->wifi || ens_etat != ENS_E_AUCUN)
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

// Le faux Atelier : une demande à la fois, redite quand la DS se remet à offrir.
static struct
{
    int comment;
    bool prise, demande, fini;
    uint32_t numero, taille[COLIS_FICHIERS_MAX], octets, position, voulus, total;
    int nb, fichier, compte;
    char projet[NOM_MAX];
} mac_d_ici;

void faux_atelier(int comment)
{
    memset(&mac_d_ici, 0, sizeof(mac_d_ici));
    mac_d_ici.comment = comment;
}
uint32_t faux_atelier_octets(void) { return mac_d_ici.octets; }
const char *faux_atelier_projet(void) { return mac_d_ici.projet; }

bool reseau_colis_ouvrir(void) { return mac_d_ici.prise = true; }
void reseau_colis_fermer(void) { mac_d_ici.prise = false; }
void reseau_nom_console(char *nom, int n)
{
    memset(nom, 0, (size_t)n);
    strcpy(nom, "Laz");
}

static uint32_t petit32(const uint8_t *b)
{
    return (uint32_t)b[0] | (uint32_t)b[1] << 8 | (uint32_t)b[2] << 16 | (uint32_t)b[3] << 24;
}

// Les morceaux suivants à demander : ceux de ce fichier, sinon du prochain.
static void mac_avancer(void)
{
    while (!mac_d_ici.voulus && mac_d_ici.fichier < mac_d_ici.nb)
    {
        const uint32_t reste = mac_d_ici.position < mac_d_ici.taille[mac_d_ici.fichier]
                                   ? mac_d_ici.taille[mac_d_ici.fichier] - mac_d_ici.position : 0;
        const uint32_t n = (reste + COLIS_MORCEAU - 1) / COLIS_MORCEAU;
        if (n)
        {
            mac_d_ici.voulus = n >= 32 ? 0xFFFFFFFFu : (1u << n) - 1;
            return;
        }
        mac_d_ici.fichier++;
        mac_d_ici.position = 0;
    }
    mac_d_ici.fini = !mac_d_ici.voulus;
}

// Dans l'autre sens : il propose à la DS qui attend, puis lui donne ce qu'elle
// demande, un paquet sur huit perdu.
static struct
{
    projet_t p;
    uint8_t *octets;
    uint32_t n, jeton, reste, position, parti;
    char son[FICHIER_MAX];
    bool demande;
    int fichier, compte, fin;
} envoi_d_ici;

void faux_atelier_a(const projet_t *p, const char *son, const void *octets, uint32_t n)
{
    free(envoi_d_ici.octets);
    memset(&envoi_d_ici, 0, sizeof(envoi_d_ici));
    envoi_d_ici.p = *p;
    if (!son)
        return;
    strcpy(envoi_d_ici.son, son);
    envoi_d_ici.octets = malloc(n);
    memcpy(envoi_d_ici.octets, octets, n);
    envoi_d_ici.n = n;
}
int faux_atelier_fin(void) { return envoi_d_ici.fin; }

static void envoi_ecrire(uint32_t ip, uint16_t port, const uint8_t *b, int n)
{
    if (!mac_d_ici.prise || ip == ATELIER_A_TOUS || port != PORT_COLIS || n < 8)
        return;
    if (b[2] == 'R')
        envoi_d_ici.jeton = petit32(b + 4);
    else if (b[2] == 'W')
    {
        envoi_d_ici.demande = true;
        envoi_d_ici.fichier = b[8];
        envoi_d_ici.position = petit32(b + 12);
        envoi_d_ici.reste = petit32(b + 16);
    }
    else if ((b[2] == 'S' || b[2] == 'A') && envoi_d_ici.jeton && petit32(b + 4) == envoi_d_ici.jeton)     // pas la fin de l'envoi d'avant, redite
        envoi_d_ici.fin = b[2] == 'S' ? b[8] : -1;
}

static bool lire_envoye(void *ctx, uint32_t ou, void *vers, uint32_t n)
{
    (void)ctx;
    if (ou > envoi_d_ici.n || n > envoi_d_ici.n - ou)
        return false;
    memcpy(vers, envoi_d_ici.octets + ou, n);
    return true;
}

static int envoi_lire(uint32_t *ip, uint16_t *port, uint8_t *b)
{
    if (!envoi_d_ici.jeton || envoi_d_ici.fin || ++envoi_d_ici.compte % 3 == 0)
        return 0;
    *ip = 0x0101A8C0u;
    *port = PORT_COLIS;
    memset(b, 0, COLIS_PAQUET);
    memcpy(b, "TCP\1", 4);
    memcpy(b + 4, &envoi_d_ici.jeton, 4);
    const uint32_t tailles[2] = { sizeof(projet_t), envoi_d_ici.n };
    const uint8_t *octets[2] = { (const uint8_t *)&envoi_d_ici.p, envoi_d_ici.octets };
    if (!envoi_d_ici.demande)
    {
        static fson_lecteur_t l;
        const int nb = envoi_d_ici.n ? 2 : 1;
        b[8] = (uint8_t)nb;
        memcpy(b + 12, envoi_d_ici.p.nom, NOM_MAX);
        for (int i = 0; i < nb; i++)
        {
            const uint32_t crc = fson_crc(0, octets[i], tailles[i]);
            const uint32_t e = i && fson_ouvrir(&l, lire_envoye, NULL, envoi_d_ici.n) == FSON_OK ? fson_empreinte(&l) : 0;
            memcpy(b + 36 + 44 * i, &tailles[i], 4);
            memcpy(b + 40 + 44 * i, &crc, 4);
            memcpy(b + 44 + 44 * i, &e, 4);
            strcpy((char *)b + 48 + 44 * i, i ? envoi_d_ici.son : "x");
        }
        return 36 + 44 * nb;
    }
    if (!envoi_d_ici.reste || (mac_d_ici.comment == FAUX_ATELIER_ENVOIE_ET_SE_TAIT && envoi_d_ici.parti > 3000))
        return 0;
    const uint32_t ou = envoi_d_ici.position + (uint32_t)__builtin_ctz(envoi_d_ici.reste) * COLIS_MORCEAU;
    const uint32_t reste = tailles[envoi_d_ici.fichier] - ou, k = reste < COLIS_MORCEAU ? reste : COLIS_MORCEAU;
    envoi_d_ici.reste &= envoi_d_ici.reste - 1;
    if (envoi_d_ici.compte % 8 == 0)
        return 0;
    b[2] = 'M';
    b[8] = (uint8_t)envoi_d_ici.fichier;
    b[10] = (uint8_t)k;
    b[11] = (uint8_t)(k >> 8);
    memcpy(b + 12, &ou, 4);
    memcpy(b + 16, octets[envoi_d_ici.fichier] + ou, k);
    envoi_d_ici.parti += k;
    return 16 + (int)k;
}

void reseau_colis_ecrire(uint32_t ip, uint16_t port, const uint8_t *b, int n)
{
    // L'offre part deux fois : à l'adresse du Mac, et à tout le réseau.
    if (mac_d_ici.comment >= FAUX_ATELIER_ENVOIE)
    {
        envoi_ecrire(ip, port, b, n);
        return;
    }
    if (!mac_d_ici.prise || mac_d_ici.comment == FAUX_ATELIER_ABSENT || ip == ATELIER_A_TOUS || port != PORT_COLIS
        || ++mac_d_ici.compte % 8 == 0)
        return;
    if (b[2] == 'O')
    {
        if (petit32(b + 4) != mac_d_ici.numero)
        {
            const int comment = mac_d_ici.comment;
            faux_atelier(comment);
            mac_d_ici.prise = true;
            mac_d_ici.numero = petit32(b + 4);
            mac_d_ici.nb = b[8];
            memcpy(mac_d_ici.projet, b + 36, NOM_MAX);
            for (int i = 0; i < mac_d_ici.nb; i++)
                mac_d_ici.total += mac_d_ici.taille[i] = petit32(b + 60 + 36 * i);
            mac_avancer();
        }
        mac_d_ici.demande = true;
    }
    else if (b[2] == 'M' && b[8] == mac_d_ici.fichier && n > 16)
    {
        const uint32_t bit = 1u << (petit32(b + 12) - mac_d_ici.position) / COLIS_MORCEAU;
        if (mac_d_ici.voulus & bit)
            mac_d_ici.octets += (uint32_t)n - 16;
        mac_d_ici.voulus &= ~bit;
        if (!mac_d_ici.voulus)
        {
            mac_d_ici.position += 32 * COLIS_MORCEAU;
            mac_avancer();
            mac_d_ici.demande = true;
        }
    }
}

int reseau_colis_lire(uint32_t *ip, uint16_t *port, uint8_t *b, int n)
{
    if (mac_d_ici.comment >= FAUX_ATELIER_ENVOIE)
        return envoi_lire(ip, port, b);
    if (!mac_d_ici.demande || n < 28 || (mac_d_ici.comment == FAUX_ATELIER_SE_TAIT && mac_d_ici.octets > 3000))
        return 0;
    mac_d_ici.demande = false;
    *ip = 0x0101A8C0u;      // 192.168.1.1
    *port = PORT_COLIS;
    memset(b, 0, 28);
    memcpy(b, "TCD\1", 4);
    memcpy(b + 4, &mac_d_ici.numero, 4);
    if (mac_d_ici.fini)
    {
        b[2] = 'F';
        b[8] = mac_d_ici.comment == FAUX_ATELIER_REFUSE ? 2 : 1;
        return 9;
    }
    b[8] = (uint8_t)mac_d_ici.fichier;
    b[11] = COLIS_MORCEAU >> 8;
    memcpy(b + 12, &mac_d_ici.position, 4);
    memcpy(b + 16, &mac_d_ici.voulus, 4);
    memcpy(b + 20, &mac_d_ici.octets, 4);
    memcpy(b + 24, &mac_d_ici.total, 4);
    return 28;
}

const rtp_t *reseau_rtp(void) { return &rtp; }
uint32_t reseau_messages_recus(void) { return 0; }
uint32_t reseau_messages_envoyes(void) { return notes_envoyees; }

// L'ensemble simulé : le vrai protocole (coeur/ensemble.c) et le vrai
// séquenceur, une radio qui change de mode en trois images. Chef : de faux
// membres répondent à chacune de ses trames (faux_membres). Membre : un faux
// chef (« Laz », ses accords à lui, 124 BPM) envoie une trame par image,
// sans retard, et fait les demandes de départ et d'arrêt.
// L'envoi d'un projet (coeur/envoi.c) passe de même, sans perte : du chef
// aux faux membres (l'un peut être sourd : faux_membre_sourd), ou du faux
// chef à ce membre (faux_chef_envoie).

static ens_t ens, chef_v, membres_v[3];
static bool miroir_faux;            // le premier faux membre est un miroir (faux_miroir)
static projet_t *ens_p, projet_chef;
static envoi_t envoi_pj, envoi_chef, recus_v[3];
static int membre_sourd = -1;
static int ens_voulu, ens_attente, nb_faux_membres, membre_d_avant = -1;
static uint8_t chef_progression;
static bool ens_box;            // par la box : le Wi-Fi reste, pas de changement de mode
static uint64_t chef_t0;                // le départ du faux chef (0 : arrêté)
static uint8_t chef_departs, demande_vue;

static uint64_t chef_tops_de_trame(uint32_t trame) { return (uint64_t)trame * 1024u; }
static bool chef_trame_de_tops(uint64_t tops, uint32_t *trame)
{
    *trame = (uint32_t)(tops / 1024u);
    return true;
}

void ensemble_init(projet_t *p)
{
    static const ens_horloge_t h = { audio_tops_trame, audio_trame_tops };
    static const ens_horloge_t hc = { chef_tops_de_trame, chef_trame_de_tops };
    ens_p = p;
    ens_init(&ens, p, &h, "Tako", 0x1234);
    projet_vide(&projet_chef);
    projet_chef.tempo = 124;
    projet_chef.nb_accords = 4;
    static const accord_t ACC[4] = { { 2, 4, 0, 0, 3, 4 }, { 7, 2, 0, 0, 3, 4 }, { 0, 3, 0, 0, 3, 4 },
                                     { 9, 4, 0, 0, 3, 4 } };
    memcpy(projet_chef.accords, ACC, sizeof(ACC));
    strcpy(projet_chef.nom, "Boucle de Laz");
    projet_chef.pistes[PISTE_MELODIE].pas[5].on = 1;
    ens_init(&chef_v, &projet_chef, &hc, "Laz", 0x0101);
    envoi_init(&envoi_pj);
    envoi_init(&envoi_chef);
    for (int i = 0; i < 3; i++)
        envoi_init(&recus_v[i]);
    membre_sourd = -1;
    static const char *const NOMS[3] = { "Sam", "Alix", "Noé" };
    for (int i = 0; i < 3; i++)
    {
        ens_init(&membres_v[i], p, &h, NOMS[i], (uint16_t)(0x2000 + i));
        membres_v[i].cale = true;
    }
    ens_etat = ENS_E_AUCUN;
    ens_box = false;
    nb_faux_membres = 0;
    membre_d_avant = -1;
    chef_progression = 0;
    chef_t0 = 0;
    miroir_faux = false;
}

void faux_membres(int n)
{
    nb_faux_membres = n < 0 ? 0 : (n > 3 ? 3 : n);
}

// Le miroir. Chef : le premier faux membre est un miroir (le protocole seul,
// il ne joue rien), qui reçoit le flot et y répond. Membre en miroir : le
// faux chef lui envoie son flot, son projet (faux_projet_chef, que les
// essais peuvent remplacer) et la vue qu'on lui donne.
void faux_miroir(bool oui)
{
    miroir_faux = oui;
    ens_t *m = &membres_v[0];
    m->role = ENS_MEMBRE;
    m->par_box = true;
    m->mir.voulu = oui;
    m->mir.a_recaler = oui;
    m->mir.virtuel = true;
}

void faux_chef_miroir(const projet_t *p, const uint8_t vue[ENS_VUE])
{
    projet_chef = *p;
    memcpy(chef_v.vue, vue, ENS_VUE);
}

// Comme reseau.c : ce que le chef fait jouer et son état vont au flot, puis
// le paquet au miroir, qui y répond.
static void miroir_chef(ens_t *chef, ens_t *m, bool sequenceur, uint64_t t)
{
    uint8_t patchs[NB_PISTES * NB_PARAMS], sq[SEQ_MIROIR_ETAT];
    if (sequenceur)
    {
        seq_miroir_capter(ens_nb_miroirs(chef) > 0);
        seq_miroir_t d;
        while (seq_miroir_lire(&d))
            ens_miroir_decision(chef, &d);
        for (int i = 0; i < NB_PISTES; i++)
            memcpy(patchs + i * NB_PARAMS, synthe_lire_patch(i)->p, NB_PARAMS);
        seq_miroir_etat(sq);
    }
    else
    {
        // Le faux chef, à l'arrêt : les sons de son projet.
        for (int i = 0; i < NB_PISTES; i++)
            memcpy(patchs + i * NB_PARAMS, chef->p->pistes[i].patch.p, NB_PARAMS);
        memset(sq, 0, sizeof(sq));
        sq[1] = sq[2] = 0xFF;   // ni scène attendue, ni solo
        chef->vue_n++;          // sa vue peut avoir changé (faux_chef_miroir)
    }
    ens_miroir_etat(chef, t, patchs, sq);
    static uint8_t pq[MIR_PAQUET];
    for (int k = 0; k < 8; k++)
    {
        int n = ens_miroir_paquet(chef, 1, t, pq);
        if (!n)
            break;
        if (ens_miroir_recevoir(m, pq, n, t))
        {
            uint8_t r[ENS_TAILLE_MEMBRE];
            int nr = ens_trame_membre_a(m, r, 0);
            ens_recevoir_membre(chef, 1, r, nr, t);
        }
    }
}

void faux_chef_joue(bool joue)
{
    if (joue && !chef_t0)
    {
        chef_t0 = horloge_tops64() + 33513982u / 10;
        chef_departs++;
    }
    else if (!joue)
    {
        chef_t0 = 0;
    }
}

const projet_t *faux_projet_chef(void)
{
    return &projet_chef;
}

void faux_membre_d_avant(int i)
{
    membre_d_avant = i;
}

void faux_chef_progression(const projet_t *p, int g)
{
    projet_chef = *p;
    chef_progression = (uint8_t)g;
}

void faux_membre_sourd(int i)
{
    membre_sourd = i;
}

const envoi_t *faux_membre_envoi(int i)
{
    return &recus_v[i];
}

void faux_chef_envoie(void)
{
    envoi_projet(&envoi_chef, &projet_chef, 1 << 1, horloge_tops64());
}

// Ceux à qui envoyer le projet : pas les miroirs (comme reseau.c).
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
    envoi_projet(&envoi_pj, ens_p, m, horloge_tops64());
    return true;
}

envoi_t *ensemble_envoi(void)
{
    return &envoi_pj;
}

static bool vers_ensemble(int voulu)
{
    if (ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE && !(voulu == ENS_E_CHEF && ens_etat == ENS_E_RECHERCHE))
        return false;
    rtp.etat = RTP_ARRET;
    rtp.voulu = false;
    etat_wifi = WIFI_ENSEMBLE;
    ens_voulu = voulu;
    ens_attente = 3;
    ens_etat = ENS_E_PREPARATION;
    return true;
}

bool ensemble_mener(bool par_box)
{
    envoi_arreter(&envoi_pj);
    if (!par_box)
        return vers_ensemble(ENS_E_CHEF);
    if ((ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE) || etat_wifi != WIFI_CONNECTE)
        return false;
    ens_box = true;
    ens_mener(&ens, true);
    ens_etat = ENS_E_CHEF;
    return true;
}

bool ensemble_rejoindre_adresse(const uint8_t ip[4], bool miroir)
{
    if ((ens_etat != ENS_E_AUCUN && ens_etat != ENS_E_IMPOSSIBLE) || etat_wifi != WIFI_CONNECTE || !ip[0])
        return false;
    char nom[20];
    snprintf(nom, sizeof(nom), "%u.%u.%u.%u", ip[0], ip[1], ip[2], ip[3]);
    ens_box = true;
    if (miroir)
        ens_rejoindre_miroir(&ens, nom);
    else
        ens_rejoindre(&ens, nom, true);
    demande_vue = ens.demande;
    ens_attente = 3;
    ens_etat = ENS_E_CONNEXION;
    return true;
}

bool ensemble_par_box(void)
{
    return ens_box && ens_etat != ENS_E_AUCUN;
}

bool ensemble_chercher(void)
{
    return ens_etat == ENS_E_RECHERCHE || vers_ensemble(ENS_E_RECHERCHE);
}

int ensemble_liste(chef_trouve_t *l, int max)
{
    static const chef_trouve_t CHEFS[2] = {
        { "Laz", { 0, 9, 0xBF, 1, 2, 3 }, 2, 16, true, 80 },
        { "Camille", { 0, 9, 0xBF, 4, 5, 6 }, 16, 16, false, 30 },
    };
    if (ens_etat != ENS_E_RECHERCHE)
        return 0;
    int n = max < 2 ? max : 2;
    memcpy(l, CHEFS, sizeof(CHEFS[0]) * (size_t)n);
    return n;
}

bool ensemble_rejoindre(const chef_trouve_t *c)
{
    if (ens_etat != ENS_E_RECHERCHE || !c->ouvert)
        return false;
    snprintf(ens.chef, sizeof(ens.chef), "%s", c->nom);
    ens_attente = 3;
    ens_etat = ENS_E_CONNEXION;
    return true;
}

void ensemble_quitter(void)
{
    if (ens_etat == ENS_E_AUCUN)
        return;
    envoi_arreter(&envoi_pj);
    ens_quitter(&ens);
    if (ens_box)
    {
        ens_box = false;
        ens_etat = ENS_E_AUCUN;
        return;
    }
    ens_voulu = ENS_E_AUCUN;
    ens_attente = 3;
    ens_etat = ENS_E_PREPARATION;
}

int ensemble_etat(void) { return ens_etat; }
ens_t *ensemble(void) { return &ens; }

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
        case ENS_E_IMPOSSIBLE: return "Radio refusée";
        default: return "Seule";
    }
}

static void ensemble_tache(void)
{
    uint64_t t = horloge_tops64();
    if (ens_attente > 0 && --ens_attente == 0)
    {
        if (ens_etat == ENS_E_PREPARATION && ens_voulu == ENS_E_CHEF)
        {
            ens_mener(&ens, false);
            ens_etat = ENS_E_CHEF;
        }
        else if (ens_etat == ENS_E_PREPARATION && ens_voulu == ENS_E_RECHERCHE)
        {
            ens_etat = ENS_E_RECHERCHE;
        }
        else if (ens_etat == ENS_E_PREPARATION)
        {
            ens_etat = ENS_E_AUCUN;
            etat_wifi = WIFI_ETEINT;
        }
        else if (ens_etat == ENS_E_CONNEXION)
        {
            // Par la box, le membre a déjà rejoint ; sa première trame arrive.
            if (!ens_box)
                ens_rejoindre(&ens, "Laz", false);
            demande_vue = ens.demande;
            ens_etat = ENS_E_MEMBRE;
        }
    }
    if (ens_etat == ENS_E_CHEF)
    {
        ens_associes(&ens, (uint16_t)(((1u << nb_faux_membres) - 1) << 1));
        if (ens_a_envoyer(&ens, t))
        {
            uint8_t b[ENS_TAILLE_CHEF], r[ENS_TAILLE_MEMBRE];
            ens_trame_chef(&ens, t, b);
            for (int i = 0; i < nb_faux_membres; i++)
            {
                membres_v[i].numero_recu = b[3];    // la trame à laquelle il répond (par la box)
                int n = ens_trame_membre(&membres_v[i], r);
                ens_recevoir_membre(&ens, i + 1, r, i == membre_d_avant ? n - 1 : n, t + 40000u * (uint64_t)(i + 1));
            }
        }
        if (ens_box && miroir_faux && nb_faux_membres)
            miroir_chef(&ens, &membres_v[0], true, t + 50000u);
        // Les morceaux du projet : chaque faux membre les accuse aussitôt.
        uint8_t m[ENVOI_TAILLE_PAQUET], a[ENVOI_TAILLE_ACCUSE];
        int aid, n;
        for (int k = 0; k < ENVOI_RAFALE && (n = envoi_paquet(&envoi_pj, t, membres_la(), &aid, m)) > 0; k++)
        {
            if (aid > nb_faux_membres || aid - 1 == membre_sourd)
                continue;
            int na = envoi_recevoir(&recus_v[aid - 1], m, n, t, "Tako", a);
            if (na)
                envoi_accuse(&envoi_pj, aid, a, na, t);
        }
    }
    else if (ens_etat == ENS_E_MEMBRE)
    {
        // Les demandes du membre : le chef les fait.
        if (ens.demande != demande_vue)
        {
            demande_vue = ens.demande;
            faux_chef_joue(ens.voulu);
        }
        seq_repere_t rp = { .departs = chef_departs, .tempo = projet_chef.tempo, .progression = chef_progression };
        if (chef_t0 && t + 33513982u / 16 >= chef_t0)
        {
            uint64_t periode = 33513982ull * 60 / ((uint64_t)projet_chef.tempo * PPQN);
            uint64_t k = (t + 33513982u / 16 - chef_t0) / periode;
            rp.joue = true;
            rp.tick = (uint32_t)k;
            rp.trame = (uint32_t)((chef_t0 + k * periode) / 1024u);
        }
        uint8_t b[ENS_TAILLE_CHEF];
        ens_associes(&chef_v, 1 << 1);      // le chef compte ce membre
        int n = ens_trame_repere(&chef_v, t, &rp, b);
        ens_recevoir_chef(&ens, b, n, t);
        // Un miroir : le faux chef lui dit tout (il apprend qu'il en est un
        // par sa réponse).
        if (ens_est_miroir(&ens))
        {
            chef_v.role = ENS_CHEF;
            chef_v.par_box = true;
            uint8_t r[ENS_TAILLE_MEMBRE];
            int nr = ens_trame_membre_a(&ens, r, 0);
            ens_recevoir_membre(&chef_v, 1, r, nr, t);
            miroir_chef(&chef_v, &ens, false, t);
        }
        // Le projet du faux chef, s'il l'envoie : ce membre accuse chaque morceau.
        uint8_t m[ENVOI_TAILLE_PAQUET], a[ENVOI_TAILLE_ACCUSE];
        int aid;
        for (int k = 0; k < ENVOI_RAFALE && (n = envoi_paquet(&envoi_chef, t, 1 << 1, &aid, m)) > 0; k++)
        {
            int na = envoi_recevoir(&envoi_pj, m, n, t, ens.chef, a);
            if (na)
                envoi_accuse(&envoi_chef, aid, a, na, t);
        }
    }
}

#ifdef LABO
// Le Lab n'a pas de Wi-Fi : il n'envoie rien à l'Atelier, et ses essais n'ont pas vers_atelier.c.
void atelier_arreter(void) { }
void atelier_tache(void) { }
#endif

// Vide la file MIDI comme le ferait le réseau, en suivant les notes tenues.
void reseau_tache(void)
{
    if (ens_etat != ENS_E_AUCUN)
        ensemble_tache();
    if (ens_etat != ENS_E_AUCUN && !ens_box)
        atelier_arreter();      // comme reseau.c : la radio n'est plus au Wi-Fi
    atelier_tache();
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

// La mise à jour de l'app : absente comme sur la DS, sauf quand un essai
// fait l'iPhone (faux_maj). Chercher et installer comptent les demandes et
// passent à l'état qu'elles ouvrent ; la réponse, c'est l'essai qui la donne.
static maj_t maj_faux = { MAJ_ABSENTE, 0, 0 };
static int maj_recherches, maj_installations;

void faux_maj(int etat, uint32_t version, uint32_t nouvelle)
{
    maj_faux.etat = etat;
    maj_faux.version = version;
    maj_faux.nouvelle = nouvelle;
}

void faux_maj_demandes(int *chercher, int *installer)
{
    *chercher = maj_recherches;
    *installer = maj_installations;
}

void maj_lire(maj_t *m)
{
    *m = maj_faux;
}

void maj_chercher(void)
{
    maj_recherches++;
    if (maj_faux.etat != MAJ_ABSENTE && maj_faux.etat != MAJ_RECHERCHE && maj_faux.etat != MAJ_INSTALLATION)
        maj_faux.etat = MAJ_RECHERCHE;
}

void maj_installer(void)
{
    maj_installations++;
    if (maj_faux.etat == MAJ_NOUVELLE)
        maj_faux.etat = MAJ_INSTALLATION;
}

// L'autre jeu : une DS sait y passer, l'iPhone non (interface_32, liste_32). Partir se
// compte, et on en revient : l'essai regarde ce qui a été gardé.
#if defined(LABO) || !MACHINE_FORTE
static bool autre_ici = true;
#else
static bool autre_ici = false;
#endif
static bool autre_la = true, autre_lue;
static int autre_lu = AUTRE_PRET, autre_departs;
static projet_t reprise;
static bool reprise_la;

void faux_autre_jeu(bool ici, bool sur_la_carte, int lu)
{
    autre_ici = ici;
    autre_la = sur_la_carte;
    autre_lu = lu;
}

int faux_autre_jeu_departs(void)
{
    return autre_departs;
}

const projet_t *faux_reprise(void)
{
    return reprise_la ? &reprise : NULL;
}

bool stockage_reprise_garder(const projet_t *p)
{
    if (!carte_presente)
        return false;
    reprise = *p;
    reprise_la = true;
    return true;
}

bool stockage_reprise(projet_t *p)
{
    bool la = carte_presente && reprise_la && projet_relire(&reprise, sizeof(reprise), p);
    reprise_la = false;
    return la;
}

bool autre_jeu_ici(void)
{
    return autre_ici;
}

bool autre_jeu_trouver(const char *rom, char chemin[AUTRE_CHEMIN])
{
    snprintf(chemin, AUTRE_CHEMIN, "fat:/Games/%s", rom);
    return carte_presente && autre_la;
}

int autre_jeu_charger(const char *chemin)
{
    (void)chemin;
    autre_lue = autre_lu == AUTRE_PRET;
    return autre_lu;
}

void autre_jeu_oublier(void)
{
    autre_lue = false;
}

void autre_jeu_partir(void)
{
    autre_departs += autre_lue;
    autre_lue = false;
}
