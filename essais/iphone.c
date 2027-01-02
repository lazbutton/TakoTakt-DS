// TakoTakt DS : essais de l'app de l'iPhone sur le Mac (make -C essais).
//
// ios/TakoTaktDS/ sans la coque Swift : console.c, son.c, reseau_iphone.c,
// maj.c et le code de la DS. D'abord les touches et le stylet tels que la coque les
// donne (un appui plus court qu'une image compte pour une image, le stylet
// borné à l'écran, la répétition des touches tenues). Puis l'ensemble par la
// box, en vrai UDP sur le Mac : trois consoles dans trois processus, un chef,
// un miroir et un membre ; le chef lance, les deux autres jouent avec lui, le
// miroir montre son écran. Puis la mise à jour de l'app (maj.c), la coque
// faite ici : ses demandes, ses réponses ; et ce qu'un jeu demande à la coque
// (coque.c : importer, partager). Puis le processeur au maximum
// (le réglage par défaut de l'iPhone) : 32 voix, et le son calculé finement
// (une FM aiguë : bien moins de repliement qu'au processeur normal). Enfin toute la console dans son
// fil : le son tiré comme par le fil du son de l'iPhone, START appuyé, la
// démo qui joue sans décrocher, les écrans publiés, la session avec un faux
// Mac (invitation, synchro, MIDI reçu), et Réglages › Écran touché au stylet
// (Chercher, puis Installer, demandés à la coque). Avant tout cela, dans deux
// processus à part, le projet rendu en WAV sans l'entendre (rendu_projet.c) :
// le même son qu'en direct, à l'échantillon (« ./iphone rendu » : lui seul). La carte de chaque console est un dossier de
// essais/iphone-essai/ (son HOME), vidé à chaque essai ; les écrans de
// l'ensemble vont dans essais/captures/iphone-*.png.

#include <dirent.h>
#include <fcntl.h>
#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <netinet/in.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#include <nds.h>

#include "../ios/TakoTaktDS/Pont.h"
#include "../ios/TakoTaktDS/console.h"
#include "../source/coeur/ensemble.h"
#include "../source/coeur/grain.h"
#include "../source/coeur/rtpmidi.h"
#include "../source/coeur/sequenceur.h"
#include "../source/coeur/synthe.h"
#include "../source/coeur/wav.h"
#include "../source/ds/plateforme.h"
#include "../source/ds/rendu_projet.h"
#include "../source/ds/samples.h"
#include "../source/ds/ui_ids.h"
#include "faux_ds.h"

static int echecs, essais;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[iphone] %s\n", t);
}

// Une image de la console : ce que la coque a donné devient les touches de
// la fausse libnds, que ui_tache lirait.
static void image(void)
{
    console_entrees();
    scanKeys();
}

static void essai_entrees(void)
{
    titre("touches et stylet, comme les donne la coque");

    // Un appui plus court qu'une image : vu pendant une image, lâché à la suivante.
    tako_touches(TAKO_A);
    tako_touches(0);
    image();
    VERIFIER((keysDown() & KEY_A) && (keysHeld() & KEY_A), "A appuyé puis lâché entre deux images : pas vu");
    image();
    VERIFIER((keysUp() & KEY_A) && !(keysHeld() & KEY_A), "A pas lâché à l'image d'après");

    // Deux touches tenues : appuyées une fois, puis seulement tenues.
    tako_touches(TAKO_L | TAKO_DROITE);
    image();
    VERIFIER((keysDown() & (KEY_L | KEY_RIGHT)) == (KEY_L | KEY_RIGHT), "L et → pas appuyées");
    image();
    VERIFIER(!keysDown() && (keysHeld() & (KEY_L | KEY_RIGHT)) == (KEY_L | KEY_RIGHT), "L et → pas tenues");
    tako_touches(0);
    image();
    VERIFIER(!keysHeld(), "des touches restent tenues : %x", (unsigned)keysHeld());

    // La répétition, réglée comme par ui_init : après 20 images, puis toutes
    // les 5 (comme libnds, la première vient à la 19e image après l'appui).
    keysSetRepeat(20, 5);
    image();
    tako_touches(TAKO_DROITE);
    image();
    VERIFIER(keysDownRepeat() == KEY_RIGHT, "→ appuyée : pas dans keysDownRepeat");
    int vues[8], nb = 0;
    for (int i = 1; i <= 40; i++)
    {
        image();
        if ((keysDownRepeat() & KEY_RIGHT) && nb < 8)
            vues[nb++] = i;
    }
    VERIFIER(nb == 5 && vues[0] == 19 && vues[1] == 24 && vues[4] == 39,
             "→ tenue 40 images : %d répétitions, la première à %d", nb, nb ? vues[0] : -1);
    tako_touches(0);
    image();

    // Le stylet : un toucher plus court qu'une image compte, à sa place.
    touchPosition t;
    tako_stylet(true, 100, 50);
    tako_stylet(false, 100, 50);
    image();
    touchRead(&t);
    VERIFIER((keysDown() & KEY_TOUCH) && t.px == 100 && t.py == 50, "toucher bref : %s en %d, %d",
             keysDown() & KEY_TOUCH ? "vu" : "pas vu", t.px, t.py);
    image();
    VERIFIER(keysUp() & KEY_TOUCH, "toucher bref : pas levé à l'image d'après");

    // Glissé hors de l'écran : la position reste au bord.
    tako_stylet(true, 10, 10);
    image();
    tako_stylet(true, 300, -5);
    image();
    touchRead(&t);
    VERIFIER((keysHeld() & KEY_TOUCH) && t.px == 255 && t.py == 0, "glissé hors de l'écran : %d, %d", t.px, t.py);
    tako_stylet(false, 300, -5);
    image();
    VERIFIER(!(keysHeld() & KEY_TOUCH), "le stylet reste posé");
}

// La carte : HOME/Documents, où console.c va (fatInitDefault).

static char racine[1024];

static void vider(const char *dossier)
{
    DIR *d = opendir(dossier);
    if (!d)
        return;
    struct dirent *e;
    while ((e = readdir(d)) != NULL)
    {
        if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, ".."))
            continue;
        char ch[1300];
        snprintf(ch, sizeof(ch), "%s/%s", dossier, e->d_name);
        struct stat st;
        if (stat(ch, &st) == 0 && S_ISDIR(st.st_mode))
        {
            vider(ch);
            rmdir(ch);
        }
        else
        {
            remove(ch);
        }
    }
    closedir(d);
}

static bool present(const char *chemin)
{
    struct stat st;
    return stat(chemin, &st) == 0;
}

// Le fil du son de l'iPhone : des appels de 512 trames à 48 kHz, soit 349
// trames à 32 728,5 Hz toutes les 10,7 ms ; l'écran verrouillé, de 4 096
// trames à 48 kHz (2 793 toutes les 85 ms).

#define APPEL 349
#define GROS 2793

static double maintenant(void)
{
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (double)ts.tv_sec + ts.tv_nsec / 1e9;
}

static uint32_t tirees;     // les trames tirées, en tout
static void (*pendant_tirer)(void);     // à chaque appel (le faux Mac)
static int16_t *prise_son;              // où garder ce qui sort, en stéréo (NULL : nulle part)
static uint32_t prise_trames, prise_max;

// Tire le son par appels de « appel » trames pendant « secondes » ; rend le
// plus fort, compte les trames hors de [-1, 1] (ou pas des nombres).
static float tirer(int appel, double secondes, int *hors)
{
    static float g[GROS], d[GROS];
    float fort = 0;
    double prochain = maintenant(), fin = prochain + secondes;
    while (maintenant() < fin)
    {
        if (pendant_tirer)
            pendant_tirer();
        tako_son(g, d, appel);
        tirees += (uint32_t)appel;
        for (int i = 0; i < appel; i++)
        {
            float a = fabsf(g[i]), b = fabsf(d[i]);
            if (!(a <= 1) || !(b <= 1))
                (*hors)++;
            else if (a > fort || b > fort)
                fort = a > b ? a : b;
            if (prise_son && prise_trames < prise_max)
            {
                prise_son[prise_trames * 2] = (int16_t)lrintf(g[i] * 32768);
                prise_son[prise_trames++ * 2 + 1] = (int16_t)lrintf(d[i] * 32768);
            }
        }
        prochain += appel / TAKO_FREQ;
        double reste = prochain - maintenant();
        if (reste > 0)
            usleep((useconds_t)(reste * 1e6));
    }
    return fort;
}

static int non_noirs(const uint32_t *ecran)
{
    int n = 0;
    for (int i = 0; i < 256 * 192; i++)
        n += ecran[i] != 0xFF000000u;
    return n;
}

// Une prise UDP du Mac sur ce port (0 : un port libre), sans attente ; -1
// si le port est pris.
static int prise_sur(int port)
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
        close(s);
        return -1;
    }
    fcntl(s, F_SETFL, fcntl(s, F_GETFL) | O_NONBLOCK);
    return s;
}

static int port_de(int s)
{
    struct sockaddr_in a;
    socklen_t l = sizeof(a);
    return getsockname(s, (struct sockaddr *)&a, &l) == 0 ? ntohs(a.sin_port) : 0;
}

// L'ensemble par la box, en vrai UDP : trois consoles dans trois processus
// (chacune a son état, comme trois appareils), qui se parlent sur le Mac
// (127.0.0.1). Le chef écoute sur un port libre ; les autres lui écrivent.

enum { CHEF, MIROIR, MEMBRE, NB_ROLES };
static const char *const ROLES[NB_ROLES] = { "chef", "miroir", "membre" };

typedef struct
{
    bool ok;                    // mener ou rejoindre a marché
    int etat;                   // ensemble_etat()
    bool miroir;                // ens_est_miroir()
    int membres, miroirs;       // ceux que le chef voit
    bool joue;                  // seq_joue()
    float fort;                 // le plus fort du son, le chef parti
    int notes;                  // les notes et les frappes jouées
    uint32_t decrochages;
    int hors;
    uint32_t haut[256 * 192], bas[256 * 192];
} bilan_t;

static bilan_t bilan;           // celui de la console de ce processus
static int notes;               // compté par l'espion du synthé (le fil de la console)

static void espion(int quoi, int a, int b, int c)
{
    (void)a;
    (void)b;
    (void)c;
    if (quoi == ESPION_ON || quoi == ESPION_FRAPPE)
        notes++;
}

static void mener(void *rien)
{
    (void)rien;
    bilan.ok = ensemble_mener(true);
}

static void rejoindre(void *miroir)
{
    static const uint8_t ip[4] = { 127, 0, 0, 1 };
    bilan.ok = ensemble_rejoindre_adresse(ip, miroir != NULL);
}

static void capter(void *rien)
{
    (void)rien;
    ens_t *e = ensemble();
    bilan.etat = ensemble_etat();
    bilan.miroir = ens_est_miroir(e);
    bilan.membres = ens_nb_membres(e);
    bilan.miroirs = ens_nb_miroirs(e);
    bilan.joue = seq_joue();
    bilan.notes = notes;
    bilan.decrochages = audio_decrochages();
}

static void ecrire_tout(int fd, const void *p, size_t n)
{
    const uint8_t *c = p;
    while (n)
    {
        ssize_t k = write(fd, c, n);
        if (k <= 0)
            return;
        c += k;
        n -= (size_t)k;
    }
}

static bool lire_tout(int fd, void *p, size_t n)
{
    uint8_t *c = p;
    while (n)
    {
        ssize_t k = read(fd, c, n);
        if (k <= 0)
            return false;
        c += k;
        n -= (size_t)k;
    }
    return true;
}

// Une console : le chef mène (le port de l'ensemble est à lui), puis les
// autres le rejoignent ; à 2,3 s, le chef lance la démo ; 3 s plus tard,
// chacune dit où elle en est. Comme sur un vrai iPhone, ceux qui suivent
// ont une sortie lente : le miroir, un casque Bluetooth (250 ms) ; le
// membre, l'écran verrouillé (150 ms d'avance, des appels de 85 ms).
static void processeur_normal(void *rien)
{
    synthe_processeur(PROC_NORMAL);
}

static void enfant(int role, int fd, int port)
{
    char maison[1300];
    snprintf(maison, sizeof(maison), "%s/%s", racine, ROLES[role]);
    mkdir(maison, 0777);
    setenv("HOME", maison, 1);
    reseau_essai(0, port, true);
    synthe_espion = espion;
    tako_latence(role == MIROIR ? 0.25 : 0.01);
    int appel = APPEL;
    if (role == MEMBRE)
    {
        tako_avance(0.15);
        appel = GROS;
    }
    tako_demarrer();
    // L'heure des notes entre les consoles, au processeur normal : compilées
    // avec les vérifications de mémoire, trois consoles au maximum
    // chargeraient assez le Mac pour décrocher (le maximum s'essaie seul).
    console_appeler(processeur_normal, NULL);
    int hors = 0;
    tirer(appel, role == CHEF ? 0.3 : 0.8, &hors);
    console_appeler(role == CHEF ? mener : rejoindre, role == MIROIR ? (void *)1 : NULL);
    tirer(appel, role == CHEF ? 2.0 : 1.5, &hors);
    if (role == CHEF)
    {
        tako_touches(TAKO_START);
        tako_touches(0);
    }
    tirer(appel, 0.5, &hors);
    bilan.fort = tirer(appel, 2.5, &hors);
    console_appeler(capter, NULL);
    bilan.hors = hors;
    tako_ecrans(0, bilan.haut, bilan.bas);
    ecrire_tout(fd, &bilan, sizeof(bilan));
    _exit(0);
}

static uint16_t rgb15(uint32_t c)
{
    return (uint16_t)(0x8000 | (c & 0xFF) >> 3 | ((c >> 8) & 0xFF) >> 3 << 5 | ((c >> 16) & 0xFF) >> 3 << 10);
}

static void capture(const char *nom, const bilan_t *b)
{
    static uint16_t h[256 * 192], l[256 * 192];
    for (int i = 0; i < 256 * 192; i++)
    {
        h[i] = rgb15(b->haut[i]);
        l[i] = rgb15(b->bas[i]);
    }
    // Depuis essais/ (racine sans « /iphone-essai ») : la console va dans ses
    // documents (fatInitDefault).
    char ch[1200];
    snprintf(ch, sizeof(ch), "%.*s/captures/iphone-%s.png", (int)(strlen(racine) - strlen("/iphone-essai")), racine,
             nom);
    png_ecrire(ch, h, l, 2);
}

static void essai_ensemble(void)
{
    titre("l'ensemble par la box, en UDP : un chef, un miroir et un membre dans trois processus");
    vider(racine);
    mkdir(racine, 0777);
    int s = prise_sur(0), port = port_de(s);
    close(s);
    fflush(stdout);
    pid_t pid[NB_ROLES];
    int fd[NB_ROLES];
    for (int r = 0; r < NB_ROLES; r++)
    {
        int p[2];
        if (pipe(p) != 0)
        {
            VERIFIER(false, "pas de tube pour le %s", ROLES[r]);
            return;
        }
        pid[r] = fork();
        if (pid[r] == 0)
        {
            close(p[0]);
            enfant(r, p[1], port);
        }
        close(p[1]);
        fd[r] = p[0];
    }
    static bilan_t b[NB_ROLES];
    for (int r = 0; r < NB_ROLES; r++)
    {
        bool lu = lire_tout(fd[r], &b[r], sizeof(b[r]));
        close(fd[r]);
        int statut = 0;
        waitpid(pid[r], &statut, 0);
        VERIFIER(lu && WIFEXITED(statut) && WEXITSTATUS(statut) == 0, "le %s s'est arrêté avant la fin (%d)",
                 ROLES[r], statut);
        if (!lu)
            memset(&b[r], 0, sizeof(b[r]));
    }
    const bilan_t *c = &b[CHEF], *m = &b[MIROIR], *e = &b[MEMBRE];
    VERIFIER(c->ok && c->etat == ENS_E_CHEF, "le chef ne mène pas (état %d)", c->etat);
    VERIFIER(c->membres == 2 && c->miroirs == 1, "le chef voit %d membres, dont %d miroirs", c->membres, c->miroirs);
    for (int r = MIROIR; r <= MEMBRE; r++)
        VERIFIER(b[r].ok && b[r].etat == ENS_E_MEMBRE, "le %s ne suit pas le chef (état %d)", ROLES[r], b[r].etat);
    VERIFIER(m->miroir && !e->miroir, "miroir : %d, membre : %d", m->miroir, e->miroir);
    for (int r = 0; r < NB_ROLES; r++)
    {
        VERIFIER(b[r].joue, "le %s ne joue pas, le chef parti", ROLES[r]);
        VERIFIER(b[r].fort > 0.01f, "le %s ne s'entend pas : %f au plus fort", ROLES[r], b[r].fort);
        VERIFIER(b[r].decrochages == 0 && b[r].hors == 0, "le %s : %u décrochages, %d trames hors de [-1, 1]",
                 ROLES[r], (unsigned)b[r].decrochages, b[r].hors);
    }
    // Malgré leur sortie lente, ceux qui suivent jouent les notes du chef :
    // à peu près autant que lui (ils sonnent un peu après). Avec le vrai
    // retard de leur sortie, les décisions du chef leur arrivaient trop tard
    // et le miroir les jetait toutes.
    VERIFIER(c->notes > 20, "le chef n'a joué que %d notes", c->notes);
    for (int r = MIROIR; r <= MEMBRE; r++)
        VERIFIER(b[r].notes >= c->notes * 8 / 10, "le %s a joué %d notes, le chef %d", ROLES[r], b[r].notes,
                 c->notes);
    // Le miroir montre l'écran du chef : la même barre d'onglets (sous BARRE_Y, 162).
    VERIFIER(!memcmp(m->bas + 256 * 162, c->bas + 256 * 162, sizeof(uint32_t) * 256 * 30),
             "le miroir ne montre pas la barre d'onglets du chef");
    mkdir("captures", 0777);
    for (int r = 0; r < NB_ROLES; r++)
        capture(ROLES[r], &b[r]);
}

// Un faux Mac, deux prises qui se suivent : il accepte les invitations,
// répond aux synchros (CK 1) et compte les paquets MIDI (RTP, type 97).

static int fm[2] = { -1, -1 }, fm_port, fm_ok[2], fm_ck, fm_midi;

static bool fm_ouvrir(void)
{
    for (int k = 0; k < 100; k++)
    {
        int p = 20000 + (int)arc4random_uniform(40000);
        int a = prise_sur(p), b = a >= 0 ? prise_sur(p + 1) : -1;
        if (b >= 0)
        {
            fm[0] = a;
            fm[1] = b;
            fm_port = p;
            return true;
        }
        if (a >= 0)
            close(a);
    }
    return false;
}

static void ecr32(uint8_t *b, uint32_t v)
{
    b[0] = (uint8_t)(v >> 24);
    b[1] = (uint8_t)(v >> 16);
    b[2] = (uint8_t)(v >> 8);
    b[3] = (uint8_t)v;
}

static void fm_pomper(void)
{
    static uint8_t b[1500];
    for (int c = 0; c < 2; c++)
    {
        for (;;)
        {
            struct sockaddr_in de;
            socklen_t l = sizeof(de);
            ssize_t n = recvfrom(fm[c], b, sizeof(b), 0, (struct sockaddr *)&de, &l);
            if (n <= 0)
                break;
            if (n >= 16 && b[0] == 0xFF && b[1] == 0xFF && b[2] == 'I' && b[3] == 'N')
            {
                // OK : sa version et son jeton, puis le SSRC et le nom du Mac.
                uint8_t r[20];
                memcpy(r, b, 12);
                r[2] = 'O';
                r[3] = 'K';
                ecr32(r + 12, 0x0A0B0C0D);
                memcpy(r + 16, "Mac", 4);
                sendto(fm[c], r, sizeof(r), 0, (struct sockaddr *)&de, l);
                fm_ok[c]++;
            }
            else if (n >= 36 && b[0] == 0xFF && b[1] == 0xFF && b[2] == 'C' && b[3] == 'K' && b[8] == 0)
            {
                // CK 1 : son heure t1 rendue, celle du Mac en t2.
                uint8_t r[36];
                memcpy(r, b, 36);
                ecr32(r + 4, 0x0A0B0C0D);
                r[8] = 1;
                ecr32(r + 20, 0);
                ecr32(r + 24, 123456789);
                sendto(fm[c], r, sizeof(r), 0, (struct sockaddr *)&de, l);
                fm_ck++;
            }
            else if (n >= 13 && (b[0] & 0xC0) == 0x80 && b[1] == 0x61)
            {
                fm_midi++;
            }
        }
    }
}

static struct
{
    int etat;
    uint32_t synchros;
} session;

static void ouvrir_session(void *rien)
{
    (void)rien;
    static const uint8_t ip[4] = { 127, 0, 0, 1 };
    reseau_session(ip, fm_port);
}

static void lire_session(void *rien)
{
    (void)rien;
    session.etat = reseau_rtp()->etat;
    session.synchros = reseau_rtp()->synchros;
}

// La mise à jour de l'app : maj.c entre l'interface (le fil de la console)
// et la coque, faite ici. Ses demandes arrivent dans maj_demandes.
static atomic_int maj_demandes[2];      // chercher, installer

static void maj_demander(int action)
{
    atomic_fetch_add(&maj_demandes[action == TAKO_MAJ_INSTALLER], 1);
}

static bool maj_vaut(int etat, uint32_t version, uint32_t nouvelle)
{
    maj_t m;
    maj_lire(&m);
    return m.etat == etat && m.version == version && m.nouvelle == nouvelle;
}

// Le projet envoyé à TakoTakt Atelier par les prises de l'iPhone : la console
// dans un processus, et ici un Atelier qui prend le projet d'une demande. (Le
// protocole, ses pertes et les sons : colis.c.)
static void envoyer_au_mac(void *rien)
{
    static projet_t p;
    static config_t c;
    projet_defaut(&p);
    strcpy(p.nom, "Du bus");
    config_defaut(&c);
    memcpy(c.ip, (const uint8_t[4]){ 127, 0, 0, 1 }, 4);
    atelier_envoyer(&p, &c);
    // On continue d'écrire pendant l'envoi : ce qui part est le projet du départ.
    strcpy(p.nom, "Plus tard");
    p.accords[0].fond = 7;
}

static void lire_occupe(void *occupe) { *(bool *)occupe = atelier_occupe(); }

static void essai_vers_atelier(void)
{
    titre("le projet envoyé à l'Atelier par le Wi-Fi de l'iPhone");
    vider(racine);
    mkdir(racine, 0777);
    const int s = prise_sur(0), port = port_de(s);
    fcntl(s, F_SETFL, O_NONBLOCK);
    fflush(stdout);
    const pid_t pid = fork();
    if (pid == 0)
    {
        close(s);
        setenv("HOME", racine, 1);
        reseau_essai(0, 0, true);
        reseau_essai_colis(port);
        tako_demarrer();
        console_appeler(envoyer_au_mac, NULL);
        bool occupe = true;
        for (int i = 0; i < 300 && occupe; i++)
        {
            usleep(10000);
            console_appeler(lire_occupe, &occupe);
        }
        _exit(occupe);
    }
    static uint8_t recu[sizeof(projet_t)];
    projet_t attendu;
    projet_defaut(&attendu);
    strcpy(attendu.nom, "Du bus");
    const uint32_t taille = (uint32_t)projet_a_ecrire(&attendu);
    uint32_t octets = 0;
    char console[NOM_MAX] = "";
    int fini = -1;
    for (int i = 0; i < 500 && waitpid(pid, &fini, WNOHANG) == 0; i++, usleep(10000))
    {
        uint8_t b[COLIS_PAQUET], d[28] = "TCD\1";
        struct sockaddr_in de;
        socklen_t l = sizeof(de);
        for (int n; (n = (int)recvfrom(s, b, sizeof(b), 0, (struct sockaddr *)&de, &l)) > 0; l = sizeof(de))
        {
            uint32_t ou;
            memcpy(d + 4, b + 4, 4);
            memcpy(&ou, b + 12, 4);
            if (b[2] == 'O')
            {
                memcpy(console, b + 12, NOM_MAX - 1);
                d[11] = COLIS_MORCEAU >> 8;
                memset(d + 16, 0xFF, 4);
                sendto(s, d, 28, 0, (struct sockaddr *)&de, l);
            }
            else if (b[2] == 'M' && ou + (uint32_t)n - 16 <= sizeof(recu))
            {
                memcpy(recu + ou, b + 16, (size_t)n - 16);
                octets += (uint32_t)n - 16;
            }
            if (octets < taille)
                continue;
            d[2] = 'F';
            d[8] = 1;
            sendto(s, d, 9, 0, (struct sockaddr *)&de, l);
        }
    }
    close(s);
    VERIFIER(WIFEXITED(fini) && WEXITSTATUS(fini) == 0, "l'envoi ne finit pas (%d)", fini);
    VERIFIER(octets == taille && !memcmp(recu, &attendu, taille) && console[0],
             "%u octets reçus de « %s »", octets, console);
}

static void essai_maj(void)
{
    titre("la mise à jour de l'app : l'interface demande, la coque cherche et installe");
    maj_t m;
    maj_lire(&m);
    VERIFIER(m.etat == MAJ_ABSENTE, "avant que la coque ne la branche : état %d", m.etat);
    maj_chercher();
    VERIFIER(maj_demandes[0] == 0, "chercher sans coque : une demande");

    tako_maj_brancher(215, maj_demander);
    VERIFIER(maj_vaut(MAJ_ATTENTE, 215, 0), "branchée : pas en attente avec la version 215");
    tako_maj_trouvee(300);
    tako_maj_revenue();
    VERIFIER(maj_vaut(MAJ_ATTENTE, 215, 0), "des réponses sans demande changent l'état");

    // Chercher : une demande, pas deux ; installer n'est pas encore possible.
    maj_chercher();
    maj_chercher();
    maj_installer();
    VERIFIER(maj_demandes[0] == 1 && maj_demandes[1] == 0 && maj_vaut(MAJ_RECHERCHE, 215, 0),
             "chercher deux fois, installer : %d recherches, %d installations demandées", maj_demandes[0],
             maj_demandes[1]);

    // Les réponses : la même version, une plus ancienne, aucune, un échec.
    tako_maj_trouvee(215);
    VERIFIER(maj_vaut(MAJ_A_JOUR, 215, 215), "la même version publiée : pas à jour");
    maj_chercher();
    tako_maj_trouvee(200);
    VERIFIER(maj_vaut(MAJ_A_JOUR, 215, 200), "une plus ancienne publiée : pas à jour");
    maj_chercher();
    tako_maj_trouvee(0);
    VERIFIER(maj_vaut(MAJ_AUCUNE, 215, 0), "aucune version publiée : mal lu");
    maj_chercher();
    tako_maj_echec();
    maj_installer();
    VERIFIER(maj_vaut(MAJ_ECHEC, 215, 0) && maj_demandes[1] == 0, "pas de réponse : état ou installation demandée");

    // Une plus récente : l'installer, une fois ; chercher n'y fait rien.
    maj_chercher();
    tako_maj_trouvee(218);
    VERIFIER(maj_vaut(MAJ_NOUVELLE, 215, 218), "la 218 publiée : pas proposée");
    maj_installer();
    maj_installer();
    maj_chercher();
    VERIFIER(maj_demandes[0] == 5 && maj_demandes[1] == 1 && maj_vaut(MAJ_INSTALLATION, 215, 218),
             "installer : %d recherches, %d installations demandées", maj_demandes[0], maj_demandes[1]);
    tako_maj_trouvee(300);
    VERIFIER(maj_vaut(MAJ_INSTALLATION, 215, 218), "une réponse à une recherche finie change l'installation");

    // De retour d'iOS sans installer : la proposer encore ; iOS refuse le
    // lien : l'échec.
    tako_maj_revenue();
    VERIFIER(maj_vaut(MAJ_NOUVELLE, 215, 218), "revenu sans installer : plus proposée");
    maj_installer();
    tako_maj_echec();
    tako_maj_revenue();
    VERIFIER(maj_demandes[1] == 2 && maj_vaut(MAJ_ECHEC, 215, 218), "lien refusé : pas d'échec");

    // Une app compilée à part (version 0) : toute version publiée est plus récente.
    tako_maj_brancher(0, maj_demander);
    maj_chercher();
    tako_maj_trouvee(52);
    VERIFIER(maj_vaut(MAJ_NOUVELLE, 0, 52), "compilée à part, la 52 publiée : pas proposée");

    // Pour la console : branchée, la version 215.
    tako_maj_brancher(215, maj_demander);
    atomic_store(&maj_demandes[0], 0);
    atomic_store(&maj_demandes[1], 0);
}

// Importer, partager : coque.c entre un jeu (le fil de sa console) et la
// coque, faite ici.
static int coque_nb, coque_quoi;
static char coque_fichier[64];

static void coque_recue(int quoi, const char *fichier)
{
    coque_nb++;
    coque_quoi = quoi;
    snprintf(coque_fichier, sizeof(coque_fichier), "%s", fichier ? fichier : "(rien)");
}

static void essai_coque(void)
{
    titre("la coque : importer un son, un dossier, partager un fichier");
    VERIFIER(!coque_demander(COQUE_PRESENTE, NULL) && !coque_demander(COQUE_IMPORTER, NULL),
             "sans coque : une demande part");
    tako_coque_brancher(coque_recue);
    VERIFIER(coque_demander(COQUE_PRESENTE, NULL) && coque_nb == 0, "présente : %d demandes", coque_nb);
    VERIFIER(coque_demander(COQUE_IMPORTER, NULL) && coque_nb == 1 && coque_quoi == TAKO_COQUE_IMPORTER,
             "importer : %d demandes, la %d", coque_nb, coque_quoi);
    VERIFIER(coque_demander(COQUE_IMPORTER_DOSSIER, NULL) && coque_nb == 2 && coque_quoi == TAKO_COQUE_IMPORTER_DOSSIER,
             "importer un dossier : %d demandes, la %d", coque_nb, coque_quoi);
    VERIFIER(coque_demander(COQUE_PARTAGER, "rendus/demo.wav") && coque_nb == 3 && coque_quoi == TAKO_COQUE_PARTAGER
                 && !strcmp(coque_fichier, "rendus/demo.wav"),
             "partager : %d demandes, la %d, « %s »", coque_nb, coque_quoi, coque_fichier);
    // Rien ne sort de takotakt/.
    static const char *const refuses[] = { "", "/etc/hosts", "../reglages", "rendus/../../x.wav", "rendus/", "rendus//x.wav",
                                           "rendus/.cache" };
    for (size_t i = 0; i < sizeof(refuses) / sizeof(refuses[0]); i++)
        VERIFIER(!coque_demander(COQUE_PARTAGER, refuses[i]), "partager « %s » : accepté", refuses[i]);
    VERIFIER(!coque_demander(COQUE_PARTAGER, NULL) && !coque_demander(99, NULL) && coque_nb == 3,
             "des demandes sans objet arrivent à la coque (%d)", coque_nb);
}

// Le processeur au maximum : 32 voix, et chaque voix calculée à deux fois la
// fréquence. Une FM riche sur un C6 (2 093 Hz), au processeur normal puis au
// maximum : dans le spectre de la sortie, ce qui n'est pas une harmonique de
// la note (le repliement des aigus au-delà de la moitié de la fréquence)
// doit beaucoup baisser, les harmoniques garder leur niveau.
#define SPECTRE_N 16384

// Une transformée de Fourier (en place, N puissance de 2).
static void fourier(double *re, double *im, int n)
{
    for (int i = 1, j = 0; i < n; i++)
    {
        int bit = n >> 1;
        for (; j & bit; bit >>= 1)
            j ^= bit;
        j ^= bit;
        if (i < j)
        {
            double t = re[i];
            re[i] = re[j];
            re[j] = t;
            t = im[i];
            im[i] = im[j];
            im[j] = t;
        }
    }
    for (int l = 2; l <= n; l <<= 1)
    {
        double a = -2 * M_PI / l;
        for (int i = 0; i < n; i += l)
            for (int k = 0; k < l / 2; k++)
            {
                double c = cos(a * k), sn = sin(a * k);
                double xr = re[i + k + l / 2] * c - im[i + k + l / 2] * sn;
                double xi = re[i + k + l / 2] * sn + im[i + k + l / 2] * c;
                re[i + k + l / 2] = re[i + k] - xr;
                im[i + k + l / 2] = im[i + k] - xi;
                re[i + k] += xr;
                im[i + k] += xi;
            }
    }
}

// La note jouée au processeur « proc » : la puissance de ses harmoniques et
// celle du reste (le repliement), sur SPECTRE_N trames de la gauche.
static void spectre_fm(int proc, double *harmoniques, double *reste)
{
    synthe_init();
    synthe_processeur(proc);
    patch_t p = PREREGLAGES[0].patch;
    p.p[P_MODE] = MODE_FM;
    p.p[P_FORME1] = p.p[P_FORME2] = 3;      // des sinus
    p.p[P_DEMITONS] = 24;
    p.p[P_DESACCORD] = 50;
    p.p[P_MIX] = 0;
    p.p[P_FM] = 100;
    p.p[P_ENV_MOD] = 64;
    p.p[P_COUPURE] = 127;
    p.p[P_RESO] = p.p[P_SUIVI] = p.p[P_VELOCITE] = p.p[P_SATURATION] = p.p[P_BRUIT] = p.p[P_SUB] = 0;
    p.p[P_ENV_FILTRE] = 64;
    p.p[P_UNISSON] = p.p[P_LFO_HAUTEUR] = p.p[P_LFO_FILTRE] = p.p[P_LFO_LARGEUR] = p.p[P_TREMOLO] = 0;
    p.p[P_ECHO] = p.p[P_GLISSE] = p.p[P_JEU] = p.p[P_STEREO] = 0;
    p.p[P_AA] = 0;
    p.p[P_AS] = 127;
    p.p[P_PAN] = 64;
    synthe_patch(0, &p);
    synthe_note_on(0, 96, 100);
    static int16_t son[(8192 + SPECTRE_N) * 2];
    for (int t = 0; t < 8192 + SPECTRE_N; t += BLOC)
        synthe_bloc(son + t * 2);
    static double re[SPECTRE_N], im[SPECTRE_N];
    for (int i = 0; i < SPECTRE_N; i++)
    {
        // Blackman-Harris : ses lobes à −92 dB ne cachent pas le reste.
        double a = 2 * M_PI * i / (SPECTRE_N - 1);
        double w = 0.35875 - 0.48829 * cos(a) + 0.14128 * cos(2 * a) - 0.01168 * cos(3 * a);
        re[i] = son[(8192 + i) * 2] * w;
        im[i] = 0;
    }
    fourier(re, im, SPECTRE_N);
    double f0 = 440.0 * pow(2.0, (96 - 69) / 12.0) * SPECTRE_N / FREQ_ECH;     // en raies
    *harmoniques = *reste = 0;
    for (int k = 10; k <= SPECTRE_N / 2; k++)
    {
        double puissance = re[k] * re[k] + im[k] * im[k];
        double h = k / f0;
        int proche = (int)(h + 0.5);
        if (proche >= 1 && fabs(k - proche * f0) <= 8)
            *harmoniques += puissance;
        else
            *reste += puissance;
    }
}

static void essai_maximum(void)
{
    titre("le processeur au maximum, celui de l'iPhone : 32 voix, et le son calculé finement");
    config_t c;
    config_defaut(&c);
    VERIFIER(VOIX_EN_PLUS && NB_VOIX_MAX == 32 && config_processeur(&c) == PROC_MAX,
             "l'iPhone, par défaut : processeur %d, %d voix en tout", config_processeur(&c), NB_VOIX_MAX);
    synthe_init();
    synthe_processeur(PROC_MAX);
    VERIFIER(synthe_processeur_lu() == PROC_MAX && synthe_voix_du_mode() == NB_VOIX_MAX, "au maximum : %d voix",
             synthe_voix_du_mode());
    static int16_t bloc[BLOC * 2];
    for (int n = 20; n < 20 + 3 * (NB_VOIX_MAX + 2); n++)
        synthe_note_on(1 + (n % 3), n, 90);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == NB_VOIX_MAX, "au maximum : %d voix jouent", synthe_voix_actives());
    synthe_solo(true);
    VERIFIER(synthe_voix_du_mode() == NB_VOIX_MAX, "un seul instrument : %d voix", synthe_voix_du_mode());
    synthe_processeur(PROC_NORMAL);
    synthe_bloc(bloc);
    synthe_bloc(bloc);
    VERIFIER(synthe_voix_actives() == NB_VOIX_SOLO, "repassé au normal : %d voix jouent", synthe_voix_actives());

    double hn, rn, hm, rm;
    spectre_fm(PROC_NORMAL, &hn, &rn);
    spectre_fm(PROC_MAX, &hm, &rm);
    double normal = 10 * log10(rn / hn), maximum = 10 * log10(rm / hm), niveau = 10 * log10(hm / hn);
    printf("  repliement d'une FM sur C6 : %.1f dB au normal, %.1f dB au maximum ; harmoniques %+.2f dB\n", normal,
           maximum, niveau);
    VERIFIER(maximum < normal - 20 && maximum < -55, "le calcul fin ne replie pas assez moins : %.1f dB contre %.1f",
             maximum, normal);
    VERIFIER(fabs(niveau) < 0.3, "le calcul fin change le niveau des harmoniques : %+.2f dB", niveau);
}

// Les samples au processeur maximum : lus par un sinus cardinal fenêtré
// (lire_fin de rendu.itcm.arm.c) au lieu d'une droite entre deux trames.
// Trois mesures au spectre, au normal (le lecteur de la DS) puis au maximum :
// un sample à 16 kHz joué à sa racine (ses images au-delà de 8 kHz, qu'il n'a
// pas), un sample à 32 kHz joué huit demi-tons plus haut (ses aigus qui se
// replient), et un sample à 32 kHz à sa racine, qui doit sortir tel quel.
#define SF_N 8192

static int16_t sf_ech[SF_N];

// Une boucle de SF_N trames : deux sinus qui y font k1 et k2 tours (0 : sans).
static sample_t sample_sinus(int frequence, int k1, int k2)
{
    for (int i = 0; i < SF_N; i++)
        sf_ech[i] = (int16_t)lround(6000 * sin(2 * M_PI * k1 * i / SF_N) + (k2 ? 6000 * sin(2 * M_PI * k2 * i / SF_N) : 0));
    sample_t e = { .frequence = (uint16_t)frequence, .canaux = 1, .nb_zones = 1 };
    e.zones[0] = (sample_zone_t){ .ech = sf_ech, .tete = 0, .boucle = SF_N, .racine = 60, .derniere = 127 };
    return e;
}

static int16_t sf_son[(8192 + SPECTRE_N) * 2];
static double sf_re[SPECTRE_N], sf_im[SPECTRE_N];

// La note jouée sur ce sample au processeur « proc » : le spectre de la gauche.
static void spectre_sample(int proc, const sample_t *e, int note)
{
    synthe_init();
    synthe_processeur(proc);
    synthe_echo(FREQ_ECH / 4, 0, 0);
    patch_t p;
    memset(&p, 0, sizeof(p));
    p.p[P_FORME1] = p.p[P_FORME2] = 3;
    p.p[P_DEMITONS] = 24;
    p.p[P_DESACCORD] = 50;
    p.p[P_COUPURE] = 127;
    p.p[P_ENV_FILTRE] = p.p[P_ENV_MOD] = 64;
    p.p[P_FS] = p.p[P_AS] = 127;
    p.p[P_VOLUME] = 100;
    p.p[P_PAN] = 64;
    patch_depuis_v9(&p);        // les réglages d'après les 40 premiers : neutres
    synthe_patch(0, &p);
    synthe_sample(0, e);
    synthe_note_on(0, note, 127);
    for (int t = 0; t < 8192 + SPECTRE_N; t += BLOC)
        synthe_bloc(sf_son + t * 2);
    for (int i = 0; i < SPECTRE_N; i++)
    {
        double a = 2 * M_PI * i / (SPECTRE_N - 1);
        double w = 0.35875 - 0.48829 * cos(a) + 0.14128 * cos(2 * a) - 0.01168 * cos(3 * a);
        sf_re[i] = sf_son[(8192 + i) * 2] * w;
        sf_im[i] = 0;
    }
    fourier(sf_re, sf_im, SPECTRE_N);
    synthe_sample(0, NULL);
}

// La puissance autour d'une raie.
static double raie(double k)
{
    double s = 0;
    for (int i = (int)k - 8; i <= (int)k + 9; i++)
        s += sf_re[i] * sf_re[i] + sf_im[i] * sf_im[i];
    return s;
}

static void essai_sample_fin(void)
{
    titre("les samples au processeur maximum : lus finement, sans images ni repliement");
    VERIFIER(MACHINE_FORTE, "l'essai n'est pas compilé comme l'app (MACHINE_FORTE)");

    // Un sample à 16 kHz, un sinus de 3 kHz, à sa racine : il sort à 3 kHz ;
    // son image, à 16,4 − 3 = 13,4 kHz, est ce que la droite laisse passer.
    sample_t e = sample_sinus(SAMPLE_FREQ_DEMI, 1502, 0);
    double images[2], niveaux[2];
    for (int m = 0; m < 2; m++)
    {
        spectre_sample(m ? PROC_MAX : PROC_NORMAL, &e, 60);
        niveaux[m] = raie(1502);
        images[m] = 10 * log10(raie(SF_N - 1502) / niveaux[m]);
    }
    printf("  16 kHz à la racine : l'image à %.1f dB au normal, %.1f dB au maximum ; le sinus %+.2f dB\n", images[0], images[1],
           10 * log10(niveaux[1] / niveaux[0]));
    VERIFIER(images[0] > -35 && images[1] < -70, "l'image d'un sample à 16 kHz : %.1f dB au normal, %.1f au maximum", images[0],
             images[1]);
    VERIFIER(fabs(10 * log10(niveaux[1] / niveaux[0])) < 1.5, "le sinus change de niveau : %+.2f dB",
             10 * log10(niveaux[1] / niveaux[0]));

    // Un sample à 32 kHz, 2 kHz et 12 kHz, huit demi-tons plus haut : 3,2 kHz
    // reste, 19 kHz ne tient pas dans la sortie et se replie à 13,7 kHz.
    e = sample_sinus(SAMPLE_FREQ_PLEINE, 501, 3004);
    const double r = pow(2.0, 8 / 12.0) * SPECTRE_N / SF_N;
    double replis[2];
    for (int m = 0; m < 2; m++)
    {
        spectre_sample(m ? PROC_MAX : PROC_NORMAL, &e, 68);
        niveaux[m] = raie(501 * r);
        replis[m] = 10 * log10(raie(SPECTRE_N - 3004 * r) / niveaux[m]);
    }
    printf("  32 kHz, huit demi-tons plus haut : le repli à %.1f dB au normal, %.1f dB au maximum ; le grave %+.2f dB\n",
           replis[0], replis[1], 10 * log10(niveaux[1] / niveaux[0]));
    VERIFIER(replis[0] > -10 && replis[1] < -60, "le repli d'un aigu : %.1f dB au normal, %.1f au maximum", replis[0],
             replis[1]);
    VERIFIER(fabs(10 * log10(niveaux[1] / niveaux[0])) < 0.5, "le grave change de niveau : %+.2f dB",
             10 * log10(niveaux[1] / niveaux[0]));

    // À la racine, trame pour trame : le même son, à l'échantillon près.
    static int16_t normal[(8192 + SPECTRE_N) * 2];
    spectre_sample(PROC_NORMAL, &e, 60);
    memcpy(normal, sf_son, sizeof(normal));
    spectre_sample(PROC_MAX, &e, 60);
    int ecarts = 0;
    for (size_t i = 0; i < sizeof(normal) / sizeof(normal[0]); i++)
        ecarts += normal[i] != sf_son[i];
    VERIFIER(ecarts == 0, "à sa racine, un sample à 32 kHz change au maximum : %d échantillons", ecarts);
}

// Toucher un élément de l'écran du bas là où la console l'a dessiné (lu
// dans son fil), puis la laisser faire quelques images.
typedef struct
{
    int genre, id, x, y;
    bool vu;
} cible_t;

static void centre_de(void *p)
{
    cible_t *c = p;
    c->vu = ui_essai_centre(c->genre, c->id, &c->x, &c->y);
}

static void voix_du_mode(void *p)
{
    *(int *)p = synthe_voix_du_mode();
}

static bool toucher_ui(int genre, int id)
{
    cible_t c = { genre, id, 0, 0, false };
    console_appeler(centre_de, &c);
    if (!c.vu)
        return false;
    tako_stylet(true, c.x, c.y);
    tako_stylet(false, c.x, c.y);
    int hors = 0;
    tirer(APPEL, 0.15, &hors);
    return true;
}

static void essai_console(void)
{
    titre("la console dans son fil, le son tiré comme par l'iPhone, la session avec un faux Mac");
    vider(racine);
    mkdir(racine, 0777);
    setenv("HOME", racine, 1);
    reseau_essai(0, 0, true);
    tako_latence(0.01);
    tako_demarrer();

    int hors = 0;
    float repos = tirer(APPEL, 1.0, &hors);
    VERIFIER(repos < 0.001f, "à l'arrêt, la démo fait du son : %f", repos);
    static uint32_t haut[256 * 192], bas[256 * 192];
    uint32_t n = tako_ecrans(0, haut, bas);
    VERIFIER(n > 0, "aucune image publiée");
    VERIFIER(non_noirs(haut) > 1000 && non_noirs(bas) > 1000, "écrans noirs : %d, %d pixels allumés",
             non_noirs(haut), non_noirs(bas));
    // Les écrans tracés à la définition de l'iPhone (crayon.c) : rien tant que
    // la coque ne l'a pas dite ; puis tout l'écran, bande par bande, en
    // couleurs, à la première lecture, et rien de plus à la seconde.
    enum { FIN_L = 1179, FIN_H = 884 };
    static uint32_t fins[2][FIN_L * FIN_H];
    static uint32_t numeros[2][TAKO_BANDES];
    {
        tako_etat_t etat = { { 0, 0, 0, 0 }, 0, 0, false };
        VERIFIER(tako_bandes(0, numeros[0], fins[0], FIN_L, FIN_H, &etat) == 0, "des bandes avant toute définition");
    }
    tako_definition(FIN_L, FIN_H);
    tirer(APPEL, 0.3, &hors);
    for (int e = 0; e < 2; e++)
    {
        tako_etat_t etat = { { 0, 0, 0, 0 }, 0, 0, false };
        uint32_t neuves = tako_bandes(e, numeros[e], fins[e], FIN_L, FIN_H, &etat);
        int allumes = 0;
        for (int i = 0; i < FIN_L * FIN_H; i++)
            allumes += (fins[e][i] & 0xFFFFFF) != 0;
        VERIFIER(neuves == (1u << TAKO_BANDES) - 1, "la première lecture de l'écran %d ne donne pas toutes ses bandes : %06X",
                 e, (unsigned)neuves);
        VERIFIER(allumes > 10000, "l'écran fin %d est presque noir : %d pixels allumés", e, allumes);
        VERIFIER(etat.accent && etat.blanc && !etat.live, "l'état lu avec les bandes : accent %04X, blanc %04X, Live %d",
                 etat.accent, etat.blanc, etat.live);
        VERIFIER(tako_bandes(e, numeros[e], fins[e], FIN_L / 2, FIN_H / 2, &etat) == 0, "des bandes d'une autre définition");
    }
    char projets[1300];
    snprintf(projets, sizeof(projets), "%s/Documents/takotakt/projets", racine);
    VERIFIER(present(projets), "pas de dossier des projets dans les documents de l'app");

    // La session avec le faux Mac : l'iPhone l'invite.
    bool mac = fm_ouvrir();
    VERIFIER(mac, "pas de ports pour le faux Mac");
    if (mac)
    {
        pendant_tirer = fm_pomper;
        console_appeler(ouvrir_session, NULL);
    }

    // START, appuyé comme par la coque (plus court qu'une image) : la démo joue.
    tako_touches(TAKO_START);
    tako_touches(0);
    uint32_t rendues = moteur_trames_sorties(), avant = tirees;
    float fort = tirer(APPEL, 2.0, &hors);
    rendues = moteur_trames_sorties() - rendues;
    VERIFIER(seq_joue(), "START : le séquenceur ne joue pas");
    VERIFIER(fort > 0.01f, "la démo ne s'entend pas : %f au plus fort", fort);
    VERIFIER(hors == 0, "%d trames hors de [-1, 1]", hors);
    VERIFIER(audio_decrochages() == 0, "%u décrochages", (unsigned)audio_decrochages());
    if (mac)
    {
        console_appeler(lire_session, NULL);
        VERIFIER(fm_ok[0] >= 1 && fm_ok[1] >= 1 && session.etat == RTP_CONNECTE,
                 "session : %d OK de contrôle, %d de données, état %d", fm_ok[0], fm_ok[1], session.etat);
        VERIFIER(fm_ck >= 1 && session.synchros >= 1, "session : %d CK 0 reçus, %u synchros faites", fm_ck,
                 (unsigned)session.synchros);
        VERIFIER(fm_midi > 10, "session : %d paquets MIDI reçus par le Mac en 2 s de lecture", fm_midi);
    }
    // Le son rendu suit celui que l'iPhone tire, à l'avance de l'anneau près
    // (sinon la démo jouerait trop vite ou trop lentement).
    int ecart = (int)(rendues - (tirees - avant));
    VERIFIER(ecart > -2048 && ecart < 2048, "%u trames rendues pour %u tirées", (unsigned)rendues,
             (unsigned)(tirees - avant));
    VERIFIER(tako_ecrans(n, haut, bas) != n, "les écrans ne changent plus en lecture");
    // En lecture, les écrans fins changent aussi, et ne donnent que ce qui a
    // changé (une seconde lecture, sitôt après, ne trouve rien ou peu).
    tako_etat_t etat = { { 0, 0, 0, 0 }, 0, 0, false };
    uint32_t neuves = tako_bandes(0, numeros[0], fins[0], FIN_L, FIN_H, &etat);
    VERIFIER(neuves != 0, "l'écran fin du haut ne change pas en lecture");
    neuves = tako_bandes(0, numeros[0], fins[0], FIN_L, FIN_H, &etat);
    VERIFIER(__builtin_popcount(neuves) < TAKO_BANDES / 2, "tout l'écran du haut à refaire d'une lecture à l'autre : %06X", (unsigned)neuves);

    // L'app passe derrière : la coque demande 150 ms d'avance, puis l'écran
    // verrouillé, iOS tire de gros morceaux. Aucun décrochage, l'anneau a
    // pris l'avance (rendues moins tirées : ce qu'il garde de plus) ; l'app
    // revenue devant, les petits appels reviennent et l'avance redescend à
    // celle de la DS.
    uint32_t r0 = moteur_trames_sorties(), t0 = tirees;
    tako_avance(0.15);
    tirer(APPEL, 0.1, &hors);
    tirer(GROS, 1.5, &hors);
    int verrouille = (int)((moteur_trames_sorties() - r0) - (tirees - t0));
    tako_avance(0);
    tirer(APPEL, 5.0, &hors);
    int revenu = (int)((moteur_trames_sorties() - r0) - (tirees - t0));
    VERIFIER(audio_decrochages() == 0, "l'écran verrouillé : %u décrochages", (unsigned)audio_decrochages());
    VERIFIER(verrouille > 3500, "l'écran verrouillé, l'anneau n'a gardé que %d trames de plus", verrouille);
    VERIFIER(revenu > -200 && revenu < 200, "revenu devant, l'anneau garde %d trames de plus", revenu);
    VERIFIER(hors == 0, "%d trames hors de [-1, 1]", hors);

    // Réglages › Écran, touché au stylet : la ligne de l'app, Chercher
    // demandé à la coque ; elle répond qu'une version plus récente est
    // publiée, Installer lui est demandé.
    VERIFIER(toucher_ui(W_ONGLET, PAGE_REGLAGES) && toucher_ui(W_SECTION, SECTION_ECRAN),
             "pas de section Écran dans les Réglages");
    VERIFIER(toucher_ui(W_BOUTON, B_MAJ), "pas de bouton Chercher dans Réglages › Écran");
    VERIFIER(maj_demandes[0] == 1 && maj_vaut(MAJ_RECHERCHE, 215, 0), "Chercher touché : %d recherches demandées",
             maj_demandes[0]);
    tako_maj_trouvee(218);
    tirer(APPEL, 0.15, &hors);
    VERIFIER(toucher_ui(W_BOUTON, B_MAJ) && maj_demandes[1] == 1 && maj_vaut(MAJ_INSTALLATION, 215, 218),
             "Installer touché : %d installations demandées", maj_demandes[1]);

    // Réglages › Lecture : le processeur de l'iPhone, au maximum par défaut
    // (32 voix), pendant que la démo joue ; l'écran va dans les captures.
    VERIFIER(toucher_ui(W_SECTION, SECTION_LECTURE), "pas de section Lecture dans les Réglages");
    int voix = 0;
    console_appeler(voix_du_mode, &voix);
    VERIFIER(voix == NB_VOIX_MAX, "la console de l'iPhone : %d voix au départ", voix);
    static bilan_t ecrans;
    tako_ecrans(0, ecrans.haut, ecrans.bas);
    capture("lecture-maximum", &ecrans);
    VERIFIER(audio_decrochages() == 0, "au maximum, la démo décroche : %u", (unsigned)audio_decrochages());
}

// Le projet rendu en WAV sans l'entendre (source/ds/rendu_projet.c). Deux
// processus en même temps, chacun sa carte. Le premier, sans console ni temps
// réel : ce qui se rend est, à l'échantillon, ce que le moteur joue en direct,
// quoi qu'il se passe entre deux tranches. Le second, dans la vraie console,
// avec le faux Mac : le rendu lancé en pleine lecture, puis la démo rejouée et
// prise à la sortie.

static projet_t rp;             // le projet qu'on rend
#define RENDU_MAX 500000        // trames : quinze secondes
static int16_t rp_direct[2 * RENDU_MAX], rp_relu[2 * RENDU_MAX];

// Relit le WAV du dernier rendu ; rend ses trames (0 : illisible).
static uint32_t rendu_relire(void)
{
    const char *f = rendu_projet_fichier(), *barre = strchr(f, '/');
    char dossier[32], chemin[300];
    if (!barre)
        return 0;
    snprintf(dossier, sizeof(dossier), "%.*s", (int)(barre - f), f);
    wav_lu_t l;
    if (!stockage_chemin(dossier, barre + 1, chemin, sizeof(chemin)) || wav_ouvrir(&l, chemin) != WAV_OK)
        return 0;
    uint32_t n = l.canaux == 2 && l.bits == 16 && l.frequence == SAMPLE_FREQ_PLEINE ? wav_lire(&l, rp_relu, RENDU_MAX) : 0;
    if (n != l.trames || wav_octets(n, 2) != rendu_projet_octets())
        n = 0;
    wav_fermer(&l);
    return n;
}

// Le même en direct : le moteur du début, par morceaux de toutes tailles.
static void rendu_direct(int cible, uint32_t trames)
{
    uint32_t g = 77;
    seq_init(&rp);
    rendu_projet_synthe_neuf();
    seq_solo(cible);
    // Le bloc entamé avant part d'abord.
    int16_t reste[BLOC * 2];
    while (moteur_trames_sorties() % BLOC)
        moteur_rendre(reste, 1);
    rendu_projet_synthe_neuf();
    seq_lecture();
    for (uint32_t t = 0; t < trames;)
    {
        uint32_t n = 1 + hasard_suivant(&g) % 900;
        n = n < trames - t ? n : trames - t;
        moteur_rendre(rp_direct + t * 2, (int)n);
        t += n;
    }
    seq_arret();
}

static uint32_t rendu_ecarts(uint32_t trames, uint32_t *premier)
{
    uint32_t n = 0;
    *premier = 0;
    for (uint32_t i = 0; i < trames; i++)
        if (rp_direct[i * 2] != rp_relu[i * 2] || rp_direct[i * 2 + 1] != rp_relu[i * 2 + 1])
        {
            if (!n++)
                *premier = i;
        }
    return n;
}

static double rendu_fort(uint32_t de, uint32_t a)
{
    int fort = 0;
    for (uint32_t i = de * 2; i < a * 2; i++)
        fort = abs(rp_relu[i]) > fort ? abs(rp_relu[i]) : fort;
    return fort;
}

// Un rendu entier. « derange » : entre deux tranches, le direct joue, reçoit
// du MIDI, change de sons et de projet ; ses trames et sa file MIDI n'avancent
// que des siennes.
static bool rendre_tout(int cible, int mesures, const char *dossier, bool derange)
{
    if (!rendu_projet_lancer(&rp, cible, mesures, dossier))
        return false;
    projet_t garde = rp;
    int part = 0;
    bool monte = true, siennes = true;
    for (int i = 0; rendu_projet_etat() == RENDU_EN_COURS; i++)
    {
        uint32_t t = moteur_trames_sorties();
        midi_horodate_t e;
        while (seq_midi_horodate(&e))
            ;
        rendu_projet_avancer(1 + i % 12);
        // (audio_tache, dans rendu_projet_avancer, remplit l'anneau, que
        // personne ne tire : une fois plein, plus rien.)
        siennes = siennes && (!i || moteur_trames_sorties() == t) && !seq_midi_horodate(&e);
        monte = monte && rendu_projet_part() >= part;
        part = rendu_projet_part();
        if (derange)
        {
            int16_t s[2 * 700];
            const uint8_t on[3] = { 0x90, (uint8_t)(40 + i % 40), 100 };
            seq_midi_recu(on, 3);
            synthe_param(i % NB_PISTES, i % NB_PARAMS, i * 37 % 128);
            synthe_grain_graine((uint32_t)i);
            rp.tempo = (uint16_t)(60 + i % 100);
            rp.batterie.son[i % NB_FUTS][SON_DECLIN] = (uint8_t)(i * 13 % 128);
            seq_appliquer();
            if (i % 7 == 3)
                seq_lecture();
            moteur_rendre(s, 1 + i * 53 % 700);
        }
    }
    VERIFIER(monte && part == 1000, "la part du rendu recule, ou finit à %d", part);
    VERIFIER(siennes, "le rendu fait avancer les trames du direct, ou sa file MIDI");
    if (derange)
    {
        seq_arret();
        rp = garde;
    }
    return rendu_projet_etat() == RENDU_FINI;
}

static void rendu_comparer(const char *quoi, int cible, int mesures, bool derange)
{
    double t0 = maintenant();
    bool ok = rendre_tout(cible, mesures, DOSSIER_RENDUS, derange);
    t0 = maintenant() - t0;
    VERIFIER(ok, "%s : le rendu finit à l'état %d", quoi, rendu_projet_etat());
    uint32_t n = rendu_relire(), premier;
    // Une mesure : 4 × 60 / tempo secondes, à la trame.
    double duree = 240.0 / rp.tempo * mesures * HORLOGE_BUS / TOPS_PAR_TRAME;
    VERIFIER(fabs(n - duree) < 1.5, "%s : %u trames au lieu de %.1f", quoi, n, duree);
    if (n)
        rendu_direct(cible, n);
    uint32_t e = rendu_ecarts(n, &premier);
    VERIFIER(e == 0, "%s : %u trames sur %u ne sont pas celles du direct, dès la %u", quoi, e, n, premier);
    VERIFIER(rendu_fort(0, n) > 1000, "%s : un rendu presque muet", quoi);
    printf("  %s : %u trames, %u écarts (%.1f s de son en %.2f s)\n", quoi, n, e, n / TAKO_FREQ, t0);
}

static void rendu_hors_temps(void)
{
    char maison[1300];
    snprintf(maison, sizeof(maison), "%s/rendu-1", racine);
    mkdir(maison, 0777);
    setenv("HOME", maison, 1);
    horloge_init(NULL);
    synthe_init();
    synthe_processeur(PROC_MAX);
    VERIFIER(stockage_init(), "pas de carte");
    projet_defaut(&rp);
    seq_init(&rp);

    rendu_comparer("la démo, quatre mesures", RENDU_TOUT, 4, false);
    VERIFIER(!strcmp(rendu_projet_fichier(), "rendus/demo.wav"), "le fichier : %s", rendu_projet_fichier());
    rendu_comparer("la démo, le direct qui bouge entre les tranches", RENDU_TOUT, 2, true);
    VERIFIER(!strcmp(rendu_projet_fichier(), "rendus/demo_2.wav"), "le deuxième fichier : %s", rendu_projet_fichier());
    rp.pistes[PISTE_BASSE].muet = 1;
    rendu_comparer("la basse seule, coupée dans le projet", PISTE_BASSE, 1, true);
    VERIFIER(!strcmp(rendu_projet_fichier(), "rendus/demo_basse.wav"), "le fichier de la basse : %s", rendu_projet_fichier());
    rp.pistes[PISTE_BASSE].muet = 0;
    rendu_comparer("la batterie seule", PISTE_BATTERIE, 2, false);

    // Les accords de la scène qu'on entend : la troisième a les siens, et le rendu de deux mesures part d'elle. (Les deux
    // scènes jouent les mêmes pistes : seuls les accords les distinguent.)
    {
        const projet_t garde = rp;
        rp.scenes[0].jouent = rp.scenes[2].jouent = projet_jouent(&rp);
        VERIFIER(projet_detacher(&rp, 2), "la troisième scène n'a pas ses accords");
        for (int i = 0; i < *projet_nb_accords(&rp, 1); i++)
            projet_accords(&rp, 1)[i].fond = (uint8_t)((projet_accords(&rp, 1)[i].fond + 5) % 12);
        seq_scene(0, 1);
        VERIFIER(rendre_tout(RENDU_TOUT, 2, DOSSIER_RENDUS, false), "la première scène : %d", rendu_projet_etat());
        uint32_t nb = rendu_relire(), ou;
        memcpy(rp_direct, rp_relu, sizeof(rp_relu));
        seq_scene(2, 1);
        VERIFIER(rendre_tout(RENDU_TOUT, 2, DOSSIER_RENDUS, false), "la troisième scène : %d", rendu_projet_etat());
        VERIFIER(rendu_relire() == nb && rendu_ecarts(nb, &ou) > nb / 2, "la troisième scène est rendue avec les accords de la première");
        // Le même son qu'un projet où ces accords-là sont ceux du morceau.
        memcpy(rp_direct, rp_relu, sizeof(rp_relu));
        memcpy(rp.accords, projet_accords(&rp, 1), sizeof(rp.accords));
        rp.nb_accords = *projet_nb_accords(&rp, 1);
        seq_scene(0, 1);
        VERIFIER(rendre_tout(RENDU_TOUT, 2, DOSSIER_RENDUS, false) && rendu_relire() == nb && !rendu_ecarts(nb, &ou),
                 "la troisième scène n'est pas rendue avec ses accords");
        rp = garde;
        seq_init(&rp);
    }

    // Tous les hasards : les chances des pas, un arpège au hasard, un LFO au
    // hasard, et un nuage de grains sur un sample.
    for (int i = 0; i < PAS_MAX; i++)
    {
        rp.pistes[PISTE_MELODIE].pas[i].prob = 50;
        rp.batterie.pas[FUT_CHARLEY][i].prob = 60;
    }
    rp.pistes[PISTE_ARPEGE].mode = ARP_HASARD;
    rp.pistes[PISTE_ACCORDS].patch.p[P_LFO_FORME] = 3;
    rp.pistes[PISTE_ACCORDS].patch.p[P_LFO_FILTRE] = 110;
    for (int i = 0; i < SF_N; i++)
        sf_ech[i] = (int16_t)lround(9000 * sin(2 * M_PI * 64 * i / SF_N) * (1 + 0.5 * sin(2 * M_PI * i / SF_N)));
    sample_t e = { .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = 1 };
    e.zones[0] = (sample_zone_t){ .ech = sf_ech, .tete = 0, .boucle = SF_N, .racine = 60, .derniere = 127 };
    synthe_sample(PISTE_ACCORDS, &e);
    grain_prereglage(2, rp.grains[PISTE_ACCORDS]);
    synthe_grain(PISTE_ACCORDS, rp.grains[PISTE_ACCORDS]);
    seq_appliquer();
    rendu_comparer("tous les hasards, un nuage de grains compris", RENDU_TOUT, 4, false);
    memcpy(rp_direct, rp_relu, sizeof(rp_relu));
    VERIFIER(rendre_tout(RENDU_TOUT, 4, DOSSIER_IMPORT, true), "le second rendu : %d", rendu_projet_etat());
    VERIFIER(!strcmp(rendu_projet_fichier(), "import/demo.wav"), "le fichier pour le Lab : %s", rendu_projet_fichier());
    uint32_t n = rendu_relire(), premier, ecarts = rendu_ecarts(n, &premier);
    VERIFIER(n && ecarts == 0, "deux rendus ne sont pas les mêmes : %u écarts sur %u", ecarts, n);
    synthe_sample(PISTE_ACCORDS, NULL);

    // Le morceau : trois scènes, la batterie une mesure, rien pendant deux,
    // la batterie encore une, puis ce qui résonne. À 240 BPM, sans écho.
    projet_defaut(&rp);
    rp.tempo = 240;
    rp.echo_niveau = 0;
    rp.echo_retour = 0;
    rp.nb_scenes = 3;
    scene_nouvelle(&rp.scenes[0], 1, 0xF0);
    scene_nouvelle(&rp.scenes[1], 2, 0);
    scene_nouvelle(&rp.scenes[2], 3, 0xF0);
    rp.scenes[0].cycle = rp.scenes[2].cycle = 1;
    rp.scenes[1].cycle = 2;
    seq_init(&rp);
    VERIFIER(rendre_tout(RENDU_TOUT, RENDU_MORCEAU, DOSSIER_RENDUS, false), "le morceau : %d", rendu_projet_etat());
    n = rendu_relire();
    const uint32_t mesure = (uint32_t)TAKO_FREQ;    // une seconde
    VERIFIER(n > 4 * mesure && n < 12 * mesure, "le morceau : %u trames", n);
    VERIFIER(rendu_fort(0, mesure) > 3000, "la première scène ne s'entend pas");
    VERIFIER(rendu_fort(2 * mesure, 3 * mesure - 8) < 40, "la deuxième scène n'est pas muette : %.0f",
             rendu_fort(2 * mesure, 3 * mesure - 8));
    VERIFIER(rendu_fort(3 * mesure, 3 * mesure + 700) > 3000, "la troisième scène n'est pas à sa mesure");
    // (Au bout, ce que le passe-haut de la sortie laisse : le direct s'y coupe aussi.)
    VERIFIER(rendu_fort(n - 40, n) < 100, "le morceau est coupé avant le silence : %.0f", rendu_fort(n - 40, n));

    // Un écho qui ne finit pas : douze secondes au plus, en fondu.
    rp.echo_niveau = rp.echo_retour = 127;
    rp.batterie.echo[FUT_KICK] = rp.batterie.echo[FUT_CAISSE] = 127;
    rp.nb_scenes = 1;
    seq_init(&rp);
    VERIFIER(rendre_tout(RENDU_TOUT, RENDU_MORCEAU, DOSSIER_RENDUS, false), "un long écho : %d", rendu_projet_etat());
    n = rendu_relire();
    VERIFIER(n <= mesure + TRAMES_MS(12000) + 2 * BLOC && rendu_fort(n - 40, n) < 300, "un long écho : %u trames, %.0f au bout",
             n, rendu_fort(n - 40, n));

    // Annulé, un sample changé, une carte qui refuse : rien ne reste, et le
    // suivant repart.
    char chemin[300];
    VERIFIER(rendu_projet_lancer(&rp, RENDU_TOUT, 4, DOSSIER_IMPORT) && !rendu_projet_lancer(&rp, 0, 1, DOSSIER_IMPORT),
             "deux rendus à la fois");
    rendu_projet_avancer(5);
    VERIFIER(stockage_chemin(DOSSIER_IMPORT, "demo_2.wav", chemin, sizeof(chemin)) && present(chemin), "le fichier n'est pas là");
    rendu_projet_annuler();
    VERIFIER(rendu_projet_etat() == RENDU_ANNULE && !present(chemin) && !rendu_projet_avancer(5), "annulé : état %d, le fichier %s",
             rendu_projet_etat(), present(chemin) ? "reste" : "effacé");
    VERIFIER(rendu_projet_lancer(&rp, RENDU_TOUT, 4, DOSSIER_IMPORT), "ne repart pas après une annulation");
    rendu_projet_avancer(5);
    uint32_t version = samples_version();
    samples_oublier();
    rendu_projet_avancer(5);
    VERIFIER(samples_version() == version ? rendu_projet_en_cours() : rendu_projet_etat() == RENDU_SAMPLE && !present(chemin),
             "les samples oubliés : état %d", rendu_projet_etat());
    rendu_projet_annuler();
    VERIFIER(!rendu_projet_lancer(&rp, RENDU_TOUT, 1, "../ailleurs") && rendu_projet_etat() == RENDU_CARTE,
             "un dossier refusé : état %d", rendu_projet_etat());
    VERIFIER(!rendu_projet_lancer(&rp, NB_PISTES + 1, 1, DOSSIER_IMPORT) && !rendu_projet_lancer(&rp, 0, -1, DOSSIER_IMPORT),
             "une cible ou des mesures hors bornes : acceptées");
}

// Dans la console : le rendu avance par appels depuis un autre fil, comme il
// le fera à chaque image.

typedef struct
{
    bool ok, joue;
    int64_t avance;             // l'heure de la trame qui se calcule, moins maintenant (0,1 ms)
    int voix;
} rendu_vu_t;

static atomic_bool rendu_va;

static void rendu_voir(void *p)
{
    rendu_vu_t *v = p;
    v->joue = seq_joue();
    v->avance = (int64_t)audio_heure_trame(moteur_trames_sorties()) - (int64_t)horloge_100us();
    v->voix = synthe_voix_permises();
}

static int rendu_mesures;

static void rendu_partir(void *p)
{
    projet_defaut(&rp);
    ((rendu_vu_t *)p)->ok = rendu_projet_lancer(&rp, RENDU_TOUT, rendu_mesures, DOSSIER_RENDUS);
}

static void rendu_image(void *rien)
{
    (void)rien;
    atomic_store(&rendu_va, rendu_projet_avancer(10));
}

static void *rendu_fil(void *rien)
{
    (void)rien;
    do
    {
        console_appeler(rendu_image, NULL);
        usleep(6000);
    }
    while (atomic_load(&rendu_va));
    return NULL;
}

// La lecture du début ; à sa première note (la session ouverte, elle vient
// 62 ms après), le synthé est mis comme au début d'un rendu.
static void rendu_premiere(int quoi, int a, int b, int c)
{
    (void)a;
    (void)b;
    (void)c;
    if (quoi != ESPION_ON && quoi != ESPION_FRAPPE)
        return;
    synthe_espion = NULL;
    rendu_projet_synthe_neuf();
}

static void rendu_taire(void *rien)
{
    (void)rien;
    rendu_projet_synthe_neuf();
}

static void rendu_arreter(void *rien)
{
    (void)rien;
    seq_arret();
}

static void rendu_rejouer(void *rien)
{
    (void)rien;
    synthe_espion = rendu_premiere;
    seq_lecture();
}

static void rendu_en_console(void)
{
    char maison[1300];
    snprintf(maison, sizeof(maison), "%s/rendu-2", racine);
    mkdir(maison, 0777);
    setenv("HOME", maison, 1);
    reseau_essai(0, 0, true);
    tako_latence(0.01);
    tako_demarrer();
    // (Au processeur normal, comme les consoles de l'ensemble : l'essai compte le temps réel.)
    console_appeler(processeur_normal, NULL);
    int hors = 0;
    tirer(APPEL, 0.5, &hors);
    VERIFIER(fm_ouvrir(), "pas de ports pour le faux Mac");
    pendant_tirer = fm_pomper;
    console_appeler(ouvrir_session, NULL);
    tako_touches(TAKO_START);
    tako_touches(0);
    float fort = tirer(APPEL, 1.0, &hors);
    rendu_vu_t avant, apres;
    console_appeler(rendu_voir, &avant);
    VERIFIER(avant.joue && fort > 0.01f, "la démo ne joue pas avant le rendu");

    // En pleine lecture, le morceau entier (deux minutes et vingt secondes de
    // son) : elle s'arrête, l'iPhone se tait, le rendu avance.
    rendu_vu_t v;
    rendu_mesures = RENDU_MORCEAU;
    console_appeler(rendu_partir, &v);
    VERIFIER(v.ok, "le rendu ne part pas : %d", rendu_projet_etat());
    atomic_store(&rendu_va, true);
    uint32_t trames = moteur_trames_sorties(), sorties = tirees;
    pthread_t fil;
    pthread_create(&fil, NULL, rendu_fil, NULL);
    double t0 = maintenant();
    tirer(APPEL, 0.2, &hors);
    float silence = 0;
    int muets = 0;
    while (atomic_load(&rendu_va) && maintenant() - t0 < 60)
    {
        // (Le rendu fini, ce qui résonnait encore de la lecture revient.)
        float f = tirer(APPEL, 0.05, &hors);
        if (atomic_load(&rendu_va))
        {
            silence = fmaxf(silence, f);
            muets++;
        }
    }
    pthread_join(fil, NULL);
    t0 = maintenant() - t0;
    const uint32_t morceau = rendu_projet_trames();
    tirer(APPEL, 0.2, &hors);       // l'anneau, plus plein pendant le rendu, redescend
    int ecart = (int)((moteur_trames_sorties() - trames) - (tirees - sorties));
    console_appeler(rendu_voir, &apres);
    VERIFIER(rendu_projet_etat() == RENDU_FINI, "le rendu finit à l'état %d", rendu_projet_etat());
    VERIFIER(morceau > (uint32_t)(72 * 240 / 124.0 * TAKO_FREQ), "le morceau : %u trames", morceau);
    VERIFIER(silence == 0 && muets > 3, "l'iPhone ne se tait pas pendant le rendu : %f (%d fois)", silence, muets);
    VERIFIER(!apres.joue, "la lecture continue après le rendu");
    VERIFIER(audio_decrochages() == 0, "pendant le rendu : %u décrochages", (unsigned)audio_decrochages());
    VERIFIER(ecart > -2048 && ecart < 2048, "pendant le rendu : %d trames de plus que tirées", ecart);
    VERIFIER(llabs(apres.avance - avant.avance) < 250, "l'heure des trames a bougé de %.1f ms",
             (apres.avance - avant.avance) / 10.0);

    // Quatre mesures, puis la démo rejouée, prise à la sortie : ce que dit le
    // fichier. Une machine chargée fait décrocher ce qui joue au temps réel :
    // trois prises au plus, une seule sans décrochage suffit (un défaut du
    // rendu se verrait aux trois).
    rendu_mesures = 4;
    console_appeler(rendu_partir, &v);
    VERIFIER(v.ok, "le second rendu ne part pas : %d", rendu_projet_etat());
    pthread_create(&fil, NULL, rendu_fil, NULL);
    do
        tirer(APPEL, 0.1, &hors);
    while (rendu_projet_etat() == RENDU_EN_COURS);
    pthread_join(fil, NULL);
    const int paquets = fm_midi;
    const uint32_t n = rendu_relire();
    uint32_t e = 0, premier = 0, sautes = 0;
    bool tient = false;
    for (int essai = 0; essai < 3; essai++)
    {
        console_appeler(rendu_taire, NULL);
        tirer(APPEL, 0.2, &hors);
        VERIFIER(tirer(APPEL, 0.1, &hors) == 0, "du bruit avant la lecture");
        sautes = audio_decrochages();
        prise_son = rp_direct;
        prise_max = RENDU_MAX;
        prise_trames = 0;
        console_appeler(rendu_rejouer, NULL);
        tirer(APPEL, n / TAKO_FREQ + 0.5, &hors);
        prise_son = NULL;
        sautes = audio_decrochages() - sautes;
        console_appeler(rendu_voir, &apres);
        // La première trame qui sonne, de part et d'autre.
        uint32_t a = 0, b = 0;
        while (a < prise_trames && !rp_direct[a * 2] && !rp_direct[a * 2 + 1])
            a++;
        while (b < n && !rp_relu[b * 2] && !rp_relu[b * 2 + 1])
            b++;
        tient = a >= b && a - b + n <= prise_trames;
        if (tient)
            memmove(rp_direct, rp_direct + (a - b) * 2, (size_t)n * 4);
        e = rendu_ecarts(n, &premier);
        if (!sautes)
            break;
        printf("  (la prise %d a décroché : la machine est chargée)\n", essai + 1);
        console_appeler(rendu_arreter, NULL);
    }
    VERIFIER(tient, "la démo rejouée ne tient pas dans la prise : %u trames", prise_trames);
    VERIFIER(n > 200000 && e == 0, "la démo rejouée : %u trames sur %u ne sont pas celles du fichier, dès la %u (%d voix permises)", e, n,
             premier, apres.voix);
    VERIFIER(apres.joue && sautes == 0 && hors == 0, "la lecture repartie : %u décrochages, %d trames hors de [-1, 1]", sautes, hors);
    console_appeler(lire_session, NULL);
    VERIFIER(session.etat == RTP_CONNECTE && fm_ck >= 2 && fm_midi - paquets > 40, "la session : état %d, %d synchros, %d paquets MIDI",
             session.etat, fm_ck, fm_midi - paquets);
    VERIFIER(llabs(apres.avance - avant.avance) < 250, "l'heure des trames, la lecture repartie : %.1f ms",
             (apres.avance - avant.avance) / 10.0);
    printf("  dans la console : %.1f s de son rendues en %.2f s, puis %u trames rejouées, %u écarts, %u décrochages\n", morceau / TAKO_FREQ, t0, n,
           e, sautes);
}

static void essai_rendu(void)
{
    titre("le projet rendu en WAV sans l'entendre : le même son qu'en direct, à l'échantillon");
    vider(racine);
    mkdir(racine, 0777);
    fflush(stdout);
    static void (*const PARTIES[2])(void) = { rendu_hors_temps, rendu_en_console };
    pid_t pid[2];
    int fd[2];
    for (int k = 0; k < 2; k++)
    {
        int p[2];
        if (pipe(p) != 0)
        {
            VERIFIER(false, "pas de tube");
            return;
        }
        pid[k] = fork();
        if (pid[k] == 0)
        {
            close(p[0]);
            essais = echecs = 0;
            PARTIES[k]();
            fflush(stdout);
            const int bilan_rendu[2] = { essais, echecs };
            ecrire_tout(p[1], bilan_rendu, sizeof(bilan_rendu));
            _exit(0);
        }
        close(p[1]);
        fd[k] = p[0];
    }
    for (int k = 0; k < 2; k++)
    {
        int b[2] = { 0, 0 }, statut = 0;
        bool lu = lire_tout(fd[k], b, sizeof(b));
        close(fd[k]);
        waitpid(pid[k], &statut, 0);
        essais += b[0];
        echecs += b[1];
        VERIFIER(lu && WIFEXITED(statut) && WEXITSTATUS(statut) == 0, "l'essai %d du rendu s'est arrêté avant la fin (%d)", k + 1,
                 statut);
    }
}

// ./iphone chef [secondes] : pas un essai, un chef sur le Mac pour essayer
// l'app (dans le simulateur, l'adresse du chef est 127.0.0.1 ; sur l'iPhone,
// celle du Mac) en miroir ou en membre. Il mène par la box (port 5008) et
// lance la démo dès qu'il a un membre ; muet (son son n'est pas joué).
static int chef_seul(double secondes)
{
    strcat(racine, "/iphone-chef");
    vider(racine);
    mkdir(racine, 0777);
    setenv("HOME", racine, 1);
    reseau_essai(0, PORT_ENSEMBLE, true);
    tako_latence(0.01);
    tako_demarrer();
    int hors = 0;
    tirer(APPEL, 0.5, &hors);
    console_appeler(mener, NULL);
    printf("Chef par la box, port %d : %s\n", PORT_ENSEMBLE, bilan.ok ? "il mène" : "la prise refuse");
    fflush(stdout);
    if (!bilan.ok)
        return 1;
    double fin = maintenant() + secondes;
    bool parti = false;
    while (maintenant() < fin)
    {
        tirer(APPEL, 0.5, &hors);
        console_appeler(capter, NULL);
        if (!parti && bilan.membres > 0)
        {
            parti = true;
            printf("Un membre est là : la démo part.\n");
            fflush(stdout);
            tako_touches(TAKO_START);
            tako_touches(0);
        }
    }
    vider(racine);
    rmdir(racine);
    return 0;
}

int main(int argc, char **argv)
{
    if (!getcwd(racine, sizeof(racine) - 32))
        return 1;
    if (argc > 1 && !strcmp(argv[1], "chef"))
        return chef_seul(argc > 2 ? atof(argv[2]) : 60);
    // ./iphone sample : seulement les mesures du lecteur fin des samples.
    if (argc > 1 && !strcmp(argv[1], "sample"))
    {
        essai_sample_fin();
        printf("%d essais, %d échecs\n", essais, echecs);
        return echecs ? 1 : 0;
    }
    strcat(racine, "/iphone-essai");
    // ./iphone rendu : seulement le projet rendu en WAV.
    if (argc > 1 && !strcmp(argv[1], "rendu"))
    {
        essai_rendu();
        printf("%d essais, %d échecs\n", essais, echecs);
        vider(racine);
        rmdir(racine);
        return echecs ? 1 : 0;
    }
    // ./iphone atelier : seulement l'envoi à TakoTakt Atelier.
    if (argc > 1 && !strcmp(argv[1], "atelier"))
    {
        essai_vers_atelier();
        printf("%d essais, %d échecs\n", essais, echecs);
        vider(racine);
        rmdir(racine);
        return echecs ? 1 : 0;
    }
    essai_entrees();
    essai_rendu();
    // Les trois consoles de l'ensemble partent d'ici, avant que ce processus
    // n'ait des fils à lui.
    essai_ensemble();
    essai_vers_atelier();
    essai_maj();
    essai_coque();
    essai_maximum();
    essai_sample_fin();
    essai_console();
    printf("%d essais, %d échecs\n", essais, echecs);
    vider(racine);
    rmdir(racine);
    return echecs ? 1 : 0;
}
