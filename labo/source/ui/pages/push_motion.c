// TakoTakt Lab : la page push_motion (fiche L17), les deux mouvements.
//
// Planche : Push-Motion. Les deux courbes sur une boucle (EXPORT › LOOP),
// d'après mouvement_valeur : la première en trait plein, la seconde en tirets.
// Leur hauteur suit la racine de DEPTH, comme dans la vue d'en haut. Le carré,
// sur la première, se tire en hauteur : 1 DEPTH. Module éteint : en gris.

#include <stdio.h>

#include "moteur/mouvement.h"
#include "ui/pages/push_graphe.h"
#include "ui/vues/mesure.h"     // racine

static const int16_t CASES[] =
{
    R_MOTION_1_TO, R_MOTION_1_SHAPE, R_MOTION_1_TURNS, R_MOTION_1_DEPTH, R_MOTION_2_TO, R_MOTION_2_SHAPE, R_MOTION_2_TURNS,
    R_MOTION_2_DEPTH,
};
enum { CASE_PROFONDEUR = 3 };

#define INTER 1                 // le module MOTION
#define ZERO 38                 // depuis le haut du graphe
#define AMPLITUDE_MAX 26        // à DEPTH 100

static struct
{
    uint8_t y[NB_MOUVEMENTS][GRAPHE_L + 1];
    bool seconde;               // la seconde a une profondeur
    bool allume;
    int colonne;                // celle du carré
    char boucle[32];
} G;

static int amplitude(int profondeur)
{
    return (int)((racine((uint64_t)profondeur * 67600u) + 50) / 100);
}

static int profondeur_de(int a)
{
    return (a * a * 100 + 338) / 676;
}

static mouvement_t mouvement(int k)
{
    int r = k ? R_MOTION_2_TO : R_MOTION_1_TO;
    return (mouvement_t){ .vers = (uint8_t)son_valeur(r), .allure = (uint8_t)son_valeur(r + 1),
                          .tours = (uint8_t)son_valeur(r + 2), .profondeur = (uint8_t)son_valeur(r + 3) };
}

// La colonne du carré : où la première courbe est à son plus haut dans son
// premier tour (la scie, aux trois quarts : son bout collerait à la pastille).
static int colonne_du_carre(void)
{
    mouvement_t m = mouvement(0);
    int tours = MOUVEMENT_TOURS[borner(m.tours, 0, NB_TOURS - 1)];
    int quart = m.allure == ALLURE_TRIANGLE ? 2 : m.allure == ALLURE_SCIE ? 3 : 1;
    return quart * GRAPHE_L / (4 * tours);
}

static int ligne(int32_t v, int a)
{
    return ZERO - (int)((v * a + (v < 0 ? -16384 : 16384)) / 32768);
}

static void calculer(void)
{
    int ms = loi_boucle_ms(son_valeur(R_EXPORT_LOOP));
    int blocs = (int)(TRAMES_MS(ms) / BLOC);
    for (int k = 0; k < NB_MOUVEMENTS; k++)
    {
        mouvement_t m = mouvement(k);
        int a = amplitude(m.profondeur);
        if (k)
            G.seconde = m.profondeur > 0;
        for (int x = 0; x <= GRAPHE_L; x++)
        {
            // Le bord droit est le dernier bloc : la valeur juste avant de reprendre.
            int bloc = x * blocs / GRAPHE_L;
            G.y[k][x] = (uint8_t)ligne(mouvement_valeur(&m, bloc < blocs ? bloc : blocs - 1, blocs), a);
            if (x % 48 == 47)
                k_souffler();
        }
    }
    snprintf(G.boucle, sizeof(G.boucle), "ONE LOOP · %d.0 S", ms / 1000);
}

static void dessin(void)
{
    k_filet(GRAPHE_X, GRAPHE_Y + ZERO, GRAPHE_L);
    d_rect(GRAPHE_X, GRAPHE_Y + 12, 1, 52, K_MARQUE);
    d_rect(GRAPHE_X + GRAPHE_L - 1, GRAPHE_Y + 12, 1, 52, K_MARQUE);
    if (G.seconde)
        push_courbe(G.y[1], GRAPHE_L, G.allume ? K_SECOND : K_MARQUE, 3, 6);
    push_courbe(G.y[0], GRAPHE_L, G.allume ? K_BLANC : K_MARQUE, 1, 1);
    k_poignee(0, GRAPHE_X + G.colonne, GRAPHE_Y + G.y[0][G.colonne], true);
    k_texte(12, 31, F_CAP, K_SECOND, G.boucle);
}

static void dessiner(void)
{
    uint32_t g = sig(sig(0x4D4F5449u, (uint32_t)son_valeur(R_EXPORT_LOOP)), k_tenu(CIBLE_POIGNEE, 0));
    for (int r = R_MOTION_1_TO; r <= R_MOTION_2_DEPTH; r++)
        g = sig(g, (uint32_t)son_valeur(r));
    G.allume = son_pousse(son(), INTER);
    G.colonne = colonne_du_carre();
    if (push_graphe(INTER, g))
    {
        calculer();
        push_dessiner(dessin);
    }
    // La place du carré, sans attendre que la zone se redessine.
    mouvement_t m = mouvement(0);
    int blocs = (int)(TRAMES_MS(loi_boucle_ms(son_valeur(R_EXPORT_LOOP))) / BLOC);
    int32_t v = mouvement_valeur(&m, G.colonne * blocs / GRAPHE_L, blocs);
    push_poignee_cible(0, GRAPHE_X + G.colonne, GRAPHE_Y + ligne(v, amplitude(m.profondeur)));
}

// Ce que valait 1 DEPTH quand le stylet a pris le carré : il se tire de là. La
// scie n'y est qu'à mi-hauteur : deux crans d'amplitude par ligne.
static int profondeur_prise;

static void toucher(const stylet_t *s)
{
    if (push_basculer(s, INTER) || s->genre != CIBLE_POIGNEE || s->id != 0)
        return;
    if (s->phase == STYLET_POSE)
    {
        profondeur_prise = son_valeur(R_MOTION_1_DEPTH);
        page_focus_poser(CASE_PROFONDEUR);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dy = s->y - s->y0;
        if (son_valeur(R_MOTION_1_SHAPE) == ALLURE_SCIE)
            dy *= 2;
        son_regler(R_MOTION_1_DEPTH,
                   dy ? profondeur_de(borner(amplitude(profondeur_prise) - dy, 0, AMPLITUDE_MAX)) : profondeur_prise);
    }
}

static const page_t PAGE_ =
{
    .nom = "push_motion",
    .lieu = LIEU_PUSH,
    .rang = 1,
    .rail = "MOTION",
    .source = POUR_TOUTES,
    .module = MODULE_MOTION,
    .vue = "mouvement",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
