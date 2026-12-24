// TakoTakt DS sur l'iPhone : la console sans la DS.
//
// La boucle de source/main.c tourne dans un fil à elle, réveillé chaque
// milliseconde comme par TIMER1, avec une image toutes les 16,7 ms comme au
// retour vertical. La fausse libnds des essais (essais/hote/nds.h) y est
// vraie : les touches et le stylet viennent de la coque Swift, la mémoire
// vidéo lui est copiée à chaque image. La carte est le dossier Documents de
// l'app : takotakt/projets/, comme sur la carte SD.

#include <pthread.h>
#include <pthread/qos.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include <fat.h>
#include <nds.h>

#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/dessin.h"
#include "../../source/ds/plateforme.h"
#include "../../source/ds/ui.h"
#include "Pont.h"
#include "console.h"

_Static_assert(TAKO_A == KEY_A && TAKO_B == KEY_B && TAKO_SELECT == KEY_SELECT && TAKO_START == KEY_START &&
               TAKO_DROITE == KEY_RIGHT && TAKO_GAUCHE == KEY_LEFT && TAKO_HAUT == KEY_UP &&
               TAKO_BAS == KEY_DOWN && TAKO_R == KEY_R && TAKO_L == KEY_L && TAKO_X == KEY_X &&
               TAKO_Y == KEY_Y, "les touches de Pont.h sont celles de nds.h");

// Une image de la DS : 263 lignes de 2 130 tops du bus (59,83 images par seconde).
#define TOPS_IMAGE 560190u

// Touches et stylet : écrits par la coque (fil principal), lus une fois par
// image par la boucle. « Appuyées » garde ce qui a été appuyé depuis la
// dernière image, pour qu'un appui plus court qu'une image compte.

static _Atomic uint32_t e_tenues, e_appuyees;
static _Atomic uint32_t e_stylet;       // bit 31 : appuyé ; x << 8 | y
static _Atomic uint32_t e_appuis;       // les appuis du stylet, comptés

void tako_touches(uint32_t tenues)
{
    uint32_t avant = atomic_exchange(&e_tenues, tenues);
    atomic_fetch_or(&e_appuyees, tenues & ~avant);
}

void tako_stylet(bool appuye, int x, int y)
{
    x = x < 0 ? 0 : (x > LARGEUR - 1 ? LARGEUR - 1 : x);
    y = y < 0 ? 0 : (y > HAUTEUR - 1 ? HAUTEUR - 1 : y);
    uint32_t v = (appuye ? 1u << 31 : 0) | (uint32_t)x << 8 | (uint32_t)y;
    uint32_t avant = atomic_exchange(&e_stylet, v);
    if (appuye && !(avant >> 31))
        atomic_fetch_add(&e_appuis, 1);
}

static u32 tenues, avant, appuyees, lachees, repetees;
static int stylet_x, stylet_y;

void console_entrees(void)
{
    static uint32_t appuis_vus;
    uint32_t t = atomic_load(&e_tenues) | atomic_exchange(&e_appuyees, 0);
    uint32_t s = atomic_load(&e_stylet), n = atomic_load(&e_appuis);
    if ((s >> 31) || n != appuis_vus)
        t |= KEY_TOUCH;
    appuis_vus = n;
    stylet_x = (int)((s >> 8) & 0xFF);
    stylet_y = (int)(s & 0xFF);
    tenues = t;
}

// Comme libnds : une touche tenue se répète après « délai » images, puis
// toutes les « cadence » images (keysDownRepeat).
static u8 delai = 60, cadence = 30, compte = 60;

void scanKeys(void)
{
    appuyees = tenues & ~avant;
    lachees = avant & ~tenues;
    if (delai)
    {
        if (tenues != avant)
        {
            compte = delai;
            repetees = appuyees;
        }
        if (--compte == 0)
        {
            compte = cadence;
            repetees = tenues;
        }
    }
    avant = tenues;
}

u32 keysDown(void) { return appuyees; }
u32 keysUp(void) { return lachees; }
u32 keysHeld(void) { return tenues; }

u32 keysDownRepeat(void)
{
    u32 r = repetees;
    repetees = 0;
    return r;
}

void keysSetRepeat(u8 d, u8 c)
{
    delai = d;
    cadence = c;
    compte = d;
}

void touchRead(touchPosition *t)
{
    memset(t, 0, sizeof(*t));
    t->px = (u16)stylet_x;
    t->py = (u16)stylet_y;
}

// Vidéo : les deux fonds en couleurs 16 bits (dessin.c y copie ses images).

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

// Les écrans pour la coque, en RGBA : refaits après chaque copie à l'écran
// (dessin_envoyer), numérotés quand ils changent.

static pthread_mutex_t verrou_ecrans = PTHREAD_MUTEX_INITIALIZER;
static uint32_t ecrans[2][LARGEUR * HAUTEUR], neufs[2][LARGEUR * HAUTEUR];
static uint32_t numero_ecrans;

static uint32_t rgba(u16 c)
{
    if (!(c & 0x8000))
        return 0xFF000000u;     // transparent : le fond noir
    uint32_t r = c & 31, g = (c >> 5) & 31, b = (c >> 10) & 31;
    r = r << 3 | r >> 2;
    g = g << 3 | g >> 2;
    b = b << 3 | b >> 2;
    return 0xFF000000u | b << 16 | g << 8 | r;
}

static void ecrans_publier(void)
{
    for (int e = 0; e < 2; e++)
        for (int i = 0; i < LARGEUR * HAUTEUR; i++)
            neufs[e][i] = rgba(vram[e][i]);
    if (!memcmp(neufs, ecrans, sizeof(ecrans)))
        return;
    pthread_mutex_lock(&verrou_ecrans);
    memcpy(ecrans, neufs, sizeof(ecrans));
    numero_ecrans++;
    pthread_mutex_unlock(&verrou_ecrans);
}

uint32_t tako_ecrans(uint32_t vue, uint32_t *haut, uint32_t *bas)
{
    pthread_mutex_lock(&verrou_ecrans);
    uint32_t n = numero_ecrans;
    if (n != vue)
    {
        memcpy(haut, ecrans[HAUT], sizeof(ecrans[HAUT]));
        memcpy(bas, ecrans[BAS], sizeof(ecrans[BAS]));
    }
    pthread_mutex_unlock(&verrou_ecrans);
    return n;
}

// La carte : le dossier Documents de l'app, où l'on va une fois pour toutes
// (son chemin dépasserait ceux de stockage.c).

bool fatInitDefault(void)
{
    const char *maison = getenv("HOME");
    char documents[1024];
    if (!maison)
        return false;
    int n = snprintf(documents, sizeof(documents), "%s/Documents", maison);
    if (n <= 0 || (size_t)n >= sizeof(documents))
        return false;
    mkdir(documents, 0777);
    return chdir(documents) == 0;
}

const char *fatGetDefaultDrive(void)
{
    return "";
}

// Ce qu'un autre fil fait faire à la boucle (console_appeler) : un appel à la
// fois, fait entre deux tours.

static pthread_mutex_t verrou_appel = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t appel_fait = PTHREAD_COND_INITIALIZER;
static void (*appel_f)(void *);
static void *appel_arg;
static uint32_t appels_demandes, appels_faits;

void console_appeler(void (*f)(void *), void *arg)
{
    pthread_mutex_lock(&verrou_appel);
    while (appel_f)
        pthread_cond_wait(&appel_fait, &verrou_appel);
    appel_f = f;
    appel_arg = arg;
    uint32_t n = ++appels_demandes;
    while (appels_faits != n)
        pthread_cond_wait(&appel_fait, &verrou_appel);
    pthread_mutex_unlock(&verrou_appel);
}

static void appels_faire(void)
{
    pthread_mutex_lock(&verrou_appel);
    if (appel_f)
    {
        appel_f(appel_arg);
        appel_f = NULL;
        appels_faits = appels_demandes;
        pthread_cond_broadcast(&appel_fait);
    }
    pthread_mutex_unlock(&verrou_appel);
}

// La boucle, comme source/main.c.

static projet_t projet;
static config_t config;
static uint32_t reseau_pendant;     // le temps du réseau pendant le dessin, en tops

// Pendant le dessin : remplir le son, au plus toutes les 2 ms.
static void son_si_besoin(void)
{
    static uint32_t dernier;
    uint32_t t = horloge_tops();
    if (t - dernier >= horloge_frequence() / 500)
    {
        dernier = t;
        audio_tache();
        uint32_t t0 = horloge_tops();
        reseau_envoyer_midi();
        uint32_t d = horloge_tops() - t0;
        charge_ajouter(CHARGE_RESEAU, d);
        reseau_pendant += d;
    }
}

static void *boucle(void *rien)
{
    (void)rien;
    horloge_init(NULL);
    dessin_init();
    synthe_init();

    config_defaut(&config);
    projet_defaut(&projet);
    // L'iPhone n'a pas de radio à épargner, et son Wi-Fi est déjà là : au
    // premier lancement, le Wi-Fi est réglé et ne se met pas en veille.
    bool reglee = false;
    if (stockage_init())
    {
        reglee = config_lire(&config);
        if (config.fichier[0] && !stockage_charger(config.fichier, &projet))
            config.fichier[0] = 0;  // effacé, ou illisible : on repart de la démo
    }
    if (!reglee)
    {
        config.wifi = 1;
        config.wifi_fixe = 1;
    }
    // L'ensemble ne passe que par la box : l'iPhone n'a pas le sans-fil local.
    config.ens_box = 1;
    synthe_casque((casque_t)config.sortie_jack);
    seq_init(&projet);
    ensemble_init(&projet);
    stockage_vivant = true;     // l'app Fichiers peut y poser des sons
    ui_init(&projet, &config);
    audio_init();
    // La session du Mac, si elle était ouverte à l'arrêt (la DS la rouvre en
    // sortant de la veille ; l'iPhone, lui, est connecté dès le départ).
    if (config.automatique)
        reseau_demarrer(&config);

    ui_entre_deux = son_si_besoin;
    dessin_pause = son_si_besoin;
    synthe_attente = son_si_besoin;

    uint64_t ms = horloge_tops64(), image = ms + TOPS_IMAGE;
    uint32_t numero = 0;
    for (;;)
    {
        // Le temps passé à attendre est le temps libre. Après un long arrêt
        // (l'app suspendue), on repart d'ici plutôt que de rattraper.
        uint64_t t0 = horloge_tops64();
        ms += HORLOGE_BUS / 1000;
        if (t0 > ms + HORLOGE_BUS / 10)
            ms = t0;
        uint64_t reveil = ms < image ? ms : image;
        if (reveil > t0)
            horloge_dormir(reveil);
        charge_ajouter(CHARGE_LIBRE, (uint32_t)(horloge_tops64() - t0));
        audio_tache();

        uint32_t r0 = horloge_tops();
        reseau_tache();
        charge_ajouter(CHARGE_RESEAU, horloge_tops() - r0);
        appels_faire();

        uint64_t t = horloge_tops64();
        if (t >= image)
        {
            image += TOPS_IMAGE;
            if (t >= image)
                image = t + TOPS_IMAGE;     // des images sautées
            uint32_t d0 = horloge_tops();
            uint32_t s0 = audio_tops_son(), rp0 = reseau_pendant;
            dessin_envoyer();
            ecrans_publier();
            console_entrees();
            ui_tache();
            // Un écran sur deux à chaque image, comme sur la DS.
            ui_dessiner(numero++ & 1);
            charge_ajouter(CHARGE_ECRAN, horloge_tops() - d0 - (audio_tops_son() - s0) - (reseau_pendant - rp0));
            audio_tache();
        }
    }
    return NULL;
}

void tako_demarrer(void)
{
    static bool lance;
    if (lance)
        return;
    lance = true;
    pthread_attr_t a;
    pthread_attr_init(&a);
    pthread_attr_set_qos_class_np(&a, QOS_CLASS_USER_INTERACTIVE, 0);
    pthread_t fil;
    pthread_create(&fil, &a, boucle, NULL);
    pthread_attr_destroy(&a);
}
