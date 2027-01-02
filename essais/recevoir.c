// Essai d'un morceau que TakoTakt Atelier envoie à la DS (vers_atelier.c, stockage.c et coeur/colis.c, tels qu'ils tournent
// sur elle), sur un dossier du Mac à la place de la carte. En face, un Atelier écrit ici ; entre les deux, une radio qui perd,
// double et mélange. La carte se coupe, se remplit ou s'en va à chacun de ses accès, l'un après l'autre : elle est ensuite
// comme avant, ou porte le morceau entier.
//
//   ./recevoir                                            les essais
//   ./recevoir ds <port> <carte> [pertes] [arret] [nom]   une vraie DS qui attend un morceau : elle le dit à 127.0.0.1, en
//                                                         vrai UDP, en perdant tant de paquets sur cent, et le range dans
//                                                         <carte>/takotakt/. « arret » : à tant pour cent, elle l'arrête.
//                                                         Pour les essais de l'app Mac (mac/app/essais/).

#include <arpa/inet.h>
#include <netinet/in.h>
#include <stdbool.h>
#include <stdio.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <time.h>

// ---- La carte, dont chaque accès peut être le dernier.

#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

enum { CARTE_VA, CARTE_COUPEE, CARTE_PLEINE, CARTE_PARTIE };
static int panne_carte;         // CARTE_…
static int accident;            // à cet accès-là (et aux suivants)
static int acces;               // ceux qu'on a comptés

static bool accroc(void)
{
    return ++acces >= accident && panne_carte != CARTE_VA;
}
// Un accès qui change la carte : coupée là, le programme meurt ; partie, tout échoue.
static bool tombe(void)
{
    if (!accroc())
        return false;
    if (panne_carte == CARTE_COUPEE)
        _exit(9);
    errno = EIO;
    return panne_carte == CARTE_PARTIE;
}

static int e_rename(const char *a, const char *b) { return tombe() ? -1 : rename(a, b); }
static int e_remove(const char *a) { return tombe() ? -1 : remove(a); }
static int e_mkdir(const char *a, mode_t m) { return tombe() ? -1 : mkdir(a, m); }
static int e_rmdir(const char *a) { return tombe() ? -1 : rmdir(a); }
static int e_open(const char *a, int o, ...) { return o & O_CREAT && tombe() ? -1 : open(a, o, 0666); }
static ssize_t e_read(int f, void *o, size_t n)
{
    if (panne_carte == CARTE_PARTIE && acces >= accident)
    {
        errno = EIO;
        return -1;
    }
    return read(f, o, n);
}
static ssize_t e_write(int f, const void *o, size_t n)
{
    if (!accroc())
        return write(f, o, n);
    // Coupée ou pleine au milieu d'une écriture : la moitié y est.
    const ssize_t k = panne_carte == CARTE_PARTIE ? -1 : write(f, o, n / 2);
    if (panne_carte == CARTE_COUPEE)
        _exit(9);
    errno = panne_carte == CARTE_PLEINE ? 0 : EIO;
    return k;
}
static size_t e_fwrite(const void *o, size_t t, size_t n, FILE *f)
{
    if (!accroc())
        return fwrite(o, t, n, f);
    if (panne_carte == CARTE_PARTIE)
    {
        errno = EIO;
        return 0;
    }
    fwrite(o, t, n / 2, f);
    if (panne_carte == CARTE_COUPEE)
    {
        fflush(f);
        _exit(9);
    }
    errno = ENOSPC;
    return n / 2;
}

#define rename e_rename
#define remove e_remove
#define mkdir e_mkdir
#define rmdir e_rmdir
#define open e_open
#define read e_read
#define write e_write
#define fwrite e_fwrite
#include "../source/coeur/synthe.h"
#include "../source/ds/stockage.c"
#define ecrire ecrire_a_l_atelier         // stockage.c a le sien
#include "../source/ds/vers_atelier.c"
#undef ecrire
#undef rename
#undef remove
#undef mkdir
#undef rmdir
#undef open
#undef read
#undef write
#undef fwrite

static int essais, echecs;

#define VERIFIER(cond, ...)                          \
    do {                                             \
        essais++;                                    \
        if (!(cond))                                 \
        {                                            \
            echecs++;                                \
            printf("ÉCHEC (ligne %d) : ", __LINE__); \
            printf(__VA_ARGS__);                     \
            printf("\n");                            \
        }                                            \
    } while (0)

// ---- Ce que vers_atelier.c demande à la machine.

static const char *racine = "recevoir-essai";
static char lecteur_carte[256];
bool fatInitDefault(void) { return true; }
const char *fatGetDefaultDrive(void)
{
    snprintf(lecteur_carte, sizeof(lecteur_carte), "%s/", racine);
    return lecteur_carte;
}

#define MS (HORLOGE_BUS / 1000ULL)
static uint64_t heure = 5000 * MS;
static bool vraie_heure;
uint64_t horloge_tops64(void)
{
    if (!vraie_heure)
        return heure;
    struct timespec s;
    clock_gettime(CLOCK_MONOTONIC, &s);
    return ((uint64_t)s.tv_sec * 1000000000ULL + (uint64_t)s.tv_nsec) * (HORLOGE_BUS / 1000) / 1000000ULL;
}
uint32_t horloge_ms(void) { return (uint32_t)(horloge_tops64() / MS); }
static int wifi = WIFI_CONNECTE;
int reseau_etat(void) { return wifi; }
uint32_t reseau_ip(void) { return 0x0201A8C0u; }
bool reseau_demarrer(const config_t *c) { return c->wifi != 0; }
static const char *nom_console = "Laz";
void reseau_nom_console(char *nom, int n) { snprintf(nom, (size_t)n, "%s", nom_console); }

// ---- La radio.

static uint32_t graine = 1;
static uint32_t hasard(void)
{
    graine = graine * 1664525u + 1013904223u;
    return graine >> 8;
}
static bool sur_mille(int n) { return (int)(hasard() % 1000) < n; }
static int pertes;                      // sur mille

typedef struct { uint64_t t; int n; bool vers_mac; uint8_t o[COLIS_PAQUET]; } route_t;
#define EN_ROUTE 256
static route_t route[EN_ROUTE];
static int en_route, prise_udp = -1, port_udp;
static bool prise_ouverte;
static uint32_t dits;                   // les paquets partis de la DS

static void poster(bool vers_mac, const uint8_t *o, int n)
{
    const int fois = sur_mille(pertes) ? 0 : (sur_mille(pertes / 4) ? 2 : 1);
    for (int k = 0; k < fois && en_route < EN_ROUTE; k++)
    {
        route_t *r = &route[en_route++];
        r->t = heure + (2 + hasard() % (pertes ? 12 : 1)) * MS;
        r->vers_mac = vers_mac;
        r->n = n;
        memcpy(r->o, o, (size_t)n);
    }
}
static int relever_route(bool vers_mac, uint8_t *o)
{
    for (int i = 0; i < en_route; i++)
        if (route[i].vers_mac == vers_mac && route[i].t <= heure)
        {
            const route_t r = route[i];
            route[i] = route[--en_route];
            memcpy(o, r.o, (size_t)r.n);
            return r.n;
        }
    return 0;
}

#define IP_MAC 0x0A01A8C0u
bool reseau_colis_ouvrir(void) { return prise_ouverte = true; }
void reseau_colis_fermer(void) { prise_ouverte = false; }
void reseau_colis_ecrire(uint32_t ip, uint16_t port, const uint8_t *b, int n)
{
    if (!prise_ouverte)
        return;
    dits++;
    if (prise_udp < 0)
    {
        if (ip != ATELIER_A_TOUS && port == PORT_COLIS)
            poster(true, b, n);
        return;
    }
    // Le vrai UDP : l'Atelier d'un essai écoute à la boucle locale, à son port.
    if (ip == ATELIER_A_TOUS || sur_mille(pertes))
        return;
    struct sockaddr_in a = { .sin_family = AF_INET, .sin_port = htons((uint16_t)port_udp), .sin_addr.s_addr = htonl(INADDR_LOOPBACK) };
    sendto(prise_udp, b, (size_t)n, 0, (struct sockaddr *)&a, sizeof(a));
}
int reseau_colis_lire(uint32_t *ip, uint16_t *port, uint8_t *b, int n)
{
    *ip = IP_MAC;
    *port = PORT_COLIS;
    if (!prise_ouverte)
        return 0;
    if (prise_udp < 0)
        return relever_route(false, b);
    int lu;
    do
        lu = (int)recv(prise_udp, b, (size_t)n, 0);
    while (lu > 0 && sur_mille(pertes));
    return lu > 0 ? lu : 0;
}

// ---- L'Atelier d'ici.

typedef struct
{
    bool la, propose, entendu;
    uint32_t jeton;
    char nom[NOM_MAX];
    int nb;
    arrivee_fichier_t f[COLIS_FICHIERS_MAX];
    uint8_t *octets[COLIS_FICHIERS_MAX];
    uint64_t t_propose, t_morceau;
    uint8_t d[28];
    uint32_t reste;
    int fin;                            // ce que la DS en a dit ; −1 : arrêté
    char range[FICHIER_MAX];
    uint32_t morceaux;
    int se_tait_apres;                  // tant de morceaux ; 0 : jamais
} mac_t;
static mac_t mac_ici;

static uint32_t l32(const uint8_t *b) { return (uint32_t)b[0] | (uint32_t)b[1] << 8 | (uint32_t)b[2] << 16 | (uint32_t)b[3] << 24; }
static void m32(uint8_t *b, uint32_t v)
{
    for (int i = 0; i < 4; i++)
        b[i] = (uint8_t)(v >> (8 * i));
}
static int ecrire_proposition(const mac_t *m, uint8_t *b)
{
    memset(b, 0, COLIS_PAQUET);
    memcpy(b, "TCP\1", 4);
    m32(b + 4, m->jeton);
    b[8] = (uint8_t)m->nb;
    memcpy(b + 12, m->nom, NOM_MAX);
    for (int i = 0; i < m->nb; i++)
    {
        uint8_t *f = b + 36 + i * 44;
        m32(f, m->f[i].octets);
        m32(f + 4, m->f[i].crc);
        m32(f + 8, m->f[i].empreinte);
        memcpy(f + 12, m->f[i].nom, FICHIER_MAX);
    }
    return 36 + m->nb * 44;
}
static void mac_tache(void)
{
    static uint8_t b[COLIS_PAQUET];
    mac_t *m = &mac_ici;
    for (int n; (n = relever_route(true, b)) > 0;)
    {
        if (b[2] == 'R')
        {
            VERIFIER(n == 40 && b[8] == PROJET_VERSION && !strcmp((char *)b + 12, "Laz") && l32(b + 36) == SAMPLES_OCTETS_MAX, "« prête » : %d", n);
            m->propose = m->la;
            m->jeton = l32(b + 4);
        }
        else if (b[2] == 'W' && l32(b + 4) == m->jeton)
        {
            VERIFIER(n == 28, "une demande de %d octets", n);
            memcpy(m->d, b, 28);
            m->reste = l32(b + 16);
            m->entendu = true;
        }
        else if (b[2] == 'S')
        {
            VERIFIER(n == 44, "une fin de %d octets", n);
            m->fin = b[8];
            memcpy(m->range, b + 12, FICHIER_MAX);
        }
        else if (b[2] == 'A')
            m->fin = -1;
    }
    if (m->propose && !m->entendu && !m->fin && heure - m->t_propose > 300 * MS)
    {
        m->t_propose = heure;
        poster(false, b, ecrire_proposition(m, b));
    }
    while (m->reste && !m->fin && heure - m->t_morceau >= m->d[9] * MS && (!m->se_tait_apres || (int)m->morceaux < m->se_tait_apres))
    {
        const int k = __builtin_ctz(m->reste);
        m->reste &= m->reste - 1;
        const uint32_t ou = l32(m->d + 12) + (uint32_t)k * COLIS_MORCEAU, taille = m->f[m->d[8]].octets;
        VERIFIER(ou < taille, "elle demande au-delà de la fin");
        if (ou >= taille)
            continue;
        const uint32_t n = taille - ou < COLIS_MORCEAU ? taille - ou : COLIS_MORCEAU;
        memcpy(b, "TCM\1", 4);
        m32(b + 4, m->jeton);
        b[8] = m->d[8];
        b[9] = 0;
        b[10] = (uint8_t)n;
        b[11] = (uint8_t)(n >> 8);
        m32(b + 12, ou);
        memcpy(b + 16, m->octets[m->d[8]] + ou, n);
        poster(false, b, 16 + (int)n);
        m->t_morceau = heure;
        m->morceaux++;
    }
}

// ---- Ce qu'on envoie : un projet et deux sons du Lab.

typedef struct { uint8_t *o; uint32_t n; } octets_t;
static bool ajouter(void *ctx, const void *o, uint32_t n)
{
    octets_t *x = ctx;
    x->o = realloc(x->o, x->n + n);
    memcpy(x->o + x->n, o, n);
    x->n += n;
    return true;
}
static octets_t un_son(int trames, int racine_, bool etiquette)
{
    static int16_t ech[70000];
    for (int i = 0; i < trames; i++)
        ech[i] = (int16_t)((uint32_t)i * 977u * (uint32_t)racine_);
    fson_sample_t s = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1,
                        .zones = { { .racine = (uint8_t)racine_, .derniere = 127, .tete = (uint32_t)trames - 1000, .boucle = 1000 } } };
    fson_etiquette_t e;
    fson_etiquette_regler(&e, 1, "nuit");
    fson_son_t x = { .nom = "Essai", .patch = &PREREGLAGES[2].patch, .sample = &s, .zones = { ech }, .etiquette = etiquette ? &e : NULL };
    octets_t o = { 0 };
    VERIFIER(fson_ecrire(&x, ajouter, &o) == FSON_OK, "le son ne s'écrit pas");
    return o;
}
static bool lire_octets(void *ctx, uint32_t ou, void *vers, uint32_t n)
{
    const octets_t *o = ctx;
    if (ou > o->n || n > o->n - ou)
        return false;
    memcpy(vers, o->o + ou, n);
    return true;
}
static uint32_t empreinte(octets_t *o)
{
    static fson_lecteur_t l;
    return fson_ouvrir(&l, lire_octets, o, o->n) == FSON_OK ? fson_empreinte(&l) : 0;
}

static projet_t morceau_ici;
static bool par_scene;          // le refrain de ce morceau a ses accords : il part en version 11, sinon en version 10
static octets_t aurora, nuit;
static void preparer(void)
{
    mac_t *m = &mac_ici;
    memset(m, 0, sizeof(*m));
    projet_defaut(&morceau_ici);
    memset(morceau_ici.nom, 0, sizeof(morceau_ici.nom));
    strcpy(morceau_ici.nom, "Moon");
    strcpy(morceau_ici.samples[0], "aurora");
    strcpy(morceau_ici.samples_futs[1], "aurora");
    strcpy(morceau_ici.samples2[2], "nuit");
    if (par_scene)
        projet_detacher(&morceau_ici, 2);
    const uint32_t octets = (uint32_t)projet_a_ecrire(&morceau_ici);
    if (!aurora.o)
    {
        aurora = un_son(60000, 60, false);
        nuit = un_son(9000, 48, false);
    }
    m->la = true;
    strcpy(m->nom, "Moon");
    m->nb = 3;
    const struct { const char *nom; uint8_t *o; uint32_t n, e; } F[3] = {
        { "moon", (uint8_t *)&morceau_ici, octets, 0 },
        { "aurora", aurora.o, aurora.n, empreinte(&aurora) },
        { "nuit", nuit.o, nuit.n, empreinte(&nuit) },
    };
    for (int i = 0; i < 3; i++)
    {
        strcpy(m->f[i].nom, F[i].nom);
        m->f[i].octets = F[i].n;
        m->f[i].crc = fson_crc(0, F[i].o, F[i].n);
        m->f[i].empreinte = F[i].e;
        m->octets[i] = F[i].o;
    }
}

// ---- La carte d'un essai.

static void vider(const char *d)
{
    char c[600];
    snprintf(c, sizeof(c), "rm -rf '%s'", d);
    system(c);
}
static void deposer(const char *nom, const void *o, size_t n)
{
    char c[400];
    snprintf(c, sizeof(c), "%s/takotakt/%s", racine, nom);
    FILE *f = fopen(c, "wb");
    VERIFIER(f && fwrite(o, 1, n, f) == n, "%s", c);
    if (f)
        fclose(f);
}
static uint32_t fichier_vaut(const char *nom)
{
    char c[400];
    snprintf(c, sizeof(c), "%s/takotakt/%s", racine, nom);
    FILE *f = fopen(c, "rb");
    if (!f)
        return 0;
    static uint8_t o[300000];
    const size_t n = fread(o, 1, sizeof(o), f);
    fclose(f);
    return fson_crc(0, o, (uint32_t)n);
}
// Tout ce que porte la carte : ses dossiers, ses fichiers, leurs octets.
static uint32_t photo_de(const char *d, int *combien)
{
    uint32_t s = 0;
    DIR *x = opendir(d);
    for (struct dirent *e; x && (e = readdir(x));)
    {
        if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, ".."))
            continue;
        char c[600];
        snprintf(c, sizeof(c), "%s/%s", d, e->d_name);
        struct stat st;
        stat(c, &st);
        uint32_t crc = fson_crc(0, c, (uint32_t)strlen(c));
        if (S_ISDIR(st.st_mode))
            crc += photo_de(c, combien);
        else
        {
            static uint8_t o[300000];
            FILE *f = fopen(c, "rb");
            crc = fson_crc(crc, o, (uint32_t)fread(o, 1, sizeof(o), f));
            fclose(f);
        }
        s += crc * 2654435761u;
        ++*combien;
    }
    if (x)
        closedir(x);
    return s;
}
static uint32_t photo(int *combien)
{
    int n = 0;
    const uint32_t s = photo_de(racine, &n);
    if (combien)
        *combien = n;
    return s;
}

static config_t config;
static void allumer_ds(void)
{
    panne_carte = CARTE_VA;
    accident = acces = 0;
    config_defaut(&config);
    config.wifi = 2;
    wifi = WIFI_CONNECTE;
    en_route = 0;
    memset(&arrivee, 0, sizeof(arrivee));
    memset(&colis, 0, sizeof(colis));
    memset(ouvert, 0, sizeof(ouvert));
    free(fenetre);
    fenetre = NULL;
    etat = ATELIER_RIEN;
    stockage_init();
    static projet_t p;
    projet_defaut(&p);
    synthe_init();
    seq_init(&p);
}
static void carte_neuve(void)
{
    vider(racine);
    mkdir(racine, 0777);
    allumer_ds();
    projet_t p;
    projet_defaut(&p);
    char f[FICHIER_MAX];
    VERIFIER(stockage_enregistrer("", &p, f) && !strcmp(f, "demo"), "la démo sur la carte");
}

// Une milliseconde de tout le monde, jusqu'à ce qu'il n'y ait plus rien à dire ; rend les millisecondes.
static int vivre(int au_plus)
{
    int ms = 0;
    for (; ms < au_plus && (atelier_occupe() || arrivee.adieux || en_route); ms++)
    {
        atelier_tache();
        mac_tache();
        heure += MS;
    }
    return ms;
}

static void essai_entier(void)
{
    printf("[essai] un morceau et ses deux sons, de l'Atelier à la carte\n");
    static const int PERTES[] = { 0, 50, 200, 300 };
    for (int i = 0; i < 4; i++)
    {
        carte_neuve();
        par_scene = i & 1;
        preparer();
        pertes = PERTES[i];
        int avant, apres, pire = 0, moins = 0;
        photo(&avant);
        seq_lecture();
        atelier_recevoir(&config);
        VERIFIER(atelier_occupe() && atelier_recoit() && atelier_etat(NULL) == ATELIER_WIFI && seq_joue(), "elle attend");
        int ms = 0;
        for (int pc = 0; ms < 60000 && atelier_occupe(); ms++)
        {
            int p;
            atelier_tache();
            mac_tache();
            heure += MS;
            if (atelier_etat(&p) == ATELIER_ARRIVE)
            {
                VERIFIER(!seq_joue(), "elle joue encore");
                moins += p < pc;
                pc = p;
                pire = p > pire ? p : pire;
            }
        }
        vivre(2000);
        char f[FICHIER_MAX];
        VERIFIER(atelier_etat(NULL) == ATELIER_RANGE && !strcmp(atelier_range(f), "Moon") && !strcmp(f, "moon"), "état %d", atelier_etat(NULL));
        VERIFIER(mac_ici.fin == ARRIVEE_RANGEE && !strcmp(mac_ici.range, "moon"), "l'Atelier : %d « %s »", mac_ici.fin, mac_ici.range);
        VERIFIER(fichier_vaut("projets/moon.sds") == mac_ici.f[0].crc && fichier_vaut("sons/aurora.son") == mac_ici.f[1].crc
                 && fichier_vaut("sons/nuit.son") == mac_ici.f[2].crc, "ce qui est sur la carte");
        photo(&apres);
        VERIFIER(apres == avant + 3, "%d fichiers, puis %d", avant, apres);
        VERIFIER(!moins && pire > 90 && !fenetre && !prise_ouverte, "%d reculs, %d %%", moins, pire);
        const uint32_t total = mac_ici.f[0].octets + mac_ici.f[1].octets + mac_ici.f[2].octets;
        printf("  %d ‰ de pertes : %u octets en %d ms (%.0f Ko/s), %u morceaux pour %u\n", pertes, total, ms, total / (double)ms,
               mac_ici.morceaux, (mac_ici.f[1].octets + 1023) / 1024 + (mac_ici.f[2].octets + 1023) / 1024 + 4);
        atelier_arreter();
        VERIFIER(atelier_etat(NULL) == ATELIER_RIEN, "oublié");
        static projet_t p;
        VERIFIER(stockage_charger("moon", &p) && projet_progression(&p, 2) == (par_scene ? 1 : 0)
                 && mac_ici.f[0].octets == (par_scene ? sizeof(projet_t) : TAILLE_V10), "rouvert : le refrain joue la progression %d, %u octets",
                 projet_progression(&p, 2), mac_ici.f[0].octets);
    }
    pertes = 0;
    par_scene = false;
}

static void essai_noms(void)
{
    printf("[essai] rien n'est remplacé : un autre nom, le même son, un autre son\n");
    carte_neuve();
    preparer();
    atelier_recevoir(&config);
    vivre(20000);
    const uint32_t un = photo(NULL);
    int n1, n2;
    photo(&n1);
    // Encore : un nom de plus pour le morceau, rien pour ses sons, qui ne reviennent même pas.
    preparer();
    atelier_recevoir(&config);
    vivre(20000);
    char f[FICHIER_MAX];
    atelier_range(f);
    photo(&n2);
    VERIFIER(!strcmp(f, "moon_2") && n2 == n1 + 1 && !strcmp(mac_ici.range, "moon_2") && mac_ici.morceaux == 4, "« %s », %d, %u", f, n2, mac_ici.morceaux);
    remove("recevoir-essai/takotakt/projets/moon_2.sds");
    VERIFIER(photo(NULL) == un, "ce qui y était a changé");

    // « Aurora » y est, et joue autre chose ; « nuit » y est, avec une étiquette posée sur la DS.
    carte_neuve();
    octets_t autre = un_son(5000, 72, false), marque = un_son(9000, 48, true);
    deposer("sons/Aurora.son", autre.o, autre.n);
    deposer("sons/nuit.son", marque.o, marque.n);
    preparer();
    atelier_recevoir(&config);
    vivre(20000);
    VERIFIER(atelier_etat(NULL) == ATELIER_RANGE && fichier_vaut("sons/aurora_2.son") == mac_ici.f[1].crc, "état %d", atelier_etat(NULL));
    VERIFIER(fichier_vaut("sons/Aurora.son") == fson_crc(0, autre.o, autre.n) && fichier_vaut("sons/nuit.son") == fson_crc(0, marque.o, marque.n),
             "un son de la carte a changé");
    static projet_t p;
    VERIFIER(stockage_charger("moon", &p) && !strcmp(p.samples[0], "aurora_2") && !strcmp(p.samples_futs[1], "aurora_2")
             && !strcmp(p.samples2[2], "nuit"), "« %s », « %s », « %s »", p.samples[0], p.samples_futs[1], p.samples2[2]);
    free(autre.o);
    free(marque.o);
}

// Deux sons du même envoi, dont l'un prendrait le nom de l'autre en se faisant de la place : chaque piste, chaque fût joue le sien.
static void essai_noms_en_chaine(void)
{
    printf("[essai] deux sons qui voudraient le même nom : chaque piste garde le sien\n");
    static const struct { const char *dit, *un, *autre_un, *deux; bool porte, deja, inverse; } CAS[] = {
        { "aurora puis aurora_2", "aurora", "aurora", "aurora_2", true, false, false },
        { "aurora_2 d'abord", "aurora", "aurora", "aurora_2", true, false, true },
        { "Aurora_2, une majuscule", "aurora", "aurora", "Aurora_2", true, false, false },
        { "aurora_2 est pris aussi", "aurora", "aurora", "aurora_2", true, true, false },
        { "aurora_2 manque à l'envoi", "aurora", "aurora", "aurora_2", false, false, false },
        { "un même son, écrit Aurora et aurora", "Aurora", "aurora", "aurora_2", true, false, false },
    };
    octets_t autre = un_son(5000, 72, false), autre2 = un_son(6000, 74, false);
    for (size_t i = 0; i < sizeof(CAS) / sizeof(CAS[0]); i++)
    {
        carte_neuve();
        deposer("sons/aurora.son", autre.o, autre.n);
        if (CAS[i].deja)
            deposer("sons/aurora_2.son", autre2.o, autre2.n);
        preparer();
        projet_t *p = &morceau_ici;
        memset(p->samples, 0, sizeof(p->samples));
        memset(p->samples2, 0, sizeof(p->samples2));
        memset(p->samples_futs, 0, sizeof(p->samples_futs));
        // « un » : une piste, un second sample, un fût ; « deux » : de même.
        strcpy(p->samples[CAS[i].inverse ? 3 : 0], CAS[i].un);
        strcpy(p->samples2[2], CAS[i].autre_un);
        strcpy(p->samples_futs[1], CAS[i].un);
        strcpy(p->samples[CAS[i].inverse ? 0 : 3], CAS[i].deux);
        strcpy(p->samples2[0], CAS[i].deux);
        strcpy(p->samples_futs[2], CAS[i].deux);
        mac_ici.f[0].crc = fson_crc(0, p, mac_ici.f[0].octets);
        // L'Atelier les propose dans l'ordre où le projet les nomme.
        const int k1 = CAS[i].inverse ? 2 : 1, k2 = 3 - k1;
        const arrivee_fichier_t f1 = mac_ici.f[1], f2 = mac_ici.f[2];
        mac_ici.f[k1] = f1;
        mac_ici.f[k2] = f2;
        mac_ici.octets[k1] = aurora.o;
        mac_ici.octets[k2] = nuit.o;
        strcpy(mac_ici.f[k1].nom, CAS[i].un);
        strcpy(mac_ici.f[k2].nom, CAS[i].deux);
        mac_ici.nb = CAS[i].porte ? 3 : 2;
        atelier_recevoir(&config);
        vivre(20000);
        static projet_t q;
        memset(&q, 0, sizeof(q));
        VERIFIER(atelier_etat(NULL) == ATELIER_RANGE && stockage_charger("moon", &q), "%s : état %d", CAS[i].dit, atelier_etat(NULL));
        const char *uns[3] = { q.samples[CAS[i].inverse ? 3 : 0], q.samples2[2], q.samples_futs[1] };
        const char *deux[3] = { q.samples[CAS[i].inverse ? 0 : 3], q.samples2[0], q.samples_futs[2] };
        const uint32_t crc1 = fson_crc(0, aurora.o, aurora.n), crc2 = fson_crc(0, nuit.o, nuit.n);
        for (int k = 0; k < 3; k++)
        {
            char c[64];
            snprintf(c, sizeof(c), "sons/%s.son", uns[k]);
            VERIFIER(fichier_vaut(c) == crc1, "%s : « %s » ne joue pas le premier", CAS[i].dit, uns[k]);
            snprintf(c, sizeof(c), "sons/%s.son", deux[k]);
            // Celui que l'Atelier n'a pas garde son nom, et rien ne s'y est mis.
            VERIFIER(CAS[i].porte ? fichier_vaut(c) == crc2 : !fichier_vaut(c) && !strcmp(deux[k], CAS[i].deux), "%s : « %s » ne joue pas le second",
                     CAS[i].dit, deux[k]);
        }
        VERIFIER(fichier_vaut("sons/aurora.son") == fson_crc(0, autre.o, autre.n)
                 && (!CAS[i].deja || fichier_vaut("sons/aurora_2.son") == fson_crc(0, autre2.o, autre2.n)), "%s : un son de la carte a changé", CAS[i].dit);
        fiche_lab_t liste[8];
        VERIFIER(stockage_lister_sons(liste, 8, NULL) == 1 + CAS[i].deja + 1 + CAS[i].porte, "%s : %d sons sur la carte", CAS[i].dit,
                 stockage_lister_sons(liste, 8, NULL));
    }
    free(autre.o);
    free(autre2.o);
}

// L'envoi, la carte qui tombe à cet accès ; rend ce que le programme en dit : 0 rangé, 1 pas rangé, 9 coupé.
static int dans_un_autre(int panne_, int a)
{
    fflush(stdout);
    const pid_t p = fork();
    if (!p)
    {
        panne_carte = panne_;
        accident = a;
        acces = 0;
        atelier_recevoir(&config);
        vivre(30000);
        _exit(atelier_etat(NULL) == ATELIER_RANGE ? 0 : atelier_etat(NULL) == ATELIER_PLEINE ? 2 : 1);
    }
    int s = 0;
    waitpid(p, &s, 0);
    return WIFEXITED(s) ? WEXITSTATUS(s) : -1;
}

static void essai_coupures(void)
{
    printf("[essai] la carte coupée, pleine ou retirée à chacun de ses accès\n");
    static const char *const NOMS[] = { "", "coupée", "pleine", "retirée" };
    for (int quoi = CARTE_COUPEE; quoi <= CARTE_PARTIE; quoi++)
    {
        int a = 1, avant_n, comme_avant = 0, entiers = 0, tours = 0;
        for (bool fini_ = false; !fini_ && a < 400; a++, tours++)
        {
            carte_neuve();
            preparer();
            const uint32_t avant = photo(&avant_n);
            const int r = dans_un_autre(quoi, a);
            VERIFIER(r >= 0, "%s à l'accès %d : le programme est tombé", NOMS[quoi], a);
            fini_ = r == 0 && quoi == CARTE_COUPEE;
            // Pleine : la DS défait elle-même. Coupée ou retirée : au démarrage suivant, la carte remise.
            if (quoi == CARTE_PLEINE && r == 2)
                VERIFIER(photo(NULL) == avant, "pleine à l'accès %d : la carte a changé", a);
            allumer_ds();
            int n;
            const uint32_t apres = photo(&n);
            const bool entier = n == avant_n + 3 && fichier_vaut("projets/moon.sds") == mac_ici.f[0].crc
                                && fichier_vaut("sons/aurora.son") == mac_ici.f[1].crc && fichier_vaut("sons/nuit.son") == mac_ici.f[2].crc;
            comme_avant += apres == avant;
            entiers += entier;
            VERIFIER(apres == avant || entier, "%s à l'accès %d : %d fichiers, il y en avait %d", NOMS[quoi], a, n, avant_n);
            if (r == 0)
                VERIFIER(entier, "%s à l'accès %d : elle le dit rangé, il ne l'est pas", NOMS[quoi], a);
            if (quoi != CARTE_COUPEE && a > 80)
                fini_ = true;
        }
        printf("  %s : %d accès, comme avant %d fois, entier %d fois\n", NOMS[quoi], tours, comme_avant, entiers);
        VERIFIER(comme_avant > 20, "%d fois", comme_avant);
    }
    allumer_ds();
}

static void essai_arrets(void)
{
    printf("[essai] l'arrêt, l'Atelier qui se tait ou s'en va, personne\n");
    for (int a = 0; a < 100; a += 9)
    {
        carte_neuve();
        preparer();
        const uint32_t avant = photo(NULL);
        atelier_recevoir(&config);
        int p = 0;
        for (int ms = 0; ms < 20000 && !(atelier_etat(&p) == ATELIER_ARRIVE && p >= a); ms++)
        {
            atelier_tache();
            mac_tache();
            heure += MS;
        }
        VERIFIER(atelier_occupe(), "fini avant %d %%", a);
        atelier_arreter();
        VERIFIER(!atelier_occupe() && photo(NULL) == avant, "arrêté à %d %% : la carte a changé", p);
        vivre(2000);
        VERIFIER(mac_ici.fin == -1 && !fenetre && !prise_ouverte, "l'Atelier ne l'apprend pas (%d)", mac_ici.fin);
        // Et recommencer, tout de suite.
        preparer();
        atelier_recevoir(&config);
        vivre(20000);
        VERIFIER(atelier_etat(NULL) == ATELIER_RANGE, "la suivante : %d", atelier_etat(NULL));
    }
    carte_neuve();
    preparer();
    mac_ici.se_tait_apres = 40;
    const uint32_t avant = photo(NULL);
    atelier_recevoir(&config);
    int ms = vivre(60000);
    VERIFIER(atelier_etat(NULL) == ATELIER_PERDU && ms > COLIS_PERDU_MS && ms < COLIS_PERDU_MS + 2000 && photo(NULL) == avant, "muet : %d, %d ms", atelier_etat(NULL), ms);

    preparer();
    mac_ici.se_tait_apres = 40;
    atelier_recevoir(&config);
    for (int i = 0; i < 1500; i++, heure += MS)
        atelier_tache(), mac_tache();
    uint8_t adieu[8] = "TCA\1";
    m32(adieu + 4, mac_ici.jeton);
    poster(false, adieu, 8);
    ms = vivre(60000);
    VERIFIER(atelier_etat(NULL) == ATELIER_PERDU && ms < 100 && photo(NULL) == avant, "arrêté là-bas : %d, %d ms", atelier_etat(NULL), ms);

    memset(&mac_ici, 0, sizeof(mac_ici));
    dits = 0;
    atelier_recevoir(&config);
    ms = vivre(400000);
    VERIFIER(atelier_etat(NULL) == ATELIER_ABSENT && ms >= ARRIVEE_PATIENCE_MS && ms < ARRIVEE_PATIENCE_MS + 100 && dits > 2 * ARRIVEE_PATIENCE_MS / COLIS_OFFRE_MS - 10
                 && dits <= 2 * ARRIVEE_PATIENCE_MS / COLIS_OFFRE_MS,
             "personne : %d, %d ms, %u paquets", atelier_etat(NULL), ms, dits);
    wifi = WIFI_ECHEC;
    config.wifi = 0;
    atelier_recevoir(&config);
    VERIFIER(atelier_etat(NULL) == ATELIER_SANS_WIFI, "sans Wi-Fi : %d", atelier_etat(NULL));
    config.wifi = 2;
    wifi = WIFI_CONNECTE;
    atelier_recevoir(&config);
    vivre(500);
    wifi = WIFI_ECHEC;
    atelier_tache();
    VERIFIER(atelier_etat(NULL) == ATELIER_SANS_WIFI, "le Wi-Fi s'en va : %d", atelier_etat(NULL));
    wifi = WIFI_CONNECTE;
}

// Un projet qu'elle ne sait pas lire, des octets changés en route, un son qui n'en est pas un.
static void essai_refus(void)
{
    printf("[essai] ce qui ne se lit pas ne se range pas\n");
    carte_neuve();
    const uint32_t avant = photo(NULL);
    for (int cas = 0; cas < 6; cas++)
    {
        preparer();
        static projet_t p;
        p = morceau_ici;
        static uint8_t s[200000];
        memcpy(s, aurora.o, aurora.n);
        mac_ici.octets[0] = (uint8_t *)&p;
        mac_ici.octets[1] = s;
        switch (cas)
        {
            case 0: p.version = PROJET_VERSION + 1; mac_ici.f[0].crc = fson_crc(0, &p, mac_ici.f[0].octets); break;       // une app plus récente
            case 1: p.tempo ^= 1; break;                                                                        // sa somme n'y est pas
            case 2: s[aurora.n / 2] ^= 1; break;
            case 3: s[0] = 'X'; mac_ici.f[1].crc = fson_crc(0, s, aurora.n); break;                             // pas un son
            case 4: mac_ici.f[0].octets = 100; mac_ici.f[0].crc = fson_crc(0, &p, 100); break;                  // un projet coupé
            case 5: mac_ici.f[1].octets = SAMPLES_OCTETS_MAX + SAMPLES_OCTETS_MAX / 8; break;                   // plus qu'elle n'en tient
        }
        atelier_recevoir(&config);
        vivre(30000);
        VERIFIER(atelier_etat(NULL) == ATELIER_ILLISIBLE && mac_ici.fin == ARRIVEE_REFUSEE && photo(NULL) == avant, "cas %d : %d, %d", cas,
                 atelier_etat(NULL), mac_ici.fin);
    }
    // Un son que le projet ne nomme pas ne se prend pas ; un que l'Atelier n'a pas manque, sans empêcher rien.
    preparer();
    strcpy(mac_ici.f[2].nom, "autre");
    atelier_recevoir(&config);
    vivre(30000);
    VERIFIER(atelier_etat(NULL) == ATELIER_RANGE && fichier_vaut("sons/aurora.son") && !fichier_vaut("sons/autre.son") && !fichier_vaut("sons/nuit.son"),
             "état %d", atelier_etat(NULL));
}

static void essai_hostile(void)
{
    printf("[essai] des paquets qui n'en sont pas\n");
    carte_neuve();
    preparer();
    const uint32_t avant = photo(NULL);
    mac_ici.la = false;
    atelier_recevoir(&config);
    vivre(1000);
    uint8_t b[COLIS_PAQUET + 1];
    mac_ici.jeton = arrivee.jeton;
    const int n = ecrire_proposition(&mac_ici, b);
    static const char *const NOMS[] = { "../x", "a/b", "a\\b", ".x", "", "a:b", "c\nd", "NUIT" };
    for (size_t i = 0; i < sizeof(NOMS) / sizeof(NOMS[0]); i++)
    {
        uint8_t x[COLIS_PAQUET];
        memcpy(x, b, sizeof(x));
        memset(x + 36 + 44 + 12, 0, FICHIER_MAX);
        strcpy((char *)x + 36 + 44 + 12, NOMS[i]);
        VERIFIER(!arrivee_recevoir(&arrivee, x, n, heure) && arrivee.etat == ARRIVEE_PRETE, "« %s » pris", NOMS[i]);
    }
    for (int l = 0; l < n; l++)
        VERIFIER(!arrivee_recevoir(&arrivee, b, l, heure), "coupée à %d", l);
    static const struct { int ou, v; } FAUX[] = { { 0, 'X' }, { 2, 'M' }, { 2, 'A' }, { 3, 2 }, { 4, -1 }, { 8, 0 }, { 8, 2 }, { 8, 13 }, { 36 + 1, 0xFF }, { 36 + 44 + 3, 0xFF } };
    for (size_t i = 0; i < sizeof(FAUX) / sizeof(FAUX[0]); i++)
    {
        uint8_t x[COLIS_PAQUET];
        memcpy(x, b, sizeof(x));
        x[FAUX[i].ou] = FAUX[i].v < 0 ? (uint8_t)~x[FAUX[i].ou] : (uint8_t)FAUX[i].v;
        VERIFIER(!arrivee_recevoir(&arrivee, x, n, heure) && arrivee.etat == ARRIVEE_PRETE, "prise : %d à %d", FAUX[i].v, FAUX[i].ou);
    }
    uint8_t vide[COLIS_PAQUET];
    memcpy(vide, b, sizeof(vide));
    memset(vide + 36 + 44, 0, 4);
    VERIFIER(!arrivee_recevoir(&arrivee, vide, n, heure), "un son de zéro octet");

    // N'importe quoi, longtemps, pendant qu'un morceau arrive : l'assainisseur veille sur la fenêtre, et rien d'autre que ce qu'on
    // a demandé n'y entre. À la fin, le morceau est entier.
    mac_ici.la = true;
    pertes = 100;
    for (int i = 0; i < 40000 && atelier_occupe(); i++)
    {
        atelier_tache();
        mac_tache();
        heure += MS;
        uint8_t x[COLIS_PAQUET];
        for (int k = 0; k < 64; k++)
            x[k] = (uint8_t)hasard();
        memcpy(x, "TCM\1", 4);
        m32(x + 4, arrivee.jeton);
        x[8] &= 3;
        const int l = (int)(hasard() % (COLIS_MORCEAU + 1));
        if (i % 2)
        {
            // Une longueur qui se tient, une place qui ne se tient pas.
            x[10] = (uint8_t)l;
            x[11] = (uint8_t)(l >> 8);
            m32(x + 12, hasard() % 3 ? hasard() % 200000 | 1 : 0xFFFFFC00u);
        }
        arrivee_recevoir(&arrivee, x, 16 + l, heure);
        if (arrivee.etat == ARRIVEE_PERDUE)
            break;
    }
    vivre(3000);
    pertes = 0;
    VERIFIER(atelier_etat(NULL) == ATELIER_RANGE && photo(NULL) != avant && fichier_vaut("sons/aurora.son") == mac_ici.f[1].crc, "état %d", atelier_etat(NULL));
}

// ---- Une vraie DS, en vrai UDP.

static int fausse_ds(int argc, char **argv)
{
    vraie_heure = true;
    port_udp = atoi(argv[2]);
    // Depuis la carte : la DS n'a que 96 caractères pour le chemin de son dossier (stockage.c).
    if (chdir(argv[3]) != 0)
        return 2;
    racine = ".";
    pertes = argc > 4 ? atoi(argv[4]) * 10 : 0;
    const int arret = argc > 5 ? atoi(argv[5]) : 0;
    nom_console = argc > 6 ? argv[6] : "Laz";
    graine = arc4random();
    prise_udp = socket(AF_INET, SOCK_DGRAM, 0);
    fcntl(prise_udp, F_SETFL, O_NONBLOCK);
    allumer_ds();
    atelier_recevoir(&config);
    int dit = -1;
    while (atelier_occupe() || arrivee.adieux)
    {
        int p;
        atelier_tache();
        const int e = atelier_etat(&p), ici = e == ATELIER_ATTEND ? -2 : e == ATELIER_ARRIVE ? p / 10 * 10 : dit;
        if (ici != dit)
        {
            dit = ici;
            printf(ici == -2 ? "attend\n" : "%d %%\n", ici);
            fflush(stdout);
        }
        if (arret && e == ATELIER_ARRIVE && p >= arret)
            atelier_arreter();
        usleep(500);
    }
    static const char *const FINS[] = { [ATELIER_RIEN] = "arrêté", [ATELIER_SANS_WIFI] = "sans Wi-Fi", [ATELIER_ABSENT] = "personne", [ATELIER_PERDU] = "perdu",
                                        [ATELIER_RANGE] = "rangé", [ATELIER_ILLISIBLE] = "illisible", [ATELIER_PLEINE] = "pleine", [ATELIER_CARTE] = "carte" };
    char f[FICHIER_MAX];
    const int e = atelier_etat(NULL);
    printf("%s %s\n", FINS[e], e == ATELIER_RANGE ? (atelier_range(f), f) : "");
    return e == ATELIER_RANGE ? 0 : 1;
}

int main(int argc, char **argv)
{
    if (argc >= 4 && !strcmp(argv[1], "ds"))
        return fausse_ds(argc, argv);
    essai_entier();
    essai_noms();
    essai_noms_en_chaine();
    essai_arrets();
    essai_refus();
    essai_hostile();
    essai_coupures();
    vider(racine);
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
