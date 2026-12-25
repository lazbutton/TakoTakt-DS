// TakoTakt Lab : la vue « coupes » de l'écran du haut (fiche T10 ; voir coupes.h).
//
// Planches : Types-Choose, Types-Heard, Kit-Record, Loop-Record.

#include <stdio.h>
#include <string.h>

#include "ui/vues/coupes.h"
#include "ui/vues/mesure.h"

#define PAS 2                   // colonnes par trait
#define BANDE 24                // 12 traits
#define MOT_Y 37                // le haut des capitales, sur l'écran
#define MOT_LARGE 36            // le plus large (« BAR 8 »)
#define MOT_SERRE 12            // deux numéros plus près que cela se toucheraient

static vue_coupes_t C = { .axe = 51, .demi = 35, .tete = -1 };

vue_coupes_t *vue_coupes_neuve(const char *titre, const char *droite)
{
    memset(&C, 0, sizeof(C));
    snprintf(C.titre, sizeof(C.titre), "%s", titre);
    snprintf(C.droite, sizeof(C.droite), "%s", droite);
    C.axe = 51;
    C.demi = 35;
    C.tete = -1;
    return &C;
}

void vue_coupes_trait(int x, int style, int mot, int numero)
{
    if (C.nb >= COUPES_MAX)
        return;
    C.traits[C.nb].x = (int16_t)borner(x, 0, VUE_COLONNES - 1);
    C.traits[C.nb].style = (uint8_t)style;
    C.traits[C.nb].mot = (uint8_t)mot;
    C.traits[C.nb++].numero = (uint8_t)numero;
}

void vue_coupes_mesures(int mesures)
{
    const int temps = 4 * mesures;
    // Au-delà de quatre mesures, « BAR 5 » ne tient plus : le chiffre seul.
    for (int k = 0; k <= temps; k++)
    {
        const bool barre = k % 4 == 0;
        vue_coupes_trait(k * VUE_COLONNES / temps, barre ? COUPE_TIRETS : COUPE_TEMPS,
                         !barre || k == temps ? COUPE_SANS_MOT : mesures > 4 ? COUPE_NUMERO : COUPE_MESURE, k / 4 + 1);
    }
}

void vue_coupes_place(uint32_t place, uint32_t nb, int numero)
{
    const int x = nb ? (int)((uint64_t)place * VUE_COLONNES / nb) - 1 : 0;
    // Le dernier numéro écrit, pour ne pas écrire par-dessus.
    int libre = -MOT_SERRE;
    for (int i = 0; i < C.nb; i++)
        if (C.traits[i].mot != COUPE_SANS_MOT)
            libre = C.traits[i].x;
    vue_coupes_trait(x, COUPE_TIRETS, numero > 0 && x - libre >= MOT_SERRE ? COUPE_NUMERO : COUPE_SANS_MOT, numero);
}

static void dessiner(void)
{
    vue_titre(C.titre, C.droite);
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = sig(sig(16, C.axe), C.demi);
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
            g = sig(g, (uint32_t)C.v[i] | (uint32_t)C.gris[i] << 8);
        for (int k = 0; k < C.nb; k++)
            if (C.traits[k].x >= x0 - MOT_LARGE && C.traits[k].x < x0 + BANDE)
                g = sig(sig(g, (uint32_t)C.traits[k].x), (uint32_t)(C.traits[k].style | C.traits[k].mot << 2 | C.traits[k].numero << 4));
        g = sig(g, C.tete >= x0 && C.tete < x0 + BANDE ? (uint32_t)C.tete + 1 : 0);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, C.axe, BANDE, 1, K_FILET);
        for (int k = 0; k < C.nb; k++)
            if (C.traits[k].style == COUPE_TEMPS && C.traits[k].x >= x0 && C.traits[k].x < x0 + BANDE)
                vue_rect(C.traits[k].x, 0, 1, VUE_DESSIN_H, K_FILET);
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
        {
            const int h = (C.v[i] * C.demi + 127) / 255;
            if (h)
                vue_rect(i * PAS, C.axe - h, 1, 2 * h + 1, C.gris[i] ? K_MARQUE : K_TEXTE);
        }
        for (int k = 0; k < C.nb; k++)
        {
            const int x = C.traits[k].x;
            if (x < x0 - MOT_LARGE || x >= x0 + BANDE)
                continue;
            if (C.traits[k].style == COUPE_TIRETS)
                vue_tirets(x, 2, 4, K_BLANC);
            if (C.traits[k].mot == COUPE_NUMERO)
                k_textef(VUE_X + x + 3, MOT_Y, F_CAP, K_BLANC, "%d", C.traits[k].numero);
            else if (C.traits[k].mot == COUPE_MESURE)
                k_textef(VUE_X + x + 4, MOT_Y, F_CAP, K_SECOND, "BAR %d", C.traits[k].numero);
        }
        if (C.tete >= x0 && C.tete < x0 + BANDE)
            vue_rect(C.tete, 0, 1, VUE_DESSIN_H, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "coupes",
    .dessiner = dessiner,
};
VUE(VUE_)
