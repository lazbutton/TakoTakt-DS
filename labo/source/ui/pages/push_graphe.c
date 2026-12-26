// TakoTakt Lab : ce que partagent les pages de PUSH (voir push_graphe.h).

#include "ui/pages/push_graphe.h"

// L'interrupteur, à (220, 27) : sa cible, et la pastille que k_inter y dessine.
#define INTER_X 220
#define INTER_Y 27
#define INTER_L 28
#define INTER_H 22
#define PASTILLE_Y (INTER_Y + 4)
#define PASTILLE_H 13
// La zone du graphe : jusqu'au haut du cadre des cases.
#define ZONE_Y PAGE_Y
#define ZONE_FIN (CASES_Y - 2)

bool push_graphe(int module, uint32_t signature)
{
    bool allume = son_pousse(son(), module);
    // La pastille d'abord : la zone du graphe la contourne, et remet ce que
    // l'interrupteur a effacé autour d'elle quand il change.
    k_inter(module, INTER_X, INTER_Y, allume);
    return k_zone(K_CLE(1), sig(signature, allume));
}

static void passe(int x, int y, int l, int h, void (*dessin)(void))
{
    decoupe_t d = d_clip_lire();
    d_clip_et(x, y, l, h);
    k_effacer(0, ZONE_Y, LARGEUR, ZONE_FIN - ZONE_Y);
    dessin();
    d_clip_remettre(d);
}

void push_dessiner(void (*dessin)(void))
{
    passe(0, ZONE_Y, INTER_X, ZONE_FIN - ZONE_Y, dessin);
    passe(INTER_X, ZONE_Y, LARGEUR - INTER_X, PASTILLE_Y - ZONE_Y, dessin);
    passe(INTER_X, PASTILLE_Y + PASTILLE_H, LARGEUR - INTER_X, ZONE_FIN - PASTILLE_Y - PASTILLE_H, dessin);
}

bool push_basculer(const stylet_t *s, int module)
{
    if (s->genre != CIBLE_INTER || s->id != module)
        return false;
    if (k_appui(s, CIBLE_INTER, module))
        son_regler(reglage_inter(module), !son_pousse(son(), module));
    return true;
}

void push_courbe(const uint8_t *y, int n, couleur_t c, int plein, int pas)
{
    // Chaque colonne rejoint celle d'après.
    decoupe_t d = d_clip_lire();
    int de = d.x0 > GRAPHE_X ? d.x0 - GRAPHE_X : 0, fin = d.x1 - GRAPHE_X < n ? d.x1 - GRAPHE_X : n;
    for (int x = de, k = de % pas; x < fin; x++, k = k + 1 == pas ? 0 : k + 1)
    {
        if (k >= plein)
            continue;
        int a = y[x], b = y[x + 1];
        if (b > a)
            d_rect(GRAPHE_X + x, GRAPHE_Y + a, 1, b - a, c);
        else if (b < a)
            d_rect(GRAPHE_X + x, GRAPHE_Y + b + 1, 1, a - b, c);
        else
            d_rect(GRAPHE_X + x, GRAPHE_Y + a, 1, 1, c);
    }
}

void push_poignee_cible(int id, int x, int y)
{
    int x0 = x - CIBLE_MIN_L / 2, y0 = y - CIBLE_MIN_H / 2;
    // Sur la pastille, elle la prendrait au stylet : un carré passe devant.
    if (x0 + CIBLE_MIN_L > INTER_X && y0 < INTER_Y + INTER_H)
        x0 = INTER_X - CIBLE_MIN_L;
    if (y0 > CASES_Y - 1 - CIBLE_MIN_H)
        y0 = CASES_Y - 1 - CIBLE_MIN_H;
    k_cible(CIBLE_POIGNEE, id, x0, y0, CIBLE_MIN_L, CIBLE_MIN_H);
}
