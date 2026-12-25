// TakoTakt Lab : la page push_chorus (fiche L17), les trois retards.
//
// Planche : Push-Chorus. Les trois retards, à un tiers de tour l'un de l'autre,
// sur une boucle : RATE y fait des tours entiers (effets_chorus_tours), leur
// hauteur suit DEPTH. Le carré, au sommet du premier tour, se tire en hauteur :
// DEPTH. La croix sur RATE, le haut dit les tours par boucle. Module éteint :
// en gris.

#include <stdio.h>
#include <string.h>

#include "moteur/effets.h"
#include "moteur/mouvement.h"   // mouvement_valeur : un sinus
#include "ui/pages/push_graphe.h"
#include "ui/vues/mesure.h"     // racine

static const int16_t CASES[] =
{
    R_CHORUS_TYPE, R_CHORUS_RATE, R_CHORUS_DEPTH, R_CHORUS_WIDTH, R_CHORUS_MIX,
};
enum { CASE_RATE = 1, CASE_DEPTH = 2 };

#define INTER 2                 // le module CHORUS
#define ZERO 34                 // depuis le haut du graphe
#define AMPLITUDE_MAX 25        // à DEPTH 100

static struct
{
    uint8_t y[3][GRAPHE_L + 1];
    bool allume;
    int tours, amplitude;
} G;

static int amplitude(int profondeur)
{
    return (int)((racine((uint64_t)profondeur * 62500u) + 50) / 100);
}

static int profondeur_de(int a)
{
    return (a * a * 100 + 312) / 625;
}

// Les tours que RATE fait dans la boucle (au moins un).
static int tours(void)
{
    uint32_t trames = TRAMES_MS(loi_boucle_ms(son_valeur(R_EXPORT_LOOP))) / BLOC * BLOC;
    int n = effets_chorus_tours(loi_chorus_chz(son_valeur(R_CHORUS_RATE)), trames);
    return n < 1 ? 1 : n;
}

static void carre(int *x, int *y)
{
    *x = GRAPHE_X + GRAPHE_L / 4 / G.tours;
    *y = GRAPHE_Y + ZERO - G.amplitude;
}

static void calculer(void)
{
    static const mouvement_t SINUS = { .allure = ALLURE_SINUS };
    for (int k = 0; k < 3; k++)
    {
        for (int x = 0; x <= GRAPHE_L; x++)
        {
            int phase = (int)(((int64_t)x * G.tours * 65536 / GRAPHE_L + k * 65536 / 3) % 65536);
            int32_t v = mouvement_valeur(&SINUS, phase, 65536);
            G.y[k][x] = (uint8_t)(ZERO - (v * G.amplitude + (v < 0 ? -16384 : 16384)) / 32768);
            if (x % 48 == 47)
                k_souffler();
        }
    }
}

static void dessin(void)
{
    k_filet(GRAPHE_X, GRAPHE_Y + ZERO, GRAPHE_L);
    for (int k = 2; k >= 1; k--)
        push_courbe(G.y[k], GRAPHE_L, G.allume ? K_SECOND : K_MARQUE, 2, 5);
    push_courbe(G.y[0], GRAPHE_L, G.allume ? K_BLANC : K_MARQUE, 1, 1);
    int x, y;
    carre(&x, &y);
    k_poignee(0, x, y, true);
    k_texte(12, 31, F_CAP, K_SECOND, "THREE DELAYS, A THIRD APART");
}

static void dessiner(void)
{
    G.tours = tours();
    G.amplitude = amplitude(son_valeur(R_CHORUS_DEPTH));
    G.allume = son_pousse(son(), INTER);
    uint32_t g = sig(sig(sig(0x43484F52u, (uint32_t)G.tours), (uint32_t)G.amplitude), k_tenu(CIBLE_POIGNEE, 0));
    if (push_graphe(INTER, g))
    {
        calculer();
        push_dessiner(dessin);
    }
    int x, y;
    carre(&x, &y);
    push_poignee_cible(0, x, y);
}

// La croix sur RATE : le haut dit les tours par boucle. Sous le stylet, le
// socle garde la place pour la valeur d'avant.
static void tache(void)
{
    int v = son_valeur(R_CHORUS_RATE);
    if (page_focus() != CASE_RATE || (k_stylet() && son_geste_en_cours() && son_avant(R_CHORUS_RATE) != v))
    {
        haut_taire();
        return;
    }
    char valeur[40], unite[16], note[40];
    reglage_texte(R_CHORUS_RATE, v, valeur, unite);
    int n = tours();
    snprintf(note, sizeof(note), "%d turn%s a loop", n, n > 1 ? "s" : "");
    haut_dire("RATE", valeur, unite, note, "Rates snap to the", "loop, like MOTION.", v * 10);
}

// Ce que valait DEPTH quand le stylet a pris le carré : il se tire de là.
static int profondeur_prise;

static void toucher(const stylet_t *s)
{
    if (push_basculer(s, INTER) || s->genre != CIBLE_POIGNEE || s->id != 0)
        return;
    if (s->phase == STYLET_POSE)
    {
        profondeur_prise = son_valeur(R_CHORUS_DEPTH);
        page_focus_poser(CASE_DEPTH);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dy = s->y - s->y0;
        son_regler(R_CHORUS_DEPTH,
                   dy ? profondeur_de(borner(amplitude(profondeur_prise) - dy, 0, AMPLITUDE_MAX)) : profondeur_prise);
    }
}

static const page_t PAGE_ =
{
    .nom = "push_chorus",
    .lieu = LIEU_PUSH,
    .rang = 2,
    .rail = "CHORUS",
    .source = POUR_TOUTES,
    .module = MODULE_CHORUS,
    .vue = "champ",
    .quoi = { "Three moving delays:", "a wider sound,", "never still." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
