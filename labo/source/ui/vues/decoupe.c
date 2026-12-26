// TakoTakt Lab : la vue « decoupe » (fiche T13). Planche : Kit-Pads.
//
// La prise entière d'un kit, ses coupes en tirets, numérotées ; le coup choisi en
// blanc, les autres en gris, ce qui est hors des coups en gris sombre. Quatre
// bandes : une prise coupée à seize coups reste courte à dessiner.

#include <stdio.h>

#include "ui/pages.h"
#include "ui/vues/decoupe.h"

#define TRAITS_BANDE (PRISE_TRAITS / 4)
#define BANDE_L (2 * TRAITS_BANDE)
#define AXE_Y (VUE_DESSIN_Y + 51)
#define ONDE_H 70

static int choisi = -1;

void vue_decoupe_choisir(int coup)
{
    choisi = coup;
}

// Les bords des coups sur 240 pixels : bords[0] … bords[n]. Les coups se suivent
// dans le sample, à la longueur de leur zone, à partir de START.
static int bords_px(int bords[SAMPLE_ZONES_MAX + 1])
{
    uint32_t nb = 0;
    const int n = kit_nb_coups();
    if (!n || !prise_gardee(&nb) || !nb)
        return 0;
    const sample_t *s = prise_cuite();
    uint64_t ou = (uint64_t)son_valeur(R_REC_START) * prise_freq() / 100;
    for (int k = 0; k <= n; k++)
    {
        const uint64_t x = ou * VUE_L / nb;
        bords[k] = x > VUE_L - 1 ? VUE_L - 1 : (int)x;
        if (k < n)
            ou += s->zones[k].tete;
    }
    return n;
}

static void dessiner(void)
{
    int bords[SAMPLE_ZONES_MAX + 1];
    const int n = bords_px(bords);
    const uint8_t *traits = prise_traits();
    const int tenu = choisi < n ? choisi : -1;

    char titre[24] = "THE KIT", droite[20] = "";
    if (n)
    {
        char de[8], a[8];
        snprintf(titre, sizeof(titre), "THE KIT · %d HIT%s", n, n > 1 ? "S" : "");
        texte_note(kit_note(0), de);
        texte_note(kit_note(n - 1), a);
        snprintf(droite, sizeof(droite), "%s – %s", de, a);
    }
    vue_titre(titre, droite);

    for (int b = 0; b < 4; b++)
    {
        const int x0 = b * BANDE_L;
        uint32_t g = sig(sig(sig(0x44454355u, (uint32_t)n), (uint32_t)(tenu + 1)), (uint32_t)b);
        for (int k = 0; k <= n; k++)
            g = sig(g, (uint32_t)bords[k]);
        for (int i = b * TRAITS_BANDE; i < (b + 1) * TRAITS_BANDE; i++)
            g = sig(g, traits[i]);
        if (!k_zone(K_CLE(b), g))
            continue;
        const decoupe_t d = d_clip_lire();
        d_clip_et(VUE_X + x0, VUE_DESSIN_Y, BANDE_L, VUE_DESSIN_H);
        k_effacer(VUE_X + x0, VUE_DESSIN_Y, BANDE_L, VUE_DESSIN_H);
        d_rect(VUE_X + x0, AXE_Y, BANDE_L, 1, K_FILET);
        for (int i = b * TRAITS_BANDE; i < (b + 1) * TRAITS_BANDE; i++)
        {
            const int x = 2 * i + 1, h = traits[i] * ONDE_H / 255;
            couleur_t c = K_MARQUE;
            if (n && x >= bords[0] && x <= bords[n])
                c = tenu < 0 ? K_TEXTE : x >= bords[tenu] && x < bords[tenu + 1] ? K_BLANC : K_SECOND;
            d_rect(VUE_X + x, AXE_Y - h / 2, 1, h + 1, c);
        }
        for (int k = 0; k < n; k++)
        {
            const couleur_t c = tenu < 0 || tenu == k ? K_BLANC : K_MARQUE;
            const int x = VUE_X + bords[k];
            k_tirets(x, VUE_DESSIN_Y, x, VUE_DESSIN_Y + VUE_DESSIN_H - 1, 2, 4, c);
        }
        // Les numéros : ceux dont le texte touche la bande, découpés par elle.
        for (int k = 0; k < n; k++)
        {
            char t[12];
            snprintf(t, sizeof(t), "%d", k + 1);
            const int x = VUE_X + bords[k] + 3;
            if (x + 12 > VUE_X + x0 && x < VUE_X + x0 + BANDE_L)
                k_texte(x, 37, F_CAP, tenu < 0 || tenu == k ? K_BLANC : K_SECOND, t);
        }
        d_clip_remettre(d);
    }
}

static const vue_t VUE_ =
{
    .nom = "decoupe",
    .dessiner = dessiner,
};
VUE(VUE_)
