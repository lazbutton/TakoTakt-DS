// TakoTakt DS sur la 3DS : la boucle de source/main.c.
//
// Comme pour l'iPhone (ios/), le code de la DS (source/coeur, stockage.c) et
// son interface (pieuvre/source) sont compilés tels quels sur la fausse libnds des essais
// (essais/hote/), rendue vraie ici ; les écrans passent par pixels.c (ios/). Le matériel est dans materiel.c, le son
// dans son.c, le réseau est celui de l'iPhone (des prises UDP ordinaires).

#include <stdio.h>
#include <string.h>

#include <fat.h>
#include <nds.h>

#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../pieuvre/source/ui/dessin.h"
#include "../../source/ds/plateforme.h"
#include "../../source/ds/ui.h"
#include "console.h"

// Touches et stylet, lus une fois par image.

static u32 tenues, avant, appuyees, lachees, repetees;
static int stylet_x, stylet_y;
static u8 delai = 60, cadence = 30, compte = 60;

void scanKeys(void)
{
    tenues = materiel_touches(&stylet_x, &stylet_y);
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

// Vidéo : ce que pixels.c copie « à l'écran » reste ici ; materiel.c en
// agrandit les rangs changés.

static u16 vram[2][LARGEUR * 256];

void videoSetMode(u32 mode) { (void)mode; }
void videoSetModeSub(u32 mode) { (void)mode; }
void vramSetBankA(int r) { (void)r; }
void vramSetBankC(int r) { (void)r; }
void lcdMainOnTop(void) {}
int bgInit(int c, int t, int s, int m, int g) { (void)c; (void)t; (void)s; (void)m; (void)g; return 0; }
int bgInitSub(int c, int t, int s, int m, int g) { (void)c; (void)t; (void)s; (void)m; (void)g; return 4; }
u16 *bgGetGfxPtr(int id) { return vram[id >= 4]; }
void DC_FlushRange(const void *p, size_t n) { (void)p; (void)n; }

void dmaCopyWords(int canal, const void *src, void *dst, size_t n)
{
    (void)canal;
    memcpy(dst, src, n);
    size_t debut = (size_t)((u16 *)dst - vram[0]);
    int e = debut >= LARGEUR * 256;
    int y0 = (int)((debut - (e ? LARGEUR * 256 : 0)) / LARGEUR);
    materiel_sale(e, y0, y0 + (int)(n / (LARGEUR * 2)) - 1);
}

bool fatInitDefault(void) { return true; }
const char *fatGetDefaultDrive(void) { return materiel_carte(); }

// La mise à jour de l'app est à l'iPhone (plateforme.h).

void maj_lire(maj_t *m)
{
    memset(m, 0, sizeof(*m));
    m->etat = MAJ_ABSENTE;
}

void maj_chercher(void) {}
void maj_installer(void) {}

// La 3DS n'a pas de coque non plus (plateforme.h) : rien ne se passe.
bool coque_demander(int quoi, const char *fichier)
{
    (void)quoi;
    (void)fichier;
    return false;
}

#ifdef MESURE
// outils/trois_ds.sh MESURE=1 : la démo dix secondes à chaque réglage du
// processeur, du plus fort au plus léger (le garde-fou ne rend les voix qu'une
// à une) ; la charge de chacun va dans takotakt/mesure.txt, puis l'app se ferme.
static bool mesurer(void)
{
    static const char *const NOMS[NB_PROCS] = { "", "léger", "normal", "max" };
    static int proc = NB_PROCS, somme[NB_CHARGES], n, pire, moins_de_voix;
    static uint32_t debut, vue, decr;
    static FILE *f;
    uint32_t ms = horloge_ms();
    if (proc == NB_PROCS || ms - debut >= 10000)
    {
        char nom[64];
        snprintf(nom, sizeof(nom), "%stakotakt/mesure.txt", materiel_carte());
        if (!f && !(f = fopen(nom, "w")))
            return false;
        if (proc == NB_PROCS)
            fprintf(f, "%s, son %s\n", materiel_nouvelle() ? "New 3DS" : "3DS", son_present() ? "par le DSP" : "absent");
        else
            fprintf(f, "%s : son %d %%, écran %d %%, réseau %d %%, libre %d %% ; au pire %d %% ; "
                    "%d voix permises au moins, %lu décrochages\n", NOMS[proc], somme[CHARGE_SON] / n,
                    somme[CHARGE_ECRAN] / n, somme[CHARGE_RESEAU] / n, somme[CHARGE_LIBRE] / n, pire, moins_de_voix,
                    (unsigned long)(audio_decrochages() - decr));
        if (--proc == PROC_DEFAUT)
        {
            fclose(f);
            return false;
        }
        synthe_processeur(proc);
        if (!seq_joue())
            seq_lecture();
        debut = vue = ms;
        memset(somme, 0, sizeof(somme));
        n = pire = 0;
        moins_de_voix = NB_VOIX_MAX;
        decr = audio_decrochages();
    }
    // Deux lectures par seconde, celles de charge_fenetre.
    if (ms - vue >= 500)
    {
        vue = ms;
        for (int i = 0; i < NB_CHARGES; i++)
            somme[i] += charge(i);
        pire = charge_totale() > pire ? charge_totale() : pire;
        moins_de_voix = synthe_voix_permises() < moins_de_voix ? synthe_voix_permises() : moins_de_voix;
        n++;
    }
    return true;
}
#endif

// La boucle

static projet_t projet;
static config_t config;
static uint32_t reseau_pendant;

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

int main(void)
{
    materiel_init();
    horloge_init(NULL);
    dessin_init();
    synthe_init();

    config_defaut(&config);
    projet_defaut(&projet);
    bool reglee = false;
    if (stockage_init())
    {
        reglee = config_lire(&config);
        if (config.fichier[0] && !stockage_charger(config.fichier, &projet))
            config.fichier[0] = 0;
    }
    if (!reglee)
    {
        // Le Wi-Fi est celui de la console, déjà connecté : pas de veille. Le
        // processeur au maximum est pour les New 3DS ; les autres modèles
        // partent au normal, et peuvent l'essayer.
        config.wifi = 1;
        config.wifi_fixe = 1;
        if (!materiel_nouvelle())
            config.processeur = PROC_NORMAL;
    }
    // Le sans-fil local de la 3DS ne parle pas à celui de la DS : par la box.
    config.ens_box = 1;
    synthe_casque((casque_t)config.sortie_jack);
    seq_init(&projet);
    ensemble_init(&projet);
    ui_init(&projet, &config);
    audio_init();
    if (config.automatique)
        reseau_demarrer(&config);
    if (!son_present())
        ui_message("Pas de son : il manque dspfirm.cdc");

    ui_entre_deux = son_si_besoin;
    dessin_pause = son_si_besoin;
    synthe_attente = son_si_besoin;

    const uint64_t milliseconde = HORLOGE_BUS / 1000;
    uint32_t image = materiel_images(), numero = 0;
    uint64_t ms = horloge_tops64();
    for (;;)
    {
        uint64_t t0 = horloge_tops64();
        ms += milliseconde;
        if (t0 > ms + HORLOGE_BUS / 10)
            ms = t0;
        if (ms > t0)
            materiel_dormir(ms - t0);
        charge_ajouter(CHARGE_LIBRE, (uint32_t)(horloge_tops64() - t0));
        audio_tache();

        uint32_t r0 = horloge_tops();
        reseau_tache();
        charge_ajouter(CHARGE_RESEAU, horloge_tops() - r0);

        if (materiel_images() != image)
        {
            // Le menu HOME arrête l'app ici, le temps qu'il est devant.
            uint64_t h0 = horloge_tops64();
            if (!materiel_tourner())
                break;
            if (horloge_tops64() - h0 > HORLOGE_BUS / 10)
                son_reprise();
            image = materiel_images();

            uint32_t d0 = horloge_tops();
            uint32_t s0 = audio_tops_son(), rp0 = reseau_pendant;
            dessin_envoyer();
            for (int e = 0; e < 2; e++)
            {
                materiel_montrer(e, vram[e]);
                son_si_besoin();
            }
            ui_tache();
            ui_dessiner(numero++ & 1);      // un écran sur deux, comme sur la DS
            charge_ajouter(CHARGE_ECRAN, horloge_tops() - d0 - (audio_tops_son() - s0) - (reseau_pendant - rp0));
            audio_tache();
#ifdef MESURE
            if (!mesurer())
                break;
#endif
        }
    }
    // Quitté par le menu HOME : prévenir le Mac et l'ensemble.
    ensemble_quitter();
    reseau_couper();
    materiel_fin();
    return 0;
}
