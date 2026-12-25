// TakoTakt Lab : la vue « grille » (fiche T13). Planche : Kit-Beat.
//
// Le motif entier (à 32 pas, la moitié où est la lecture) : un rang par coup, le
// rang du coup choisi en blanc, la lecture en trait blanc. Quatre bandes, une
// par temps : la lecture n'en redessine que deux à chaque pas.

#include <stdio.h>

#include "modele/motif.h"
#include "ui/pages.h"
#include "ui/vues/decoupe.h"
#include "ui/vues/grille.h"

#define BANDE_L (VUE_L / 4)

static int depuis;

void vue_grille_depuis(int pas)
{
    depuis = pas;
}

static const char *const MOTIFS[NB_BEATS] = { "FOUR", "BREAK", "TEK", "HALF", "YOURS" };

static void dessiner(void)
{
    const int motif = borner(son_valeur(R_PLAY_BEAT), 0, NB_BEATS - 1);
    const beat_yours_t *yours = (const beat_yours_t *)type_detail()->motif;
    const int total = beat_pas(son_valeur(R_PLAY_STEPS)), n = total < 16 ? total : 16;
    const int debut = total > 16 ? depuis : 0;
    const int coups = kit_nb_coups() > 0 ? kit_nb_coups() : 1;
    const int choisi = borner(son_valeur(R_KIT_HIT), 0, coups - 1);
    const int large = VUE_L / n;
    const int place = beat_place();
    const int tete = place >= debut && place < debut + n ? place - debut : -1;

    char titre[24], droite[16];
    snprintf(titre, sizeof(titre), "BEAT · %s", MOTIFS[motif]);
    snprintf(droite, sizeof(droite), "%d BPM", son_valeur(R_PLAY_TEMPO));
    vue_titre(titre, droite);

    const int par_bande = BANDE_L / large;
    for (int b = 0; b < 4; b++)
    {
        const int premier = b * par_bande;
        uint32_t g = sig(sig(sig(0x4752494Cu, (uint32_t)n), (uint32_t)coups), (uint32_t)(b + 16 * choisi));
        for (int c = 0; c < coups; c++)
            for (int i = premier; i < premier + par_bande; i++)
                g = sig(g, (uint32_t)beat_force(motif, yours, c, debut + i));
        g = sig(g, (uint32_t)(tete >= premier && tete < premier + par_bande ? tete + 1 : 0));
        if (!k_zone(K_CLE(b), g))
            continue;
        const int x0 = VUE_X + b * BANDE_L;
        const decoupe_t d = d_clip_lire();
        d_clip_et(x0, VUE_DESSIN_Y, BANDE_L, VUE_DESSIN_H);
        k_effacer(x0, VUE_DESSIN_Y, BANDE_L, VUE_DESSIN_H);
        // Les temps : quatre pas, et les bouts de la mesure plus clairs.
        for (int i = premier; i <= premier + par_bande && i <= n; i++)
        {
            if (i % 4)
                continue;
            int x = i * large;
            if (x > VUE_L - 1)
                x = VUE_L - 1;
            d_rect(VUE_X + x, VUE_DESSIN_Y, 1, VUE_DESSIN_H, i % 16 == 0 || i == n ? K_MARQUE : K_FILET);
        }
        for (int c = 0; c < coups; c++)
        {
            const int y = VUE_DESSIN_Y + 2 + c * 84 / coups, h = 84 / coups;
            const int haut = h - 5 < 2 ? 2 : h - 5;
            for (int i = premier; i < premier + par_bande; i++)
            {
                const int x = VUE_X + i * large;
                if (beat_force(motif, yours, c, debut + i))
                    d_rect(x + 2, y + 2, large - 4, haut, c == choisi ? K_BLANC : K_SECOND);
                else
                    d_rect(x + large / 2 - 1, y + h / 2 - 1, 2, 2, K_MARQUE);
            }
        }
        if (tete >= premier && tete < premier + par_bande)
            d_rect(VUE_X + tete * large + large / 2, VUE_DESSIN_Y, 1, VUE_DESSIN_H, K_BLANC);
        d_clip_remettre(d);
    }
}

static const vue_t VUE_ =
{
    .nom = "grille",
    .dessiner = dessiner,
};
VUE(VUE_)
