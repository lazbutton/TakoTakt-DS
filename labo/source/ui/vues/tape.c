// TakoTakt Lab : la vue « tape » de l'écran du haut (fiche T21) : toute la bande,
// ses bornes, et la place de la tête tant qu'une note la joue. Planches :
// Tape-Page, Tape-Play. Voir tape.h.

#include <stdio.h>

#include "modele/prise_cuite.h"
#include "ui/vues/mesure.h"
#include "ui/vues/tape.h"

#define TRAITS PRISE_TRAITS         // un tous les deux pixels
#define MILIEU 44                   // dans le dessin
#define DEMI 40
#define BANDE VUE_BANDE
#define ZONE 110                    // les clés de ses bandes

static struct
{
    char titre[32], droite[32];
    bool cadence;
    int de, a;                      // les colonnes de START et de END
    int tete;                       // celle de la tête ; −1 : rien ne joue
} D = { .titre = "THE TAPE", .a = VUE_L, .tete = -1 };

void vue_tape_dire(const char *titre, bool cadence)
{
    snprintf(D.titre, sizeof(D.titre), "%s", titre);
    D.cadence = cadence;
}

static void tache(void)
{
    uint32_t total;
    const int16_t *pcm = prise_gardee(&total);
    D.de = 0;
    D.a = VUE_L;
    D.tete = -1;
    D.droite[0] = '\0';
    if (!pcm || !total)
        return;
    uint32_t bords[TRANCHES_MAX + 1];
    const int n = prise_tranches(bords);
    if (n > 0)
    {
        D.de = (int)((uint64_t)bords[0] * VUE_L / total);
        D.a = (int)((uint64_t)bords[n] * VUE_L / total);
    }
    const int t = prise_tete();
    if (t >= 0 && (uint32_t)t < total)
        D.tete = (int)((uint64_t)t * VUE_L / total);
    const uint32_t freq = prise_freq();
    const unsigned d = (unsigned)(((uint64_t)total * 10 + freq / 2) / freq);
    snprintf(D.droite, sizeof(D.droite), "%u.%u S%s", d / 10, d % 10,
             !D.cadence ? "" : freq > 24000 ? " · 32 K" : " · 16 K");
}

static void dessiner(void)
{
    vue_titre(D.titre, D.droite);
    uint32_t total;
    const bool prise = prise_gardee(&total) != NULL && total;
    const uint8_t *traits = prise_traits();
    for (int x0 = 0; x0 < VUE_L; x0 += BANDE)
    {
        const bool ici = D.tete >= x0 && D.tete < x0 + BANDE;
        uint32_t g = sig(sig(0x54415045u, (uint32_t)prise), ici ? (uint32_t)D.tete + 1 : 0);
        for (int i = x0 / 2; i < (x0 + BANDE) / 2; i++)
        {
            const int x = 2 * i + 1;
            g = sig(g, (uint32_t)(prise ? traits[i] : 0) | (uint32_t)(x >= D.de && x < D.a) << 8);
        }
        if (!vue_bande(ZONE + x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        for (int i = x0 / 2; prise && i < (x0 + BANDE) / 2; i++)
        {
            const int x = 2 * i + 1, v = (traits[i] * DEMI + 127) / 255;
            if (v)
                vue_rect(x, MILIEU - v, 1, 2 * v + 1, x >= D.de && x < D.a ? K_TEXTE : K_MARQUE);
        }
        if (ici)
            vue_rect(D.tete, 0, 1, VUE_DESSIN_H, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "tape",
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
