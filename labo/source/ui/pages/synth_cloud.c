// TakoTakt Lab : la page synth_cloud (fiche T19), où un CLOUD puise ses grains et
// comment. Planche : Cloud-Page.
//
// Le graphe : la prise, la fenêtre où le nuage puise (ses deux carrés creux, en
// haut : la tirer d'un côté l'élargit des deux), la place (son trait et son carré
// plein, en bas ; le stylet sur la prise la pose), et les grains, dessinés. Sur
// la DS, qui ne calcule pas les grains, la page le dit une fois.
//
// Les cases règlent le nuage de la page REC › GRAIN, dont les autres réglages
// restent dans le tour ; PRESET, WINDOW et DRIFT : modele/cuire_cloud.h.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/cloud.h"
#include "ui/vues/mesure.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_CLOUD_PRESET, R_CLOUD_POSITION, R_CLOUD_WINDOW,
    R_CLOUD_SIZE, R_CLOUD_DENSITY, R_CLOUD_SPRAY_POS, R_CLOUD_DRIFT,
};
enum { CASE_PLACE = 2, CASE_WINDOW = 3 };
enum { C_DE, C_A, C_PLACE };        // les carrés

#define SURF_Y 44                   // la prise : le stylet y pose la place
#define SURF_H 36
#define FIN_Y 88                    // le bas des tirets
#define PLACE_Y 91                  // le carré de la place, et sa cible au-dessus des cases
#define GRAPHE_BAS (CASES_Y - 2)    // ce que le graphe efface : le cadre d'une case commence là
#define PLACE_CIBLE_Y (CASES_Y - CIBLE_MIN_H / 2)
#define BANDE 64

// Où le graphe se pose : un peu plus bas sur la DS, sous son mot.
typedef struct
{
    int barre;                      // la barre de la fenêtre
    int tirets;                     // le haut de ses tirets et de la place
    int onde_y, onde_h;
} geometrie_t;

static struct
{
    cloud_forme_t forme;
    int centre;                     // la tête du nuage qui sonne
    int images;
    int prise;                      // ce qu'on tire : la valeur au posé
    bool dit;                       // l'écran du haut lit ce que dit la page
} U;

static geometrie_t geometrie(void)
{
    return labo_est_forte() ? (geometrie_t){ 31, 28, 37, 48 } : (geometrie_t){ 40, 38, 44, 40 };
}

static int colonne(int v)
{
    return cloud_colonne(GRAPHE_X, GRAPHE_L, v);
}

// La fenêtre montrée, en pour cent de la prise.
static int largeur(void)
{
    return ((U.forme.a - U.forme.de) * 100 + 63) / 127;
}

static void relever(void)
{
    cloud_mesurer();
    U.forme = cloud_forme();
}

static void dessiner(void)
{
    const geometrie_t m = geometrie();
    const int gauche = colonne(U.forme.de), droite = colonne(U.forme.a), place = colonne(U.forme.place);
    const int n = borner(U.forme.par_seconde * 3 / 4, 4, 40);
    uint32_t g = sig(sig(sig(0x434C4F55u, cloud_serie()), (uint32_t)(U.forme.de * 65536 + U.forme.a)),
                     (uint32_t)(U.forme.place * 65536 + n));
    g = sig(sig(g, (uint32_t)(U.forme.taille * 256 + U.forme.ecart)), (uint32_t)(U.centre < 0 ? 0 : U.centre / 273 + 1));
    g = sig(sig(sig(sig(g, k_tenu(CIBLE_POIGNEE, C_DE)), k_tenu(CIBLE_POIGNEE, C_A)), k_tenu(CIBLE_POIGNEE, C_PLACE)),
            (uint32_t)m.barre);
    for (int b = 0; b < LARGEUR / BANDE; b++)
    {
        const int x0 = b * BANDE, x1 = x0 + BANDE;
        if (!k_zone(K_CLE(1 + b), sig(g, (uint32_t)b)))
            continue;
        const decoupe_t d = d_clip_lire();
        d_clip_et(x0, PAGE_Y, BANDE, GRAPHE_BAS - PAGE_Y);
        k_effacer(x0, PAGE_Y, BANDE, GRAPHE_BAS - PAGE_Y);
        const int de = borner(x0, GRAPHE_X, GRAPHE_X + GRAPHE_L), a = borner(x1, GRAPHE_X, GRAPHE_X + GRAPHE_L);
        cloud_dessin(GRAPHE_X, m.tirets, GRAPHE_L, FIN_Y - m.tirets, m.onde_y, m.onde_h, &U.forme, n, U.centre, de, a);
        d_rect(gauche, m.barre, droite - gauche + 1, 1, K_BLANC);
        k_poignee(C_DE, gauche, m.barre + 1, false);
        k_poignee(C_A, droite, m.barre + 1, false);
        k_poignee(C_PLACE, place, PLACE_Y, true);
        if (!labo_est_forte())
        {
            k_texte_centre(GRAPHE_X, PAGE_Y + 5, GRAPHE_L, F_CAP, K_SECOND, "THE DS PLAYS THE TAKE STRAIGHT");
        }
        d_clip_remettre(d);
    }
    k_cible(CIBLE_SURFACE, 0, GRAPHE_X, SURF_Y, GRAPHE_L, SURF_H);
    const int haute = m.barre + 1 < PAGE_Y + CIBLE_MIN_H / 2 ? PAGE_Y + CIBLE_MIN_H / 2 : m.barre + 1;
    k_poignee_cible(C_DE, gauche, haute);
    k_poignee_cible(C_A, droite, haute);
    k_poignee_cible(C_PLACE, place, PLACE_CIBLE_Y);
}

// Le stylet : sur la prise, la place ; un carré de la fenêtre se tire (des deux
// côtés à la fois), celui de la place aussi, depuis là où on l'a pris.
static void toucher(const stylet_t *s)
{
    if ((s->genre != CIBLE_SURFACE && s->genre != CIBLE_POIGNEE) || s->phase == STYLET_LEVE)
        return;
    const bool window = s->genre == CIBLE_POIGNEE && s->id != C_PLACE;
    page_focus_poser(window ? CASE_WINDOW : CASE_PLACE);
    if (s->genre == CIBLE_SURFACE)
    {
        const int x = borner(s->x - GRAPHE_X, 0, GRAPHE_L - 1);
        son_regler(R_CLOUD_POSITION, cloud_place_reglee((x * 127 + (GRAPHE_L - 1) / 2) / (GRAPHE_L - 1)));
        return;
    }
    if (s->phase == STYLET_POSE)
        U.prise = window ? largeur() : U.forme.place;
    const int dx = s->x - s->x0;
    if (window)
    {
        const int dehors = s->id == C_DE ? -dx : dx;
        son_regler(R_CLOUD_WINDOW, borner(U.prise + dehors * 200 / GRAPHE_L, 1, 100));
    }
    else
    {
        son_regler(R_CLOUD_POSITION, cloud_place_reglee(borner(U.prise + dx * 127 / (GRAPHE_L - 1), 0, 127)));
    }
    U.forme = cloud_forme();
}

static void dire(void)
{
    const bool dit = page_focus() == CASE_PLACE;
    if (dit)
    {
        char v[TEXTE_VALEUR], u[TEXTE_UNITE];
        const int valeur = son_valeur(R_CLOUD_POSITION);
        reglage_texte(R_CLOUD_POSITION, valeur, v, u);
        haut_dire(reglage_titre(R_CLOUD_POSITION), v, u, "Where the grains come", "from. DRIFT moves it by",
                  "itself; a finger too.", valeur * 1000 / 127);
    }
    else if (U.dit)
    {
        haut_taire();
    }
    U.dit = dit;
}

static void tache(void)
{
    relever();
    // (La tête, quinze fois par seconde, comme ce qui bouge dans les vues.)
    if (++U.images % VUE_CADENCE == 0)
        U.centre = cloud_centre();
    if (!feuille_ouverte())
        dire();
}

static void ouvrir(void)
{
    U.images = 0;
    U.centre = -1;
    U.dit = false;
    relever();
}

static const page_t PAGE_ =
{
    .nom = "synth_cloud",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "CLOUD",
    .source = POUR(TYPE_CLOUD),
    .module = MODULE_OSC,
    .vue = "cloud",
    .quoi = { "Grains drawn from the", "take: where, how long,", "how many, how far." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
