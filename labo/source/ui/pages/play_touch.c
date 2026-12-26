// TakoTakt Lab : un CLOUD sous le stylet (fiche T19). Planche : Cloud-Touch.
//
// Un carré : en travers, la place où naissent les grains ; vers le haut, des
// grains plus longs. Par-dessus les réglages, sans y toucher (moteur/jeu_cloud.c).
// FREEZE garde l'endroit quand le stylet se lève ; sans lui, tout revient. La
// prise dessinée au bas du carré situe la place. Sur la DS, qui ne calcule pas
// les grains, le stylet fait jouer la prise d'un trait, et la page le dit.
//
// Aux touches : A, FREEZE ; la croix tenue est un stylet (lâchée, il se lève) ;
// START lâche la note de la page, sinon lance la phrase.
//
// Sa page de SYNTH : synth_cloud.c.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/grain.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/cloud.h"

#define PAD_X 8
#define PAD_Y 28
#define PAD_L 240
#define PAD_H 104
#define ONDE_AXE 120                // la prise, au bas du carré
#define ONDE_DEMI 10
#define BOUTON_Y 138
#define BOUTON_H 18
#define BANDE 64
#define PAS_CROIX 3                 // les points par image du stylet de la croix

#define TRACE 5                     // les places d'avant, pour la traînée
#define TRACE_TOUS 4                // une toutes les tant d'images

enum { B_GELER };

static struct
{
    bool stylet, croix;             // le stylet sur le carré, la croix qui le remplace
    int x, y;                       // le point, en pixels de l'écran
    int16_t trace[TRACE][2];
    int nb_trace, images;
    bool traine;                    // la traînée reste (elle s'efface au lâcher sans FREEZE)
} X;

// La colonne d'une place (0 à 127, sur la prise) et la ligne d'une taille.
static int colonne(int place)
{
    return cloud_colonne(PAD_X, PAD_L, place);
}

static int ligne(int taille)
{
    return PAD_Y + PAD_H - 1 - (taille * (PAD_H - 1) + 63) / 127;
}

static int place_de(int x)
{
    return (borner(x - PAD_X, 0, PAD_L - 1) * 127 + (PAD_L - 1) / 2) / (PAD_L - 1);
}

static int taille_de(int y)
{
    return (borner(PAD_Y + PAD_H - 1 - y, 0, PAD_H - 1) * 127 + (PAD_H - 1) / 2) / (PAD_H - 1);
}

// Le point et la taille qu'on montre : ce que tient le stylet, sinon les réglages.
static bool point(int *x, int *y, int *place, int *taille)
{
    const jeu_cloud_t e = jeu_cloud_etat();
    const bool tenu = e.tenu;
    *place = tenu ? cloud_place_absolue(e.place) : cloud_forme().place;
    *taille = tenu ? e.taille : son_valeur(R_CLOUD_SIZE);
    *x = X.stylet || X.croix ? borner(X.x, PAD_X, PAD_X + PAD_L - 1) : colonne(*place);
    *y = X.stylet || X.croix ? borner(X.y, PAD_Y, PAD_Y + PAD_H - 1) : ligne(*taille);
    return tenu;
}

static void toucher_au_point(int x, int y)
{
    X.x = x;
    X.y = y;
    jeu_cloud_toucher(cloud_place_reglee(place_de(x)), taille_de(y));
}

static void lever(void)
{
    if (X.stylet || X.croix)
        jeu_cloud_lever();
    X.stylet = X.croix = false;
    if (!jeu_cloud_etat().tenu)
    {
        X.traine = false;
        X.nb_trace = 0;
    }
}

static void poser(int x, int y)
{
    X.x = x;
    X.y = y;
    X.nb_trace = 0;
    X.traine = true;
}

static void dire(void)
{
    int x, y, place, taille;
    point(&x, &y, &place, &taille);
    char valeur[16], unite[24];
    const int dms = grain_taille_dms(taille) % 100000;
    snprintf(valeur, sizeof(valeur), "%d %%", (place * 100 + 63) / 127);
    if (dms < 100)
        snprintf(unite, sizeof(unite), "%d.%d ms", dms / 10, dms % 10);
    else
        snprintf(unite, sizeof(unite), "%d ms", (dms + 5) / 10);
    haut_dire("TOUCH", valeur, unite, "Across: the place.", "Up: longer grains.", "FREEZE holds the spot.",
              place * 1000 / 127);
}

static void tache(void)
{
    cloud_mesurer();
    // Le stylet levé sans que la page l'ait su (la carte du son, un autre écran).
    if (X.stylet && !k_stylet())
        lever();
    if (X.stylet || X.croix)
        toucher_au_point(X.x, X.y);
    if (++X.images % TRACE_TOUS == 0 && (X.stylet || X.croix))
    {
        memmove(&X.trace[1], &X.trace[0], sizeof(X.trace) - sizeof(X.trace[0]));
        X.trace[0][0] = (int16_t)X.x;
        X.trace[0][1] = (int16_t)X.y;
        if (X.nb_trace < TRACE)
            X.nb_trace++;
    }
    if (!jeu_cloud_etat().tenu && !X.stylet && !X.croix)
    {
        X.traine = false;
        X.nb_trace = 0;
    }
    if (!feuille_ouverte())
        dire();
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_SURFACE)
    {
        if (s->phase == STYLET_LEVE)
        {
            lever();
            return;
        }
        if (s->phase == STYLET_POSE)
        {
            if (X.croix)
                lever();
            poser(s->x, s->y);
            X.stylet = true;
        }
        if (X.stylet)
            toucher_au_point(s->x, s->y);
    }
    else if (k_appui(s, CIBLE_BOUTON, B_GELER))
    {
        jeu_cloud_geler(!jeu_cloud_etat().gele);
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    uint32_t prises = KEY_A | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT;
    if (appuyees & KEY_A)
        jeu_cloud_geler(!jeu_cloud_etat().gele);
    const int dx = !!(tenues & KEY_RIGHT) - !!(tenues & KEY_LEFT);
    const int dy = !!(tenues & KEY_DOWN) - !!(tenues & KEY_UP);
    if (!X.stylet)
    {
        if (dx || dy)
        {
            if (!X.croix)
            {
                // Le stylet de la croix se pose là où l'on est.
                int x, y, place, taille;
                point(&x, &y, &place, &taille);
                poser(x, y);
                X.croix = true;
            }
            toucher_au_point(borner(X.x + dx * PAS_CROIX, PAD_X, PAD_X + PAD_L - 1),
                             borner(X.y + dy * PAS_CROIX, PAD_Y, PAD_Y + PAD_H - 1));
        }
        else if (X.croix)
        {
            lever();
        }
    }
    if ((appuyees & KEY_START) && jeu_cloud_etat().note)
    {
        jeu_cloud_taire();
        prises |= KEY_START;
    }
    return prises;
}

// ---------------------------------------------------------------------------
// Le dessin

static void marque(int x, int y, bool tenu)
{
    d_arrondi(x - 7, y - 7, 15, 15, 7, tenu ? K_BLANC : K_SECOND);
    d_arrondi(x - 5, y - 5, 11, 11, 5, K_NOIR);
    d_arrondi(x - 2, y - 2, 5, 5, 2, tenu ? K_BLANC : K_SECOND);
}

static void carre(int x, int y, bool tenu)
{
    k_cible(CIBLE_SURFACE, 0, PAD_X, PAD_Y, PAD_L, PAD_H);
    uint32_t g = sig(sig(sig(0x544F5543u, cloud_serie()), (uint32_t)(x * 256 + y)), tenu * 2u + labo_est_forte());
    for (int k = 0; X.traine && k < X.nb_trace; k++)
        g = sig(g, (uint32_t)(X.trace[k][0] * 256 + X.trace[k][1]));
    for (int b = 0; b < LARGEUR / BANDE; b++)
    {
        const int x0 = b * BANDE;
        if (!k_zone(K_CLE(10 + b), sig(g, (uint32_t)b)))
            continue;
        const decoupe_t d = d_clip_lire();
        d_clip_et(x0, PAGE_Y, BANDE, BOUTON_Y - 2 - PAGE_Y);
        k_effacer(x0, PAGE_Y, BANDE, BOUTON_Y - 2 - PAGE_Y);
        d_cadre(PAD_X, PAD_Y, PAD_L, PAD_H, 3, K_MARQUE);
        const uint8_t *traits = cloud_traits();
        d_rect(PAD_X + 2, ONDE_AXE, PAD_L - 4, 1, K_FILET);
        for (int i = 0; i < CLOUD_TRAITS; i++)
        {
            const int v = (traits[i] * ONDE_DEMI + 127) / 255;
            if (v)
                d_rect(PAD_X + 2 + i * (PAD_L - 4) / CLOUD_TRAITS, ONDE_AXE - v, 1, 2 * v + 1, K_MARQUE);
        }
        k_texte(13, 33, F_CAP, K_SECOND, "LONG GRAINS");
        k_texte(13, 99, F_CAP, K_SECOND, "SHORT");
        k_texte_droite(243, 99, F_CAP, K_SECOND, "PLACE");
        if (!labo_est_forte())
            k_texte_droite(243, 33, F_CAP, K_SECOND, "THE DS PLAYS IT STRAIGHT");
        k_tirets(x, PAD_Y + 1, x, PAD_Y + PAD_H - 2, 2, 5, K_FILET);
        k_tirets(PAD_X + 1, y, PAD_X + PAD_L - 2, y, 2, 5, K_FILET);
        for (int k = 1; X.traine && k < X.nb_trace; k++)
            d_rect(X.trace[k][0] - 1, X.trace[k][1] - 1, 3, 3, K_SECOND);
        marque(x, y, tenu);
        d_clip_remettre(d);
    }
}

static void bouton(void)
{
    const bool gele = jeu_cloud_etat().gele;
    k_bouton(B_GELER, PAD_X, BOUTON_Y, 60, BOUTON_H, "FREEZE", gele ? BOUTON_PLEIN : BOUTON_CONTOUR);
    if (k_zone(K_CLE(20), gele + 1u))
    {
        k_effacer(76, BOUTON_Y, LARGEUR - 76, BOUTON_H);
        k_texte_droite(MARGE + LARGE, BOUTON_Y + 5, F_CAP, K_SECOND,
                       gele ? "ON: IT STAYS WHEN YOU LIFT" : "OFF: LIFT AND IT COMES BACK");
    }
}

static void dessiner(void)
{
    int x, y, place, taille;
    const bool tenu = point(&x, &y, &place, &taille);
    carre(x, y, tenu);
    bouton();
}

static void ouvrir(void)
{
    X.stylet = X.croix = false;
    X.traine = false;
    X.nb_trace = 0;
    X.images = 0;
    cloud_mesurer();
}

static void fermer(void)
{
    X.stylet = X.croix = false;
    X.traine = false;
    X.nb_trace = 0;
    jeu_cloud_quitter();
}

static const page_t PAGE_ =
{
    .nom = "play_touch",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "TOUCH",
    .source = POUR(TYPE_CLOUD),
    .module = MODULE_AUCUN,
    .vue = "cloud",
    .quoi = { "The cloud under your", "stylus: across, place;", "up, longer grains." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
