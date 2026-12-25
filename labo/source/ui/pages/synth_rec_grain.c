// TakoTakt Lab : la page synth_rec_grain (fiche E16 de PLAN-SAMPLER.md), la
// prise lue par grains. Une page du tour de REC.
//
// En haut, quatre feuilles : CLOUD, SHAPE, MOTION et PRESETS. Leurs cases sont
// les réglages du nuage (R_CLOUD_…, un par octet du bloc), les plus joués
// d'abord ; la quatrième porte les cinq nuages tout faits.
//
// Le graphe : ce que le nuage lit (la prise de START à END, telle qu'elle est
// cuite : à l'envers et sa boucle comprises ; coupée en tranches, la dernière
// entendue), la fenêtre (les deux carrés du
// haut), la place (le carré du bas, ou le stylet sur l'onde) et, pendant qu'il
// sonne, la tête de lecture et le nombre de grains. La fenêtre et la place vont
// sur ce son-là : 0 à son début, 127 à sa fin.
//
// Le moteur de grains ne calcule que sur une machine forte : sur la DS, la
// prise se lit d'un trait, et la page le dit d'une ligne. Les réglages y
// restent : le fichier les garde (« GRAI ») pour TakoTakt DS sur l'iPhone.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/grain.h"
#include "coeur/synthe.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

// Les feuilles

enum { FEUILLE_CLOUD, FEUILLE_SHAPE, FEUILLE_MOTION, FEUILLE_PRESETS, NB_FEUILLES };

static const char *const FEUILLES[NB_FEUILLES] = { "CLOUD", "SHAPE", "MOTION", "PRESETS" };

static const int16_t CASES_DE[NB_FEUILLES][CASES_MAX] =
{
    { R_CLOUD_MODE, R_CLOUD_SIZE, R_CLOUD_DENSITY, R_CLOUD_POSITION,
      R_CLOUD_SPEED, R_CLOUD_FREEZE, R_CLOUD_SPRAY_POS, R_CLOUD_SPRAY_PITCH },
    { R_CLOUD_SPRAY_PAN, R_CLOUD_SPRAY_LEVEL, R_CLOUD_SHAPE, R_CLOUD_WINDOW_FROM,
      R_CLOUD_WINDOW_TO, R_CLOUD_INTERVAL, R_CLOUD_INT_PART, R_CLOUD_REVERSE },
    { R_CLOUD_SYNC, R_CLOUD_LFO_POS, R_CLOUD_LFO_SIZE, R_CLOUD_ENV_POS,
      R_CLOUD_VEL_POS, R_CLOUD_CLOUDS, R_CLOUD_THICK, R_AUCUN },
    // La première rangée est aux cinq nuages.
    { R_AUCUN, R_AUCUN, R_AUCUN, R_AUCUN, R_CLOUD_BLEND, R_CLOUD_FOLLOW, R_AUCUN, R_AUCUN },
};

// Les cases à l'écran : celles de la feuille ouverte. Le socle les lit à chaque
// image.
static int16_t cases[CASES_MAX] =
{
    R_CLOUD_MODE, R_CLOUD_SIZE, R_CLOUD_DENSITY, R_CLOUD_POSITION,
    R_CLOUD_SPEED, R_CLOUD_FREEZE, R_CLOUD_SPRAY_POS, R_CLOUD_SPRAY_PITCH,
};

// Les noms à l'écran des nuages tout faits (grain.h : NOMS_NUAGES est en français).
static const struct
{
    const char *nom, *dit;
} TOUT_FAITS[NB_NUAGES] =
{
    [NUAGE_GEL] = { "Freeze", "One moment, held." },
    [NUAGE_PLUIE] = { "Rain", "Short, dry drops." },
    [NUAGE_ESSAIM] = { "Swarm", "A crowd of small grains." },
    [NUAGE_NAPPE] = { "Pad", "Stretched, almost still." },
    [NUAGE_BEGAIEMENT] = { "Stutter", "One moment, on the 1/16." },
};

#define BOUTON_L 46
#define BOUTON_PAS 48
#define BOUTON_Y (CASES_Y + 1)
#define BOUTON_H 24

// Le graphe

#define ONGLETS_Y 24
#define LIGNE_INFO 50               // la ligne qui dit ce que fait la prise
#define ONDE_Y 58                   // l'onde, et son milieu
#define ONDE_H 38
#define AXE_Y 77
#define DEMI 17
#define FENETRE_Y 62                // les carrés de la fenêtre
#define PLACE_Y 91                  // celui de la place
#define BARRES PRISE_TRAITS

enum { CARRE_DE, CARRE_A, CARRE_PLACE, NB_CARRES };
static const int16_t REGLAGE_DE[NB_CARRES] = { R_CLOUD_WINDOW_FROM, R_CLOUD_WINDOW_TO, R_CLOUD_POSITION };

static struct
{
    uint8_t feuille;
    uint8_t curseur;                // le nuage tout fait que tient la croix
    uint8_t traits[BARRES];         // l'onde de ce que lit le nuage
    uint32_t vus;                   // d'après quoi ils ont été mesurés (0 : jamais)
    int tete, grains;               // la tête dans la fenêtre (−1 : rien ne sonne)
    int valeur_prise;               // ce que valait le réglage quand le stylet a pris son carré
} U;

// La prise qui joue, telle que le nuage la lit ; NULL : pas de prise en mémoire.
static const sample_t *lue(void)
{
    return prise_de(son()) ? prise_cuite() : NULL;
}

// La zone montrée : de plusieurs prises, celle qu'on règle ; en tranches, la dernière
// entendue. « de » et « a » : ses bords dans la prise.
static const sample_zone_t *zone_lue(uint32_t *de, uint32_t *a)
{
    const sample_t *s = lue();
    const int z = s ? prise_zone(de, a) : -1;
    return z < 0 ? NULL : &s->zones[z];
}

static uint32_t trames_lues(void)
{
    uint32_t de, a;
    const sample_zone_t *z = zone_lue(&de, &a);
    return z ? z->tete + z->boucle : 0;
}

static bool le_nuage_sonne(void)
{
    return labo_est_forte() && son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS;
}

static bool sur_les_nuages(void)
{
    return U.feuille == FEUILLE_PRESETS && page_focus() < 0;
}

// Les barres de l'onde, quand ce que lit le nuage a changé : la prise, sa coupe
// (REC), à l'endroit ou à l'envers. Ailleurs que dans dessiner : la mesure lit
// toute la prise.
static void mesurer(void)
{
    uint32_t bord, bout;
    const sample_zone_t *s = zone_lue(&bord, &bout);
    uint32_t g = 1;
    if (s)
    {
        g = sig(sig(sig(sig(g, prise_version()), s->tete), s->boucle), bord);
        for (int id = R_REC_START; id <= R_REC_XFADE; id++)
            g = sig(g, (uint32_t)son_valeur(id));
    }
    if (g == U.vus)
        return;
    U.vus = g;
    memset(U.traits, 0, sizeof(U.traits));
    uint32_t nb = trames_lues();
    for (uint32_t i = 0; s && i < BARRES; i++)
    {
        uint32_t de = (uint32_t)((uint64_t)nb * i / BARRES), a = (uint32_t)((uint64_t)nb * (i + 1) / BARRES);
        if (a > de)
            prise_barres(s->ech + de, a - de, &U.traits[i], 1);
        if (i % 16 == 15)
            k_souffler();
    }
}

// La colonne d'une valeur de 0 à 127, sur la largeur du graphe.
static int colonne(int v)
{
    return GRAPHE_X + (v * (GRAPHE_L - 1) + 63) / 127;
}

// Ce que le nuage a d'objet : la fenêtre par grains, la place aussi en table.
static bool carre_la(int k)
{
    return lue() && !son_sans_objet(son(), REGLAGE_DE[k]);
}

static void bords(int *bas, int *haut)
{
    int de = 0, a = 127;
    if (son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS)
    {
        de = son_valeur(R_CLOUD_WINDOW_FROM);
        a = son_valeur(R_CLOUD_WINDOW_TO);
    }
    *bas = de < a ? de : a;         // dans l'ordre qu'on veut
    *haut = de < a ? a : de;
}

// La place, dans la fenêtre ; rend sa colonne.
static int colonne_de_la_place(void)
{
    int bas, haut;
    bords(&bas, &haut);
    return colonne(bas) + ((colonne(haut) - colonne(bas)) * son_valeur(R_CLOUD_POSITION) + 63) / 127;
}

static int colonne_du_carre(int k)
{
    return k == CARRE_PLACE ? colonne_de_la_place() : colonne(son_valeur(REGLAGE_DE[k]));
}

static int ligne_du_carre(int k)
{
    return k == CARRE_PLACE ? PLACE_Y : FENETRE_Y;
}

// La colonne de la tête, −1 : rien ne sonne.
static int colonne_de_la_tete(void)
{
    if (U.tete < 0 || !le_nuage_sonne())
        return -1;
    int bas, haut;
    bords(&bas, &haut);
    return colonne(bas) + (int)(((uint64_t)(colonne(haut) - colonne(bas)) * (uint32_t)U.tete + 32767) / 65535);
}

// Ce que la page dit, d'une ligne.
static const char *ligne_dite(void)
{
    if (!labo_est_forte())
        return "THE DS PLAYS THE TAKE STRAIGHT";
    switch (son_valeur(R_CLOUD_MODE))
    {
        case CLOUD_STRAIGHT: return "STRAIGHT · MODE: GRAINS FOR A CLOUD";
        case CLOUD_TABLE: return "STRAIGHT HERE · TABLE: EXPORT, CLOUD";
        default: return "FROM START TO END";
    }
}

static void dessiner_onde(int focus)
{
    int bas, haut;
    bords(&bas, &haut);
    bool nuage = son_valeur(R_CLOUD_MODE) == CLOUD_GRAINS;
    int x0 = colonne(bas), x1 = colonne(haut);
    d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
    if (!lue())
        return;
    for (int i = 0; i < BARRES; i++)
    {
        int x = GRAPHE_X + i * GRAPHE_L / BARRES, h = (U.traits[i] * DEMI + 127) / 255;
        d_rect(x, AXE_Y - h, 1, 2 * h + 1, !nuage || (x >= x0 && x <= x1) ? K_TEXTE : K_MARQUE);
    }
    // Les bords de la fenêtre.
    if (nuage)
    {
        d_rect(x0, ONDE_Y, 1, ONDE_H, K_SECOND);
        d_rect(x1, ONDE_Y, 1, ONDE_H, K_SECOND);
    }
    // La place, en tirets ; la tête, d'un trait.
    if (carre_la(CARRE_PLACE))
    {
        int x = colonne_de_la_place();
        k_tirets(x, ONDE_Y, x, ONDE_Y + ONDE_H - 1, 3, 5, K_BLANC);
    }
    int tete = colonne_de_la_tete();
    if (tete >= 0)
        d_rect(tete, ONDE_Y, 1, ONDE_H, K_BLANC);
    for (int k = 0; k < NB_CARRES; k++)
        if (carre_la(k))
            k_poignee(k, colonne_du_carre(k), ligne_du_carre(k), focus == REGLAGE_DE[k]);
}

static void dessiner(void)
{
    for (int i = 0; i < NB_FEUILLES; i++)
        k_onglet(i, MARGE + i * 60, ONGLETS_Y, 60, CIBLE_MIN_H, FEUILLES[i], i == U.feuille);

    // La ligne : ce que fait la prise, et les grains qui sonnent.
    const char *dit = ligne_dite();
    int grains = le_nuage_sonne() ? (U.tete < 0 ? -1 : U.grains) : -2;
    if (k_zone(K_CLE(1), sig(sig_texte(2, dit), (uint32_t)grains)))
    {
        k_effacer(0, LIGNE_INFO - 2, LARGEUR, ONDE_Y - LIGNE_INFO + 2);
        k_texte(MARGE, LIGNE_INFO, F_CAP, K_SECOND, dit);
        if (grains >= 0)
        {
            char t[20];
            snprintf(t, sizeof(t), "%d GRAIN%s", grains, grains == 1 ? "" : "S");
            k_texte_droite(MARGE + LARGE, LIGNE_INFO, F_CAP, K_BLANC, t);
        }
        else if (grains == -1)
        {
            k_texte_droite(MARGE + LARGE, LIGNE_INFO, F_CAP, K_SECOND, "PLAY A NOTE");
        }
    }

    // L'onde.
    int focus = page_focus(), regle = focus >= 0 ? cases[focus] : R_AUCUN;
    uint32_t g = sig(sig(3, U.vus), (uint32_t)(colonne_de_la_tete() + 1));
    g = sig(sig(sig(g, son_valeur(R_CLOUD_MODE)), son_valeur(R_CLOUD_WINDOW_FROM)), son_valeur(R_CLOUD_WINDOW_TO));
    g = sig(sig(g, son_valeur(R_CLOUD_POSITION)), lue() != NULL);
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, (uint32_t)(k_tenu(CIBLE_POIGNEE, k) * 2 + (regle == REGLAGE_DE[k])));
    if (k_zone(K_CLE(2), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, ONDE_Y, LARGEUR, CASES_Y - 2 - ONDE_Y);
        k_effacer(0, ONDE_Y, LARGEUR, CASES_Y - 2 - ONDE_Y);
        dessiner_onde(regle);
        d_clip_remettre(d);
    }
    // Sous ses carrés, l'onde entière se touche : la place vient sous le stylet.
    if (carre_la(CARRE_PLACE))
        k_cible(CIBLE_SURFACE, 0, GRAPHE_X, ONDE_Y + 8, GRAPHE_L, ONDE_H - 10);
    for (int k = 0; k < NB_CARRES; k++)
        if (carre_la(k))
        {
            int y = ligne_du_carre(k);
            // La cible reste au-dessus des cases, qui sont juste dessous.
            if (y + CIBLE_MIN_H / 2 > CASES_Y - 1)
                y = CASES_Y - 1 - CIBLE_MIN_H / 2;
            k_poignee_cible(k, colonne_du_carre(k), y);
        }

    // Les cinq nuages : celui que tient la croix est le bouton plein (A le prend).
    if (U.feuille == FEUILLE_PRESETS)
        for (int n = 0; n < NB_NUAGES; n++)
            k_bouton(n, MARGE + n * BOUTON_PAS + 1, BOUTON_Y, BOUTON_L, BOUTON_H, TOUT_FAITS[n].nom,
                     sur_les_nuages() && U.curseur == n ? BOUTON_PLEIN : BOUTON_CONTOUR);
}

// Ce que dit l'écran du haut sur la rangée des nuages : il n'y a pas de case.
static void dire(void)
{
    static bool disait;
    bool dit = sur_les_nuages();
    if (dit)
        haut_dire("CLOUD PRESET", TOUT_FAITS[U.curseur].nom, "", TOUT_FAITS[U.curseur].dit, "A: take this cloud.",
                  "", -1);
    else if (disait)
        haut_taire();
    disait = dit;
}

static void ouvrir_feuille(int f)
{
    U.feuille = (uint8_t)borner(f, 0, NB_FEUILLES - 1);
    memcpy(cases, CASES_DE[U.feuille], sizeof(cases));
    if (U.feuille == FEUILLE_PRESETS)
        page_focus_lever();             // d'abord sur les nuages
    else if (page_focus() < 0)
        page_focus_poser(0);
    dire();
}

// Un nuage tout fait : les vingt-cinq réglages, d'un seul geste (une ligne de
// l'historique). Un son déjà en grains garde sa place et sa fenêtre.
static void prendre(int n)
{
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    if (!grain_prereglage(n, bloc))
        return;
    for (int k = 0; k < NB_REGLAGES_CLOUD; k++)
        son_regler(R_CLOUD_MODE + k, bloc[k]);
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_ONGLET && s->id >= 0 && s->id < NB_FEUILLES)
    {
        if (k_appui(s, CIBLE_ONGLET, s->id))
            ouvrir_feuille(s->id);
        return;
    }
    if (s->genre == CIBLE_BOUTON && s->id >= 0 && s->id < NB_NUAGES)
    {
        if (k_appui(s, CIBLE_BOUTON, s->id))
        {
            U.curseur = (uint8_t)s->id;
            prendre(s->id);
            dire();
        }
        return;
    }
    // Sur l'onde : la place vient sous le stylet, dans la fenêtre.
    if (s->genre == CIBLE_SURFACE)
    {
        int bas, haut;
        bords(&bas, &haut);
        int x0 = colonne(bas), l = colonne(haut) - x0;
        if (s->phase != STYLET_LEVE && l > 0)
            son_regler(R_CLOUD_POSITION, borner(((s->x - x0) * 127 + l / 2) / l, 0, 127));
        return;
    }
    if (s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES)
        return;
    // Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
    int id = REGLAGE_DE[s->id];
    if (s->phase == STYLET_POSE)
    {
        U.valeur_prise = son_valeur(id);
        for (int f = 0; f < NB_FEUILLES; f++)
            for (int k = 0; k < CASES_MAX; k++)
                if (f == U.feuille && CASES_DE[f][k] == id)
                    page_focus_poser(k);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int bas, haut;
        bords(&bas, &haut);
        // La place va sur la largeur de la fenêtre, les bords sur celle du graphe.
        int l = id == R_CLOUD_POSITION ? colonne(haut) - colonne(bas) : GRAPHE_L - 1, dx = s->x - s->x0;
        if (l > 0)
            son_regler(id, U.valeur_prise + (dx * 127 + (dx < 0 ? -l / 2 : l / 2)) / l);
    }
}

// La croix descend d'une feuille à la suivante, et remonte ; sur les nuages,
// gauche et droite en choisissent un.
static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    uint32_t croix = appuyees & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (!croix || (tenues & KEY_A))
        return 0;                       // A tenu : la croix règle la case
    int place = page_focus();
    if (sur_les_nuages())
    {
        if (croix & (KEY_LEFT | KEY_RIGHT))
            U.curseur = (uint8_t)((U.curseur + (croix & KEY_RIGHT ? 1 : NB_NUAGES - 1)) % NB_NUAGES);
        else if (croix & KEY_DOWN)
            page_focus_poser(4);
        else
        {
            ouvrir_feuille(U.feuille - 1);
            if (page_focus() >= 0)
                page_focus_poser(4);    // la rangée du bas, d'où l'on remonte
        }
        dire();
        return croix;
    }
    if (place < 0)
        return 0;
    // Sous la dernière rangée, la feuille suivante ; au-dessus de la première,
    // la précédente (sur PRESETS, les nuages).
    bool bas = (croix & KEY_DOWN) && (place >= 4 || cases[place + 4] == R_AUCUN);
    bool haut = (croix & KEY_UP) && (place < 4 || cases[place - 4] == R_AUCUN);
    if (bas && U.feuille + 1 < NB_FEUILLES)
    {
        ouvrir_feuille(U.feuille + 1);
        if (page_focus() >= 0)
            page_focus_poser(place % 4);
    }
    else if (haut && U.feuille == FEUILLE_PRESETS)
    {
        page_focus_lever();
        dire();
    }
    else if (haut && U.feuille > 0)
    {
        ouvrir_feuille(U.feuille - 1);
        page_focus_poser(place % 4 + 4);
    }
    else
        return 0;
    return croix;
}

static void tache(void)
{
    mesurer();
    U.grains = 0;
    U.tete = le_nuage_sonne() ? synthe_grain_tete(PISTE_LABO, &U.grains) : -1;
    // La tête de l'écran du haut : celle du nuage, sur la prise de START à END.
    int trame = prise_tete();
    if (le_nuage_sonne())
    {
        trame = -1;
        uint32_t nb = trames_lues();
        if (U.tete >= 0 && nb)
        {
            int bas, haut;
            bords(&bas, &haut);
            uint32_t pos = (uint32_t)((uint64_t)nb * (uint32_t)(bas * 65535 + (haut - bas) * U.tete) / (127u * 65535u));
            uint32_t debut, fin, tout = 0;
            prise_gardee(&tout);
            zone_lue(&debut, &fin);
            uint32_t p = son_valeur(R_REC_REVERSE) ? (pos < fin ? fin - pos : 0) : debut + pos;
            trame = (int)(p < tout ? p : tout ? tout - 1 : 0);
        }
    }
    vue_prise_tete(trame);
    dire();
}

static void ouvrir(void)
{
    // Record a pu montrer une autre prise, qu'on n'a pas gardée.
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, nb, NULL);
    U.vus = 0;
    U.tete = -1;
    ouvrir_feuille(U.feuille);
    mesurer();
}

static const page_t PAGE_ =
{
    .nom = "synth_rec_grain",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "GRAIN",
    .tour = 1,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .quoi = { "The take read in grains:", "where, how long,", "how many at once." },
    .cases = cases,
    .nb_cases = CASES_MAX,
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
