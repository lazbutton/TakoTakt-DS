// TakoTakt Lab, essais : le banc (voir banc.h).

#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "ds/carte.h"
#include "faux_ds.h"
#include "modele/phrase.h"
#include "moteur/rendu_sample.h"

int banc_essais, banc_echecs;
char banc_contexte[96];
static int images;

void banc_titre(const char *t)
{
    printf("[lab] %s\n", t);
    snprintf(banc_contexte, sizeof(banc_contexte), "%s", t);
}

int banc_bilan(const char *programme)
{
    printf("[%s] %d vérifications, %d images, %d échec%s\n", programme, banc_essais, images, banc_echecs,
           banc_echecs > 1 ? "s" : "");
    return banc_echecs ? 1 : 0;
}

int banc_au_stylet;

int banc_images(void)
{
    return images;
}

void banc_capture(const char *planche)
{
    char chemin[160];
    mkdir("captures", 0755);
    snprintf(chemin, sizeof(chemin), "captures/%s.png", planche);
    png_ecrire(chemin, dessin_image(HAUT), dessin_image(BAS), 2);
}

// Les invariants des écrans
static uint16_t copie[HAUTEUR * LARGEUR];
static int ecarts_signales;

static void verifier_ecrans(void)
{
    for (int e = 0; e < 2; e++)
    {
        // La mémoire vidéo a reçu tout ce qui a été dessiné.
        const uint16_t *v = faux_vram(e), *t = dessin_image(e);
        int diff_vram = 0;
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
            diff_vram += v[i] != t[i];
        // Le dessin par morceaux égale un dessin complet.
        memcpy(copie, t, sizeof(copie));
        zones_oublier(e);
        ui_dessiner(e);
        int diff = 0, x0 = 999, y0 = 999, x1 = -1, y1 = -1;
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
        {
            if (copie[i] != t[i])
            {
                diff++;
                int x = i % LARGEUR, y = i / LARGEUR;
                x0 = x < x0 ? x : x0;
                y0 = y < y0 ? y : y0;
                x1 = x > x1 ? x : x1;
                y1 = y > y1 ? y : y1;
            }
        }
        if ((diff || diff_vram) && ecarts_signales < 6)
        {
            ecarts_signales++;
            char nom[96];
            snprintf(nom, sizeof(nom), "ECHEC-%d-%s-complet", ecarts_signales, e ? "bas" : "haut");
            banc_capture(nom);
            snprintf(nom, sizeof(nom), "captures/ECHEC-%d-%s-morceaux.png", ecarts_signales, e ? "bas" : "haut");
            png_ecrire(nom, e ? dessin_image(HAUT) : copie, e ? copie : dessin_image(BAS), 2);
        }
        VERIFIER(diff == 0, "écran %s, page %s : %d pixels diffèrent d'un dessin complet (x %d-%d, y %d-%d), image %d",
                 e ? "du bas" : "du haut", ui_essai_page(), diff, x0, x1, y0, y1, images);
        VERIFIER(diff_vram == 0, "écran %s : %d pixels pas envoyés à la mémoire vidéo, image %d",
                 e ? "du bas" : "du haut", diff_vram, images);
        dessin_envoyer();
    }
}

static void verifier_cibles(void)
{
    int n = kit_nb_cibles();
    for (int i = 0; i < n; i++)
    {
        int g, id, x, y, l, h;
        kit_cible_n(i, &g, &id, &x, &y, &l, &h);
        VERIFIER(l >= CIBLE_MIN_L && h >= CIBLE_MIN_H, "page %s : la cible %d/%d fait %d × %d, sous %d × %d",
                 ui_essai_page(), g, id, l, h, CIBLE_MIN_L, CIBLE_MIN_H);
        VERIFIER(x >= 0 && y >= 0 && x + l <= LARGEUR && y + h <= HAUTEUR, "page %s : la cible %d/%d sort de l'écran (%d, %d, %d × %d)",
                 ui_essai_page(), g, id, x, y, l, h);
        if (g == CIBLE_POIGNEE || g == CIBLE_SURFACE)
            continue;
        for (int j = i + 1; j < n; j++)
        {
            int g2, id2, x2, y2, l2, h2;
            kit_cible_n(j, &g2, &id2, &x2, &y2, &l2, &h2);
            if (g2 == CIBLE_POIGNEE || g2 == CIBLE_SURFACE)
                continue;
            bool dessus = x < x2 + l2 && x2 < x + l && y < y2 + h2 && y2 < y + h;
            VERIFIER(!dessus, "page %s : les cibles %d/%d (%d, %d, %d × %d) et %d/%d (%d, %d, %d × %d) se recouvrent",
                     ui_essai_page(), g, id, x, y, l, h, g2, id2, x2, y2, l2, h2);
        }
    }
}

static uint32_t tenues;

void banc_image(uint32_t touches, bool stylet, int x, int y)
{
    static int16_t son_[2 * 600];
    tenues = touches;
    banc_au_stylet += stylet;
    faux_entrees(touches, stylet, x, y);
    labo_rendre(son_, 546);
    faux_temps(16667);
    ui_tache();
    ui_dessiner(HAUT);
    ui_dessiner(BAS);
    dessin_envoyer();
    images++;
    verifier_ecrans();
    verifier_cibles();
}

void banc_attendre(int n)
{
    for (int i = 0; i < n; i++)
        banc_image(0, false, 0, 0);
}

void banc_touche(uint32_t k)
{
    banc_image(k, false, 0, 0);
    banc_image(0, false, 0, 0);
}

void banc_tenir(uint32_t k, int n)
{
    for (int i = 0; i < n; i++)
        banc_image(k, false, 0, 0);
}

void banc_stylet(int x, int y)
{
    banc_image(0, true, x, y);
    banc_image(0, true, x, y);
    banc_image(0, false, x, y);
}

void banc_glisser(int x0, int y0, int x1, int y1)
{
    banc_image(0, true, x0, y0);
    for (int k = 1; k <= 8; k++)
        banc_image(0, true, x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8);
    banc_image(0, false, x1, y1);
}

static int pose_x, pose_y;

void banc_poser(int x, int y)
{
    pose_x = x;
    pose_y = y;
    banc_image(tenues, true, x, y);
}

void banc_lever(void)
{
    banc_image(tenues, false, pose_x, pose_y);
}

bool banc_presente(int genre, int id)
{
    int x, y;
    return kit_centre(genre, id, &x, &y);
}

bool banc_toucher(int genre, int id)
{
    int x, y;
    if (!kit_centre(genre, id, &x, &y))
    {
        VERIFIER(0, "page %s : la cible %d/%d n'est pas à l'écran", ui_essai_page(), genre, id);
        return false;
    }
    banc_stylet(x, y);
    return true;
}

bool banc_ouvrir(const char *nom)
{
    banc_attendre(1);           // le socle suit d'abord le son qui vient de changer (une prise gardée)
    bool ok = page_ouvrir(nom);
    banc_attendre(2);
    return ok && !strcmp(ui_essai_page(), nom);
}

void banc_prise(int centiemes)
{
    son_t s = *son();
    snprintf(s.nom, NOM_MAX, "Take 1");
    s.source = SOURCE_PRISE;
    s.prise_trames = (uint32_t)centiemes * FREQ_16K / 100u;
    son_borner(&s);
    son_charger(&s, "Take 1 kept");
    banc_attendre(2);
}

void banc_demarrer(void)
{
    faux_entrees(0, false, 0, 0);
    scanKeys();
    scanKeys();
    faux_carte(true);
    labo_init();
    labo_muet(false);
    rendu_oublier();
    phrase_arreter();
    phrase_essai(false);
    carte_init();
    son_demarrer();
    dessin_init();
    kit_init();
    ui_init();
    banc_attendre(2);
}

// Les essais de pages

#define ESSAIS_MAX 64
static struct
{
    const char *nom;
    void (*essai)(void);
} inscrits[ESSAIS_MAX];
static int nb_inscrits;

void banc_inscrire(const char *nom, void (*essai)(void))
{
    if (nb_inscrits < ESSAIS_MAX)
    {
        inscrits[nb_inscrits].nom = nom;
        inscrits[nb_inscrits].essai = essai;
        nb_inscrits++;
    }
}

static int par_nom(const void *a, const void *b)
{
    return strcmp(*(const char *const *)a, *(const char *const *)b);
}

void banc_essais_des_pages(void)
{
    qsort(inscrits, (size_t)nb_inscrits, sizeof(inscrits[0]), par_nom);
    for (int i = 0; i < nb_inscrits; i++)
        inscrits[i].essai();
}
