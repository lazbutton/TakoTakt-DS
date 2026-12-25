// TakoTakt Lab : la page push_stack (fiche L17), la pile.
//
// Planche : Push-Stack. Les voix d'une note en points, sur leur diagonale : à
// places égales d'un bord à l'autre (WIDTH), et de part et d'autre de la note
// (DETUNE), la voix du milieu plus grosse. Le carré, au bout de la diagonale,
// se tire en hauteur : DETUNE. Module éteint : les points en gris.

#include "ui/pages/push_graphe.h"
#include "ui/vues/mesure.h"     // racine

static const int16_t CASES[] =
{
    R_STACK_VOICES, R_STACK_DETUNE, R_STACK_WIDTH, R_STACK_DRIFT, R_STACK_LOW_OCT, R_STACK_HIGH_OCT, R_STACK_PHASE,
};
enum { CASE_DETUNE = 1 };

#define INTER 0                 // le module de la pile
#define CENTRE_X 120            // depuis le coin du graphe
#define CENTRE_Y 36
#define EXT_MAX 27              // la hauteur à DETUNE 50

// La demi-largeur : un pixel par cran de WIDTH jusqu'à 80, puis moins, pour
// que le bout de la diagonale reste à gauche de la pastille.
static int demi_largeur(int w)
{
    return w <= 80 ? w : 80 + (w - 80) / 5;
}

// La hauteur d'un bout de la diagonale : en racine de DETUNE, pour qu'un petit
// écart se voie (18 c : 16 lignes).
static int hauteur(int detune)
{
    return (int)((racine((uint64_t)detune * 142222u) + 50) / 100);
}

static int detune_de(int h)
{
    return (h * h * 9 + 64) / 128;
}

// Arrondi au plus près, des deux côtés de zéro.
static int diviser(int a, int b)
{
    return (a < 0 ? a - b / 2 : a + b / 2) / b;
}

static struct
{
    int voix, l, h;
    bool allume;
} G;

// La voix i sur n : de −1 à +1 sur « n − 1 » ; seule, au milieu.
static void place(int i, int *x, int *y)
{
    int pos = G.voix < 2 ? 0 : 2 * i - (G.voix - 1), sur = G.voix < 2 ? 1 : G.voix - 1;
    *x = GRAPHE_X + CENTRE_X + diviser(pos * G.l, sur);
    *y = GRAPHE_Y + CENTRE_Y - diviser(pos * G.h, sur);
}

static void bout(int *x, int *y)
{
    *x = GRAPHE_X + CENTRE_X + G.l;
    *y = GRAPHE_Y + CENTRE_Y - G.h;
}

static void dessin(void)
{
    k_filet(GRAPHE_X, GRAPHE_Y + CENTRE_Y, GRAPHE_L);
    k_tirets(GRAPHE_X + CENTRE_X, GRAPHE_Y + 6, GRAPHE_X + CENTRE_X, GRAPHE_Y + 65, 1, 4, K_FILET);
    // La diagonale, un point sur quatre.
    int n = G.l > G.h ? G.l : G.h;
    for (int i = 0; i <= 2 * n; i += 4)
        d_rect(GRAPHE_X + CENTRE_X - G.l + (n ? diviser(i * G.l, n) : 0), GRAPHE_Y + CENTRE_Y + G.h - (n ? diviser(i * G.h, n) : 0),
               1, 1, K_MARQUE);
    couleur_t c = G.allume ? K_BLANC : K_SECOND;
    for (int i = 0; i < G.voix; i++)
    {
        int x, y;
        place(i, &x, &y);
        // La dernière voix est le carré lui-même.
        if (G.voix > 1 && i == G.voix - 1)
            continue;
        if (2 * i == G.voix - 1)
            d_arrondi(x - 3, y - 3, 7, 7, 3, c);
        else
            d_arrondi(x - 2, y - 2, 5, 5, 2, c);
    }
    int x, y;
    bout(&x, &y);
    k_poignee(0, x, y, true);
    k_texte(12, 31, F_CAP, K_SECOND, "UP, DETUNE");
    k_texte(12, 86, F_CAP, K_SECOND, "L");
    k_texte_droite(244, 86, F_CAP, K_SECOND, "R");
}

static void dessiner(void)
{
    G.voix = son_valeur(R_STACK_VOICES);
    G.l = demi_largeur(son_valeur(R_STACK_WIDTH));
    G.h = hauteur(son_valeur(R_STACK_DETUNE));
    G.allume = son_pousse(son(), INTER);
    uint32_t g = sig(sig(sig(0x53544143u, (uint32_t)G.voix), (uint32_t)G.l), (uint32_t)G.h);
    if (push_graphe(INTER, sig(g, k_tenu(CIBLE_POIGNEE, 0))))
        push_dessiner(dessin);
    int x, y;
    bout(&x, &y);
    push_poignee_cible(0, x, y);
}

// Ce que valait DETUNE quand le stylet a pris le carré : il se tire de là.
static int detune_pris;

static void toucher(const stylet_t *s)
{
    if (push_basculer(s, INTER) || s->genre != CIBLE_POIGNEE || s->id != 0)
        return;
    if (s->phase == STYLET_POSE)
    {
        detune_pris = son_valeur(R_STACK_DETUNE);
        page_focus_poser(CASE_DETUNE);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dy = s->y - s->y0;
        son_regler(R_STACK_DETUNE, dy ? detune_de(borner(hauteur(detune_pris) - dy, 0, EXT_MAX)) : detune_pris);
    }
}

static const page_t PAGE_ =
{
    .nom = "push_stack",
    .lieu = LIEU_PUSH,
    .rang = 0,
    .rail = "STACK",
    .source = POUR_TOUTES,
    .module = MODULE_STACK,
    .vue = "champ",
    .quoi = { "Up to seven voices", "a note, detuned", "and spread wide." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
