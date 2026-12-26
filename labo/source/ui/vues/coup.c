// TakoTakt Lab : la vue « coup » de l'écran du haut (fiche T12) : le coup choisi d'un
// KIT, de près, tel qu'il est cuit (son niveau, son sens). Planche : Kit-Page.
//
// Ses traits se mesurent par tranches, quand le coup change ou qu'il se recuit ; ceux
// d'avant restent à l'écran d'ici là.

#include <stdio.h>
#include <string.h>

#include "modele/cuire_kit.h"
#include "modele/prise_cuite.h"
#include "ui/vues/mesure.h"

#define MILIEU 44
#define DEMI 40
#define TRAITS 120
#define PAS 2                       // colonnes par trait
#define BANDE 24                    // 12 traits
#define TRAMES_IMAGE 6144           // lues au plus à chaque image (un trait au moins)

_Static_assert(TRAITS * PAS == VUE_COLONNES, "un trait tous les deux pixels");

static struct
{
    uint32_t serie;                 // la cuisson et le coup mesurés
    int coup;
    int lus;                        // les traits déjà mesurés
    uint8_t v[TRAITS];
    char titre[48], droite[16];
} V;

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
    V.coup = -1;
}

static void tache(void)
{
    const sample_t *s = prise_cuite();
    const int k = kit_choisi();
    if (!kit_nb() || !s || k >= s->nb_zones)
    {
        memset(&V, 0, sizeof(V));
        V.coup = -1;
        strcpy(V.titre, "THE KIT");
        return;
    }
    const sample_zone_t *z = &s->zones[k];
    if (V.serie != kit_serie() || V.coup != k)
    {
        char touche[8];
        V.serie = kit_serie();
        V.coup = k;
        V.lus = 0;
        texte_note(kit_note(k), touche);
        snprintf(V.titre, sizeof(V.titre), "HIT %d · PLAYS ON %s", k + 1, touche);
        const uint32_t cs = (uint32_t)(((uint64_t)z->tete * 100u + s->frequence / 2) / s->frequence);
        snprintf(V.droite, sizeof(V.droite), "%u.%02u S", (unsigned)(cs / 100 % 1000), (unsigned)(cs % 100));
    }
    uint32_t lues = 0;
    for (; V.lus < TRAITS && lues < TRAMES_IMAGE; V.lus++)
    {
        const uint32_t de = (uint32_t)((uint64_t)z->tete * (unsigned)V.lus / TRAITS);
        const uint32_t a = (uint32_t)((uint64_t)z->tete * (unsigned)(V.lus + 1) / TRAITS);
        uint8_t c = 0;
        if (a > de)
            prise_barres(z->ech + de, a - de, &c, 1);
        V.v[V.lus] = (uint8_t)((c * DEMI + 127) / 255);
        lues += a - de;
    }
}

static void dessiner(void)
{
    vue_titre(V.titre, V.droite);
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = 21;
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
            g = sig(g, V.v[i]);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
            if (V.v[i])
                vue_rect(i * PAS, MILIEU - V.v[i], 1, 2 * V.v[i] + 1, K_TEXTE);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "coup",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
