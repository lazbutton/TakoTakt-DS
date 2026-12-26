// TakoTakt Lab : la page push_space (fiche L17), l'espace.
//
// Planche : Push-Space. Les premiers échos (PRE les retarde, SIZE les écarte),
// puis la queue qui s'éteint : DECAY dit jusqu'où (le trait en tirets, et sa
// durée). Le carré, sur la queue près de ce trait, se tire en travers : DECAY.
// C'est un dessin de ce que font les réglages, pas la réponse de la réverbe.
// Module éteint : en gris.

#include <stdio.h>
#include <string.h>

#include "ui/pages/push_graphe.h"
#include "ui/vues/mesure.h"     // exp2_q16

static const int16_t CASES[] =
{
    R_SPACE_TYPE, R_SPACE_SIZE, R_SPACE_DECAY, R_SPACE_DAMP, R_SPACE_PRE, R_SPACE_MIX,
};
enum { CASE_DECAY = 2 };

#define INTER 3                 // le module SPACE
#define SOL 62                  // le silence, depuis le haut du graphe
#define QUEUE_HAUT 30           // la queue à son départ
#define NB_ECHOS 5

// Les échos d'une salle moyenne sans retard, en colonnes ; la queue part à 38.
static const uint8_t ECHOS[NB_ECHOS] = { 4, 12, 17, 25, 31 };
static const uint8_t HAUTEURS[NB_ECHOS] = { 50, 34, 40, 26, 30 };
#define QUEUE_BASE 38

static struct
{
    uint8_t y[GRAPHE_L];        // la queue, colonne par colonne
    bool allume;
    int avance, ecart;          // PRE et SIZE, en colonnes et en centièmes
    int debut, fin;             // le départ de la queue, la colonne de DECAY
    char duree[64];
} G;

// DECAY (0 à 100) à sa colonne : 2 par cran jusqu'à 3,2 s (64), puis un peu plus
// serré jusqu'à 236 à 12 s.
static int colonne_de(int v)
{
    return v <= 64 ? 64 + 2 * v : 192 + (v - 64) * 44 / 36;
}

static int decay_de(int x)
{
    return x <= 192 ? (x - 64 + 1) / 2 : 64 + ((x - 192) * 36 + 22) / 44;
}

// La queue à la colonne x : à DECAY, il en reste 2^-3,5.
static int queue_a(int x)
{
    uint32_t r = exp2_q16(-(x - G.debut) * 896 / (G.fin - G.debut));
    return SOL - (int)((QUEUE_HAUT * r + 32768) >> 16);
}

static int colonne_du_carre(void)
{
    int x = G.fin - 10;
    return x > G.debut ? x : G.debut + 1;
}

static void preparer(void)
{
    G.avance = son_valeur(R_SPACE_PRE) / 10;
    G.ecart = 40 + son_valeur(R_SPACE_SIZE);
    G.debut = G.avance + QUEUE_BASE * G.ecart / 100;
    G.fin = colonne_de(son_valeur(R_SPACE_DECAY));
    G.allume = son_pousse(son(), INTER);
}

static void calculer(void)
{
    for (int x = G.debut; x < GRAPHE_L; x++)
    {
        G.y[x] = (uint8_t)queue_a(x);
        if (x % 48 == 47)
            k_souffler();
    }
    char valeur[40], unite[16];
    reglage_texte(R_SPACE_DECAY, son_valeur(R_SPACE_DECAY), valeur, unite);
    snprintf(G.duree, sizeof(G.duree), "%s %s", valeur, strcmp(unite, "s") ? unite : "S");
}

static void dessin(void)
{
    couleur_t echo = G.allume ? K_TEXTE : K_MARQUE, trait = G.allume ? K_BLANC : K_MARQUE;
    k_filet(GRAPHE_X, GRAPHE_Y + SOL, GRAPHE_L);
    for (int i = 0; i < NB_ECHOS; i++)
        d_rect(GRAPHE_X + G.avance + ECHOS[i] * G.ecart / 100, GRAPHE_Y + SOL - HAUTEURS[i], 1, HAUTEURS[i], echo);
    // La queue : son aire, puis le trait.
    for (int x = G.debut; x < GRAPHE_L; x++)
        d_rect(GRAPHE_X + x, GRAPHE_Y + G.y[x], 1, SOL - G.y[x], K_NUIT);
    for (int x = G.debut; x < GRAPHE_L - 1; x++)
    {
        int a = G.y[x], b = G.y[x + 1];
        d_rect(GRAPHE_X + x, GRAPHE_Y + a, 1, b > a ? b - a : 1, trait);
    }
    d_rect(GRAPHE_X + GRAPHE_L - 1, GRAPHE_Y + G.y[GRAPHE_L - 1], 1, 1, trait);
    k_tirets(GRAPHE_X + G.fin, GRAPHE_Y + 4, GRAPHE_X + G.fin, GRAPHE_Y + SOL - 1, 2, 4, K_SECOND);
    int x = colonne_du_carre();
    k_poignee(0, GRAPHE_X + x, GRAPHE_Y + G.y[x], true);
    k_texte(12, 31, F_CAP, K_SECOND, "FIRST ECHOES");
    // La durée, à droite du trait, ou à sa gauche s'il est au bord.
    int w = k_largeur(F_CAP, G.duree), tx = GRAPHE_X + G.fin + 6;
    if (tx + w > GRAPHE_X + GRAPHE_L)
        tx = GRAPHE_X + G.fin - 6 - w;
    k_texte(tx, 52, F_CAP, K_SECOND, G.duree);
}

static void dessiner(void)
{
    preparer();
    uint32_t g = sig(sig(sig(0x53504143u, (uint32_t)G.avance), (uint32_t)G.ecart), (uint32_t)son_valeur(R_SPACE_DECAY));
    if (push_graphe(INTER, sig(g, k_tenu(CIBLE_POIGNEE, 0))))
    {
        calculer();
        push_dessiner(dessin);
    }
    int x = colonne_du_carre();
    push_poignee_cible(0, GRAPHE_X + x, GRAPHE_Y + queue_a(x));
}

// Où était le trait de DECAY quand le stylet a pris le carré : il se tire de là.
static int decay_pris;

static void toucher(const stylet_t *s)
{
    if (push_basculer(s, INTER) || s->genre != CIBLE_POIGNEE || s->id != 0)
        return;
    if (s->phase == STYLET_POSE)
    {
        decay_pris = son_valeur(R_SPACE_DECAY);
        page_focus_poser(CASE_DECAY);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dx = s->x - s->x0;
        son_regler(R_SPACE_DECAY, dx ? decay_de(borner(colonne_de(decay_pris) + dx, 64, 236)) : decay_pris);
    }
}

static const page_t PAGE_ =
{
    .nom = "push_space",
    .lieu = LIEU_PUSH,
    .rang = 3,
    .rail = "SPACE",
    .source = POUR_TOUTES,
    .module = MODULE_SPACE,
    .vue = "niveau",
    .quoi = { "A room, a hall, a plate", "or a cloud around", "the sound." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
