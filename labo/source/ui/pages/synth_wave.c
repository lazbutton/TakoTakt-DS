// TakoTakt Lab : la page synth_wave (fiche T16), le cycle que joue une WAVE, et ce qui
// parcourt sa table. Planches : Wave-Page, Wave-Scan.
//
// En haut du graphe, la prise et l'endroit où l'on est ; dessous, deux périodes du cycle
// que joue l'oscillateur, et en tirets ceux d'un peu avant et d'un peu après. Une note
// tenue que SCAN promène se suit des yeux ; sans note, c'est d'où elle partira. Le stylet
// sur le graphe pose POSITION.
//
// L'écran du haut : le cycle en grand (la vue « wave_cycle », ici), ou la table entière
// (vues/table.c) quand la croix tient ce qui la fait ou la parcourt.
//
// Ce que valent les cases : modele/cuire_wave.h.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "modele/cuire_wave.h"
#include "modele/prise_cuite.h"
#include "ui/pages.h"
#include "ui/vues/mesure.h"
#include "ui/vues/table.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_WAVE_POSITION, R_WAVE_SCAN, R_WAVE_DEPTH,
    R_WAVE_RATE, R_WAVE_CYCLES, R_WAVE_SMOOTH, R_REC_ROOT,
};
enum { CASE_POSITION = 1, CASE_SCAN, CASE_DEPTH, CASE_RATE, CASE_CYCLES, CASE_SMOOTH };

enum { SURFACE_GRAPHE };
#define PRISE_AXE (GRAPHE_Y + 9)    // la prise, en haut du graphe
#define PRISE_DEMI 9
#define TETE_H 21
#define AXE_Y (GRAPHE_Y + 46)       // le cycle, dessous
#define DEMI 19
#define CYCLE_Y (GRAPHE_Y + 24)
#define CYCLE_H 44
#define VOISIN (65535 * 14 / 100)   // les deux tirets : 14 % de la table de chaque côté

#define VUE_AXE 44
#define VUE_DEMI_H 37

static struct
{
    uint32_t serie;                 // la table montrée ; 0 : aucune
    uint32_t trame;                 // d'où vient, dans la prise, le cycle qu'on montre
    int place;                      // dans la table, 0 à 65 535
    int pour_cent;
    int images;
    int prise;                      // POSITION quand le stylet a pris le carré
    int8_t y[3][WAVE_CYCLE];        // les hauteurs d'un cycle, de −127 à 127 : celui d'avant, d'après, le sien
    bool dit;                       // l'écran du haut lit ce que dit la page
    bool entiere;                   // la vue du haut est la table
} U;
enum { AVANT, APRES, ICI };

// ---------------------------------------------------------------------------
// Ce qu'on montre

// Le cycle qu'on montre remplit sa hauteur ; ses voisins, à la même échelle.
static int relever_cycle(const wave_table_t *t, int lequel, int place, int crete)
{
    int16_t c[WAVE_CYCLE];
    wave_cycle(t, place, c);
    for (int i = 0; i < WAVE_CYCLE && lequel == ICI; i++)
        crete = abs(c[i]) > crete ? abs(c[i]) : crete;
    for (int i = 0; i < WAVE_CYCLE; i++)
        U.y[lequel][i] = (int8_t)borner(c[i] * 127 / crete, -127, 127);
    return crete;
}

static void relever(void)
{
    const wave_table_t *t = wave_table();
    const int place = table_place();
    if (!t)
    {
        U.serie = 0;
        return;
    }
    if (U.serie == t->serie && U.place == place)
        return;
    U.serie = t->serie;
    U.place = place;
    U.pour_cent = (place * 100 + 32767) / 65535;
    U.trame = wave_trame(t, place);
    const int crete = relever_cycle(t, ICI, place, 1);
    relever_cycle(t, AVANT, place - VOISIN, crete);
    relever_cycle(t, APRES, place + VOISIN, crete);
}

static int colonne(uint32_t trame)
{
    const uint32_t nb = son()->prise_trames;
    return nb ? borner((int)(((uint64_t)trame * GRAPHE_L + nb / 2) / nb), 0, GRAPHE_L - 1) : 0;
}

// Deux périodes sur la largeur du graphe : la hauteur à la colonne x.
static inline int hauteur(int lequel, int x, int demi)
{
    const int y = U.y[lequel][(x * 2 * WAVE_CYCLE / GRAPHE_L) & (WAVE_CYCLE - 1)] * demi;
    return (y + (y < 0 ? -63 : 63)) / 127;
}

// ---------------------------------------------------------------------------
// Le graphe

static void tracer(int lequel, couleur_t c, bool tirets)
{
    for (int x = 0; x < GRAPHE_L; x++)
    {
        if (tirets && x % 4 >= 2)
            continue;
        const int a = AXE_Y - hauteur(lequel, x, DEMI), b = AXE_Y - hauteur(lequel, x + 1, DEMI);
        d_rect(GRAPHE_X + x, b < a ? b + 1 : a, 1, a == b ? 1 : a < b ? b - a : a - b, c);
    }
}

static void dessiner_prise(int x)
{
    const uint8_t *traits = prise_traits();
    k_effacer(0, PAGE_Y, LARGEUR, CYCLE_Y - PAGE_Y);
    for (int i = 0; prise_de(son()) && i < PRISE_TRAITS; i++)
    {
        const int h = (traits[i] * PRISE_DEMI + 127) / 255, loin = x - 2 * i;
        d_rect(GRAPHE_X + 2 * i, PRISE_AXE - h, 1, 2 * h + 1, U.serie && loin > -8 && loin < 8 ? K_TEXTE : K_MARQUE);
    }
    if (!U.serie)
        return;
    d_rect(GRAPHE_X + x, GRAPHE_Y, 1, TETE_H, K_BLANC);
    k_poignee(0, GRAPHE_X + x, PRISE_AXE, true);
}

static void dessiner(void)
{
    const int x = colonne(U.trame);
    const uint8_t *traits = prise_traits();
    uint32_t g = sig(sig(sig(1, son()->prise_trames), prise_de(son())), U.serie ? (uint32_t)x + 1 : 0);
    g = sig(g, k_tenu(CIBLE_POIGNEE, 0));
    for (int i = 0; i < PRISE_TRAITS; i += 4)
        g = sig(g, (uint32_t)traits[i] << 24 | (uint32_t)traits[i + 1] << 16 | (uint32_t)traits[i + 2] << 8 | traits[i + 3]);
    if (k_zone(K_CLE(1), g))
        dessiner_prise(x);
    if (k_zone(K_CLE(2), sig(sig(2, U.serie), U.serie ? (uint32_t)U.place : prise_de(son()) * 4u + (wave_avance() >= 0) * 2u + wave_coupee(son()))))
    {
        k_effacer(GRAPHE_X, CYCLE_Y, GRAPHE_L, CYCLE_H);
        d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
        if (U.serie)
        {
            tracer(AVANT, K_MARQUE, true);
            tracer(APRES, K_MARQUE, true);
            k_souffler();
            tracer(ICI, K_BLANC, false);
        }
        else if (prise_de(son()))
        {
            k_effacer(GRAPHE_X, AXE_Y - 6, GRAPHE_L, 13);
            k_texte_centre(GRAPHE_X, AXE_Y - 3, GRAPHE_L, F_CAP, K_SECOND,
                           wave_avance() >= 0 ? "CUTTING THE CYCLES" : wave_coupee(son()) ? "TOO SHORT TO CUT A CYCLE" : "NOT CUT YET: SET POSITION");
        }
    }
    if (!U.serie)
        return;
    k_cible(CIBLE_SURFACE, SURFACE_GRAPHE, GRAPHE_X, GRAPHE_Y, GRAPHE_L, GRAPHE_H);
    k_poignee_cible(0, GRAPHE_X + x, PRISE_AXE + 3);
}

// Le stylet, sur la prise ou sur le cycle : l'endroit de la prise à cette colonne.
static void toucher(const stylet_t *s)
{
    const wave_table_t *t = wave_table();
    if ((s->genre != CIBLE_SURFACE && s->genre != CIBLE_POIGNEE) || s->phase == STYLET_LEVE || !t)
        return;
    page_focus_poser(CASE_POSITION);
    if (s->genre == CIBLE_POIGNEE)
    {
        // Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
        if (s->phase == STYLET_POSE)
            U.prise = son_valeur(R_WAVE_POSITION);
        const int64_t large = (int64_t)(t->a - t->de) * GRAPHE_L;
        const int ecart = large ? (int)((int64_t)(s->x - s->x0) * son()->prise_trames * 100 / large) : 0;
        son_regler(R_WAVE_POSITION, U.prise + (t->envers ? -ecart : ecart));
        return;
    }
    const int x = borner(s->x - GRAPHE_X, 0, GRAPHE_L - 1);
    const int place = wave_place_de(t, (uint32_t)((uint64_t)son()->prise_trames * (uint32_t)x / (GRAPHE_L - 1)));
    son_regler(R_WAVE_POSITION, (place * 100 + 32767) / 65535);
}

// ---------------------------------------------------------------------------
// L'écran du haut

static void dire_case(int id, const char *un, const char *deux, const char *trois)
{
    char v[TEXTE_VALEUR], u[TEXTE_UNITE];
    const reglage_t *r = &REGLAGES[id];
    reglage_texte(id, son_valeur(id), v, u);
    haut_dire(reglage_titre(id), v, u, un, deux, trois, id == R_WAVE_SCAN ? -1 : (son_valeur(id) - r->min) * 1000 / (r->max - r->min));
}

static void dire(void)
{
    const int focus = page_focus(), scan = son_valeur(R_WAVE_SCAN);
    const bool dit = !k_stylet() && !(keysHeld() & KEY_A)
                     && (focus == CASE_SCAN || focus == CASE_RATE || (focus == CASE_DEPTH && scan == WAVE_OFF));
    if (dit && focus == CASE_SCAN)
    {
        static const char *const QUOI[][3] =
        {
            [WAVE_OFF] = { "The cycle stays where", "POSITION puts it.", "" },
            [WAVE_ENV] = { "Each note travels the", "table as its envelope", "opens: the vowel moves." },
            [WAVE_LFO] = { "The LFO sweeps the table", "there and back, around", "POSITION." },
            [WAVE_LOOP] = { "The LFO, as a saw: from", "POSITION on, again and", "again." },
        };
        dire_case(R_WAVE_SCAN, QUOI[scan][0], QUOI[scan][1], QUOI[scan][2]);
    }
    else if (dit && scan == WAVE_OFF)
    {
        // (Leur case a le tiret.)
        haut_dire(reglage_titre(CASES[focus]), "–", "", "SCAN is Off: nothing", "travels the table.", "", -1);
    }
    else if (dit && scan == WAVE_ENV)
    {
        dire_case(R_WAVE_RATE, "How long the envelope", "opens, 10 s at most:", "FLT A of the ENV page.");
    }
    else if (dit)
    {
        dire_case(R_WAVE_RATE, "One turn of the LFO:", "RATE of the LFO page.", "");
    }
    else if (U.dit)
    {
        haut_taire();
    }
    U.dit = dit;
}

static void choisir_la_vue(void)
{
    const int focus = page_focus();
    const bool entiere = focus >= CASE_SCAN && focus <= CASE_SMOOTH;
    if (entiere == U.entiere)
        return;
    U.entiere = entiere;
    haut_vue(entiere ? "table" : "wave_cycle");
}

static void tache(void)
{
    // (Quinze fois par seconde, comme ce qui bouge dans les vues.)
    if (++U.images % VUE_CADENCE == 0)
        relever();
    if (feuille_ouverte())
        return;
    dire();
    choisir_la_vue();
}

static void ouvrir(void)
{
    U.images = 0;
    U.serie = 0;
    U.dit = U.entiere = false;
    relever();
    haut_vue("wave_cycle");
}

static const page_t PAGE_ =
{
    .nom = "synth_wave",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "WAVE",
    .source = POUR(TYPE_WAVE),
    .module = MODULE_OSC,
    .vue = "table",             // celle que montre EXPORT ; ici, selon la case (choisir_la_vue)
    .quoi = { "Single cycles cut from", "the take: which one", "plays, what moves it." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)

// La vue « wave_cycle » : deux périodes du cycle qui joue, en grand. Elle montre ce que la
// page a relevé.

static void vue_dessiner(void)
{
    char titre[40], droite[24];
    if (U.serie)
        snprintf(titre, sizeof(titre), "ONE CYCLE · %d %% OF THE TAKE", U.pour_cent % 1000);
    else
        strcpy(titre, "ONE CYCLE");
    table_note(droite);
    vue_titre(titre, droite);
    for (int b = 0; b < VUE_COLONNES / VUE_BANDE; b++)
    {
        const int x0 = b * VUE_BANDE, x1 = x0 + VUE_BANDE;
        if (!vue_bande(b, sig(sig(2, U.serie), U.serie ? (uint32_t)U.place : 0), x0, x1, NULL))
            continue;
        vue_rect(x0, VUE_AXE, VUE_BANDE, 1, K_FILET);
        for (int x = x0; U.serie && x < x1; x++)
        {
            const int a = VUE_AXE - hauteur(ICI, x, VUE_DEMI_H), c = VUE_AXE - hauteur(ICI, x + 1, VUE_DEMI_H);
            vue_rect(x, c < a ? c + 1 : a, 1, a == c ? 1 : a < c ? c - a : a - c, K_BLANC);
        }
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "wave_cycle",
    .dessiner = vue_dessiner,
};
VUE(VUE_)
