// TakoTakt DS : essais de la version 3DS sur le Mac (make -C essais).
//
// 3ds/source/ sans libctru : agrandir.c, son.c et console.c, sur un matériel
// d'essai (materiel.h) dont le temps n'avance que quand la console dort.
// L'agrandissement d'abord (un aplat reste un aplat, un rang refait seul vaut
// l'image refaite entière, l'orientation des écrans de la 3DS). Puis la
// console entière, une vingtaine de secondes : la démo lancée avec START, le
// son joué sans trou, l'heure de ses trames, un retour du menu HOME, un arrêt
// de la boucle, les écrans agrandis égaux à ceux de la DS, la fermeture. La
// même chose sans DSP : tout avance, sans son. Les écrans vont dans
// essais/captures/3ds-*.png.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <unistd.h>

#include <nds.h>

#include "../3ds/source/agrandir.h"
#include "../3ds/source/console.h"
#include "../source/coeur/sequenceur.h"
#include "../pieuvre/source/ui/dessin.h"
#include "../source/ds/plateforme.h"
#include "faux_ds.h"

int console_main(void);         // le main de 3ds/source/console.c

#define RVB5(r, v, b) ((uint16_t)(0x8000 | (r) | (v) << 5 | (b) << 10))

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

// Agrandissement

static uint16_t image[LARGEUR * HAUTEUR], entiere[GRAND_L * GRAND_H], morceaux[GRAND_L * GRAND_H];

// Le pixel (x, y) d'un écran de la 3DS, y vers le bas.
static uint16_t pixel(const uint16_t *s, int x, int y)
{
    return s[x * GRAND_H + GRAND_H - 1 - y];
}

static uint16_t en565(uint16_t c)
{
    int r = c & 31, g = (c >> 5) & 31, b = (c >> 10) & 31;
    int g6 = g * 2;
    return (uint16_t)(r << 11 | (g6 | g6 >> 5) << 5 | b);
}

static void essai_agrandir(void)
{
    printf("[3ds] l'image agrandie de 5/4\n");
    // Un aplat de chaque couleur reste cette couleur.
    int faux = 0;
    for (int c = 0; c < 0x8000; c += 37)
    {
        for (int i = 0; i < LARGEUR * 4; i++)
            image[i] = (uint16_t)(0x8000 | c);
        agrandir(image, 0, 3, entiere);
        for (int y = 0; y < 5; y++)
            for (int x = 0; x < GRAND_L; x++)
                faux += pixel(entiere, x, y) != en565((uint16_t)c);
    }
    VERIFIER(!faux, "%d pixels d'un aplat ont changé de couleur", faux);

    // Les quatre coins à leur place : ni miroir, ni quart de tour.
    memset(image, 0, sizeof(image));
    image[0] = RVB5(31, 0, 0);
    image[LARGEUR - 1] = RVB5(0, 31, 0);
    image[(HAUTEUR - 1) * LARGEUR] = RVB5(0, 0, 31);
    image[HAUTEUR * LARGEUR - 1] = RVB5(31, 31, 31);
    agrandir(image, 0, HAUTEUR - 1, entiere);
    VERIFIER(pixel(entiere, 0, 0) == 0xF800 && pixel(entiere, 319, 0) == 0x07E0 && pixel(entiere, 0, 239) == 0x001F
             && pixel(entiere, 319, 239) == 0xFFFF, "les coins ne sont pas à leur place");

    // Refaire les rangs changés vaut refaire l'image.
    uint32_t h = 1234;
    for (int i = 0; i < LARGEUR * HAUTEUR; i++)
        image[i] = (uint16_t)(0x8000 | hasard_suivant(&h));
    agrandir(image, 0, HAUTEUR - 1, morceaux);
    for (int n = 0; n < 200; n++)
    {
        int y0 = (int)(hasard_suivant(&h) % HAUTEUR), y1 = y0 + (int)(hasard_suivant(&h) % (uint32_t)(HAUTEUR - y0));
        for (int i = y0 * LARGEUR; i < (y1 + 1) * LARGEUR; i++)
            image[i] = (uint16_t)(0x8000 | hasard_suivant(&h));
        agrandir(image, y0, y1, morceaux);
    }
    agrandir(image, 0, HAUTEUR - 1, entiere);
    VERIFIER(!memcmp(entiere, morceaux, sizeof(entiere)), "les rangs refaits seuls diffèrent de l'image entière");

    // Le stylet couvre toute l'image, sans en sortir.
    VERIFIER(stylet_ds(0) == 0 && stylet_ds(319) == LARGEUR - 1 && stylet_ds(239) == HAUTEUR - 1,
             "le stylet : %d, %d, %d", stylet_ds(0), stylet_ds(319), stylet_ds(239));
}

// Le matériel d'essai

#define TOPS_IMAGE 560190u
#define TOPS_MORCEAU (SON_TRAMES * 1024u)

static uint64_t t_tops;
static bool dsp;
static int16_t tampons[SON_TAMPONS][SON_TRAMES * 2];
static bool fini[SON_TAMPONS];
static int file[SON_TAMPONS], nb_file;
static uint64_t dsp_fin;            // l'heure où finit le morceau en tête
static uint64_t dsp_repos;          // le DSP arrêté jusque là (le menu HOME)
static uint64_t joues;              // les morceaux joués
static double energie;
static uint32_t touches_d;
static uint32_t tour;               // les images de la boucle
static uint16_t ecrans[2][GRAND_L * GRAND_H];
static int sale0[2] = { 999, 999 }, sale1[2] = { -1, -1 };
static char carte[600];
static const uint16_t *images_ds[2];    // les écrans de la DS, tels que la console les donne

static void avancer(uint64_t jusqu)
{
    while (nb_file && dsp_fin <= jusqu)
    {
        int i = file[0];
        fini[i] = true;
        joues++;
        for (int k = 0; k < SON_TRAMES * 2; k++)
            energie += (double)tampons[i][k] * tampons[i][k];
        memmove(file, file + 1, sizeof(file[0]) * (size_t)--nb_file);
        dsp_fin += TOPS_MORCEAU;
    }
    t_tops = jusqu;
}

void materiel_init(void) {}
void materiel_fin(void) {}
bool materiel_nouvelle(void) { return true; }
uint32_t materiel_hasard(void) { return 0x12345678; }
const char *materiel_carte(void) { return carte; }
uint64_t materiel_tops(void) { return t_tops; }
void materiel_dormir(uint64_t tops) { avancer(t_tops + tops); }
uint32_t materiel_images(void) { return (uint32_t)(t_tops / TOPS_IMAGE); }
uint32_t materiel_adresse(void) { return 0; }

uint32_t materiel_touches(int *x, int *y)
{
    *x = *y = 0;
    return touches_d;
}

void materiel_sale(int e, int y0, int y1)
{
    VERIFIER(e >= 0 && e < 2 && y0 >= 0 && y1 < HAUTEUR && y0 <= y1, "rangs %d à %d de l'écran %d", y0, y1, e);
    sale0[e] = y0 < sale0[e] ? y0 : sale0[e];
    sale1[e] = y1 > sale1[e] ? y1 : sale1[e];
}

void materiel_montrer(int e, const uint16_t *im)
{
    images_ds[e] = im;
    if (sale0[e] > sale1[e])
        return;
    agrandir(im, sale0[e], sale1[e], ecrans[e]);
    sale0[e] = 999;
    sale1[e] = -1;
    // Tous les rangs changés ont été dits : l'écran vaut l'image agrandie.
    static uint16_t tout[GRAND_L * GRAND_H];
    agrandir(im, 0, HAUTEUR - 1, tout);
    VERIFIER(!memcmp(tout, ecrans[e], sizeof(tout)), "écran %d : des rangs changés manquent, tour %u", e, tour);
}

bool materiel_son_init(void) { return dsp; }
int16_t *materiel_son_tampon(int i) { return tampons[i]; }

void materiel_son_jouer(int i)
{
    if (!dsp)
        return;
    VERIFIER(nb_file < SON_TAMPONS, "un morceau de trop pour le DSP");
    fini[i] = false;
    if (!nb_file)
        dsp_fin = (t_tops > dsp_repos ? t_tops : dsp_repos) + TOPS_MORCEAU;
    file[nb_file++] = i;
}

bool materiel_son_fini(int i) { return fini[i]; }

// L'écart entre l'heure annoncée de la prochaine trame à partir et la vraie
// (en µs, le retard de la sortie compris : deux morceaux).
static int ecart_heure(void)
{
    uint64_t vraie = dsp_fin;       // la trame qui suit le morceau en tête
    uint32_t trame = moteur_trames_sorties() - (uint32_t)(nb_file - 1) * SON_TRAMES;
    int64_t d = (int64_t)audio_tops_trame(trame) - (int64_t)vraie - 2 * (int64_t)TOPS_MORCEAU;
    return (int)(d * 1000000 / (int64_t)HORLOGE_BUS);
}

// Une fois par image : le scénario.
bool materiel_tourner(void)
{
    static uint32_t decr;
    static uint64_t joues_avant;
    tour++;
    touches_d = tour >= 60 && tour < 65 ? KEY_START : 0;
    if (tour == 50)
        VERIFIER(!audio_decrochages(), "%u décrochages au départ", audio_decrochages());
    if (tour == 120)
        VERIFIER(seq_joue(), "START n'a pas lancé la démo");
    if (tour == 600)
    {
        png_ecrire(dsp ? "captures/3ds-demo.png" : "captures/3ds-sans-dsp.png", images_ds[HAUT],
                   images_ds[BAS], 2);
        VERIFIER(!audio_decrochages(), "%u décrochages en jouant", audio_decrochages());
        if (dsp)
        {
            VERIFIER(energie / ((double)joues * SON_TRAMES * 2) > 10000, "la démo ne s'entend pas");
            int e = ecart_heure();
            VERIFIER(e >= 0 && e < 1100, "l'heure des trames : %d µs d'écart", e);
        }
        // Le menu HOME, dix secondes : le DSP s'arrête, ses morceaux attendent.
        uint64_t d = 10ull * HORLOGE_BUS;
        if (nb_file)
            dsp_fin += d;
        t_tops += d;
        decr = audio_decrochages();
    }
    if (tour == 700)
    {
        VERIFIER(audio_decrochages() == decr, "un décrochage au retour du menu HOME");
        if (dsp)
        {
            int e = ecart_heure();
            VERIFIER(e >= 0 && e < 1100, "après le menu HOME : %d µs d'écart", e);
        }
        // La boucle arrêtée 80 ms : l'avance du son se vide, puis repart.
        avancer(t_tops + 80 * (HORLOGE_BUS / 1000));
        joues_avant = joues;
    }
    if (tour == 800)
    {
        VERIFIER(audio_decrochages() == decr + 1, "80 ms d'arrêt : %u décrochages", audio_decrochages() - decr);
        if (dsp)
        {
            int e = ecart_heure();
            VERIFIER(e >= 0 && e < 1100, "après un trou : %d µs d'écart", e);
            VERIFIER(joues > joues_avant + 300, "le son n'est pas reparti (%llu morceaux)",
                     (unsigned long long)(joues - joues_avant));
        }
        // Le tempo : la lecture avance au rythme de l'horloge, avec ou sans DSP.
        double s = (double)moteur_trames_sorties() * 1024 / HORLOGE_BUS, v = (double)t_tops / HORLOGE_BUS - 10;
        VERIFIER(s > v - 0.1 && s < v + 0.1, "%.2f s de son calculées en %.2f s", s, v);
    }
    return tour < 820;
}

static int passer(bool avec_dsp)
{
    fflush(stdout);
    pid_t p = fork();
    if (p == 0)
    {
        printf("[3ds] la console %s\n", avec_dsp ? "entière" : "sans DSP (pas de dspfirm.cdc)");
        echecs = essais = 0;
        dsp = avec_dsp;
        char d[512];
        if (!getcwd(d, sizeof(d)))
            exit(1);
        snprintf(carte, sizeof(carte), "trois-ds-essai/%s/", avec_dsp ? "dsp" : "sans");
        mkdir("trois-ds-essai", 0777);
        mkdir(carte, 0777);
        VERIFIER(console_main() == 0, "la console n'a pas fini proprement");
        VERIFIER(tour == 820, "fermée au tour %u", tour);
        printf("  %d vérifications, %d échecs\n", essais, echecs);
        fflush(stdout);
        _exit(echecs ? 1 : 0);
    }
    int s = 1;
    waitpid(p, &s, 0);
    return s == 0 ? 0 : 1;
}

int main(void)
{
    mkdir("captures", 0777);
    essai_agrandir();
    int total = echecs + passer(true) + passer(false);
    printf(total ? "3ds : ÉCHEC\n" : "3ds : 0 échec\n");
    return total ? 1 : 0;
}
