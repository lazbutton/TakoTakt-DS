// TakoTakt Lab : le coup et la corde d'un PLUCK (fiche T17). Planches : Pluck-Page,
// Pluck-Feed.
//
// À gauche, ce qui frappe : le début de la prise à son attaque, sur 200 ms, ce que HIT
// en prend en blanc et souligné (tout, et une seconde au plus, à All ou avec FEED). À
// droite, la corde sur sa première seconde au La à 220 Hz : son enveloppe d'après DECAY,
// et le carré qui se tire pour le régler. Avec FEED, la corde mesurée, qui tient.
//
// La corde neuve se calcule pendant qu'on règle (modele/cuire_pluck.h) : « TUNING » dit
// où elle en est. La vue du haut est ui/vues/corde.c.
//
// Avec FEED, HIT n'a plus d'objet : le socle ne sait pas le dire d'une autre case que
// DECAY, la page ôte la sienne et la dessine elle-même (« All »).

#include <stdio.h>
#include <string.h>

#include "modele/cuire_pluck.h"
#include "modele/prise_cuite.h"
#include "moteur/corde.h"
#include "ui/pages.h"

// Les cases de la planche, dans leur ordre.
static int16_t CASES[] =
{
    R_TYPE, R_PLUCK_HIT, R_PLUCK_DECAY, R_PLUCK_DAMP,
    R_PLUCK_PICK, R_PLUCK_STIFF, R_PLUCK_BODY, R_PLUCK_FEED,
};
enum { CASE_HIT = 1, CASE_DECAY, CASE_FEED = 7 };

#define LIGNE_H (38 - PAGE_Y)       // les deux noms, et TUNING
#define NOM_Y 30
#define AXE_Y 64                    // le milieu des deux dessins
#define COUP_L 64                   // YOUR HIT : 32 traits tous les deux pixels
#define COUP_TRAITS 32
#define COUP_DEMI 24
#define SOUS_Y 91
#define CORDE_X 92                  // THE STRING
#define CORDE_L 156
#define CORDE_DEMI 21

static struct
{
    bool feed;
    uint8_t coup[COUP_TRAITS];      // la crête de chaque trait, de 0 à 255
    int blancs, souligne;           // ce que HIT prend, en traits et en pixels
    uint8_t env[CORDE_L + 1];
    uint32_t cle_prise, attaque;    // là où commence le coup, dans cette prise
    uint32_t cle_coup, cle_env;
    int depart;                     // ce que valait DECAY quand le stylet a pris le carré
} U;

static bool la_prise(void) { return prise_de(son()) && son_valeur(R_TYPE) == TYPE_PLUCK; }

// ---------------------------------------------------------------------------
// Ce que montre le graphe

static void relever_coup(void)
{
    uint32_t n;
    const int16_t *x = pluck_prise(&n);
    const int hit = son_valeur(R_PLUCK_HIT);
    const bool tout = U.feed || hit >= REGLAGES[R_PLUCK_HIT].max;
    const uint32_t cle = sig(sig(sig(sig(sig(1, prise_version()), x ? n : 0), (uint32_t)(uintptr_t)x), (uint32_t)U.feed), (uint32_t)hit);
    if (cle == U.cle_coup)
        return;
    U.cle_coup = cle;
    U.blancs = tout ? COUP_TRAITS : (2 * hit * COUP_TRAITS + 199) / 200;
    U.souligne = tout ? COUP_L : borner((2 * hit * COUP_L + 100) / 200, 1, COUP_L);
    memset(U.coup, 0, sizeof(U.coup));
    if (!x || !n)
        return;
    // Avec FEED, toute la prise ; sinon de l'attaque : 200 ms, ou, à All, ce qui frappe.
    // (L'attaque se cherche dans toute la prise : une fois par prise, pas à chaque cran de HIT.)
    const uint32_t f = prise_freq(), prise = sig(sig(sig(1, prise_version()), n), (uint32_t)(uintptr_t)x);
    if (prise != U.cle_prise)
    {
        U.cle_prise = prise;
        U.attaque = corde_attaque(x, n, f);
    }
    const uint32_t de = U.feed ? 0 : U.attaque;
    const uint32_t reste = n - de;
    const uint32_t large = U.feed ? n : !tout ? f / 5 : reste < f ? reste : f;
    int haut = 1, c[COUP_TRAITS];
    for (int k = 0; k < COUP_TRAITS; k++)
    {
        const uint32_t a = de + (uint32_t)((uint64_t)large * (unsigned)(k + 1) / COUP_TRAITS);
        c[k] = 0;
        for (uint32_t i = de + (uint32_t)((uint64_t)large * (unsigned)k / COUP_TRAITS); i < a && i < n; i++)
        {
            const int v = x[i] < 0 ? -x[i] : x[i];
            c[k] = v > c[k] ? v : c[k];
        }
        haut = c[k] > haut ? c[k] : haut;
    }
    for (int k = 0; k < COUP_TRAITS; k++)
        U.coup[k] = (uint8_t)(c[k] * 255 / haut);
}

static void relever_corde(void)
{
    // (Nourrie, elle est mesurée sur la corde qui joue : une version de plus quand elle est prête.)
    const uint32_t cle = sig(sig(sig(2, prise_version()), (uint32_t)U.feed), U.feed ? 0 : (uint32_t)son_valeur(R_PLUCK_DECAY));
    if (cle == U.cle_env)
        return;
    U.cle_env = cle;
    pluck_courbe(son(), U.env, CORDE_L, true);
}

// ---------------------------------------------------------------------------
// Le dessin

// Une sinusoïde de six pixels de période sous l'enveloppe : 26 tours sur la corde.
static int hauteur(int x)
{
    static const int8_t ONDE[6] = { 1, 2, 1, -1, -2, -1 };     // en moitiés
    const int v = U.env[x] * CORDE_DEMI * ONDE[x % 6];
    return AXE_Y - (v + (v < 0 ? -255 : 255)) / 510;
}

static int carre_x(void) { return CORDE_X + CORDE_L * (30 + son_valeur(R_PLUCK_DECAY)) / 200; }
static int carre_y(void) { return AXE_Y - (U.env[carre_x() - CORDE_X] * CORDE_DEMI + 127) / 255; }

static void dessiner_coup(void)
{
    for (int k = 0; k < COUP_TRAITS; k++)
    {
        const int h = (U.coup[k] * COUP_DEMI + 127) / 255;
        d_rect(GRAPHE_X + 2 * k, AXE_Y - h, 1, 2 * h + 1, k < U.blancs ? K_BLANC : K_MARQUE);
    }
    d_rect(GRAPHE_X, SOUS_Y, U.souligne, 1, K_BLANC);
    // La flèche, du coup à la corde.
    d_rect(76, AXE_Y, 11, 1, K_SECOND);
    d_ligne(83, AXE_Y - 3, 86, AXE_Y, K_SECOND);
    d_ligne(86, AXE_Y, 83, AXE_Y + 3, K_SECOND);
}

static void dessiner_corde(void)
{
    for (int x = 0; x < CORDE_L; x++)
    {
        const int a = hauteur(x), b = hauteur(x + 1);
        d_rect(CORDE_X + x, a < b ? a : b, 1, (a < b ? b - a : a - b) + 1, K_BLANC);
    }
    if (U.feed)
        return;
    // L'enveloppe, en tirets, et son carré.
    for (int x = 0; x <= CORDE_L; x++)
        if (x % 4 < 2)
            d_rect(CORDE_X + x, AXE_Y - (U.env[x] * CORDE_DEMI + 127) / 255, 1, 1, K_MARQUE);
    k_poignee(0, carre_x(), carre_y(), page_focus() == CASE_DECAY);
}

static void dessiner(void)
{
    const int avance = pluck_avance();
    if (k_zone(K_CLE(1), sig(3, (uint32_t)avance)))
    {
        k_effacer(0, PAGE_Y, LARGEUR, LIGNE_H);
        k_texte(GRAPHE_X, NOM_Y, F_CAP, K_SECOND, "YOUR HIT");
        k_texte(CORDE_X, NOM_Y, F_CAP, K_SECOND, "THE STRING");
        if (avance >= 0)
        {
            char t[16];
            snprintf(t, sizeof(t), "TUNING %d %%", avance % 1000);
            k_texte_droite(MARGE + LARGE, NOM_Y, F_CAP, K_TEXTE, t);
        }
    }

    uint32_t g = sig(sig(sig(4, U.cle_env), (uint32_t)U.blancs), (uint32_t)U.souligne);
    for (int k = 0; k < COUP_TRAITS; k += 4)
        g = sig(g, (uint32_t)U.coup[k] << 24 | (uint32_t)U.coup[k + 1] << 16 | (uint32_t)U.coup[k + 2] << 8 | U.coup[k + 3]);
    g = sig(g, (uint32_t)((page_focus() == CASE_DECAY) * 2 + k_tenu(CIBLE_POIGNEE, 0)));
    if (k_zone(K_CLE(2), g))
    {
        const decoupe_t d = d_clip_lire();
        d_clip_et(0, PAGE_Y + LIGNE_H, LARGEUR, CASES_Y - 2 - PAGE_Y - LIGNE_H);
        k_effacer(0, PAGE_Y + LIGNE_H, LARGEUR, CASES_Y - 2 - PAGE_Y - LIGNE_H);
        dessiner_coup();
        dessiner_corde();
        d_clip_remettre(d);
    }
    if (!U.feed)
    {
        k_poignee_cible(0, carre_x(), carre_y());
        return;
    }
    // La case HIT, comme le socle la dessinerait, à All.
    const int x = MARGE + CASE_PAS_X * CASE_HIT, y = CASES_Y;
    if (k_zone(K_CLE(3), 5))
    {
        k_effacer(x - 4, y - 2, CASE_PAS_X, CASE_PAS_Y);
        k_texte(x, y + 1, F_CAP, K_SECOND, REGLAGES[R_PLUCK_HIT].nom);
        k_texte(x, y + 11, F_FORTE, K_TEXTE, "All");
        k_jauge(x, y + 25, CASE_L, REGLAGES[R_PLUCK_HIT].jauge, 1000, 0, 0);
    }
}

// ---------------------------------------------------------------------------
// Les gestes

// Le carré se tire de là où on l'a pris : le toucher ne le déplace pas. Il fait un
// demi-graphe pour la course de DECAY.
static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->id != 0 || U.feed)
        return;
    if (s->phase == STYLET_POSE)
    {
        U.depart = son_valeur(R_PLUCK_DECAY);
        page_focus_poser(CASE_DECAY);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        const int num = (s->x - s->x0) * 200, demi = num < 0 ? -CORDE_L / 2 : CORDE_L / 2;
        son_regler(R_PLUCK_DECAY, U.depart + (num + demi) / CORDE_L);
    }
}

static void ranger(bool feed)
{
    U.feed = feed;
    CASES[CASE_HIT] = feed ? R_AUCUN : R_PLUCK_HIT;
}

static void tache(void)
{
    const bool feed = son_valeur(R_PLUCK_FEED) != 0;
    if (feed != U.feed)
    {
        ranger(feed);
        if (feed && page_focus() == CASE_HIT)
            page_focus_poser(CASE_FEED);
        zones_oublier(BAS);     // la case HIT change de main
    }
    if (!la_prise())
        return;
    relever_coup();
    relever_corde();
}

static void ouvrir(void)
{
    ranger(son_valeur(R_PLUCK_FEED) != 0);
    U.cle_coup = U.cle_env = U.cle_prise = 0;
    memset(U.coup, 0, sizeof(U.coup));
    memset(U.env, 0, sizeof(U.env));
    U.blancs = U.souligne = 0;
}

static const page_t PAGE_ =
{
    .nom = "synth_pluck",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "PLUCK",
    .source = POUR(TYPE_PLUCK),
    .module = MODULE_OSC,
    .vue = "corde",
    .quoi = { "A bit of your take hits", "a string the keys tune,", "or feeds it for good." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
