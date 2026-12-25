// TakoTakt Lab : la vue « corde » de l'écran du haut (fiche T17) : la corde d'un PLUCK
// qui sonne. Planches : Pluck-Page, Pluck-Feed.
//
// La première seconde de sa note au La à 220 Hz : quarante tours d'une sinusoïde sous
// l'enveloppe mesurée sur la corde cuite (modele/cuire_pluck.h), son coup compris. À
// droite, ce que dure la note ; pendant qu'une corde neuve se calcule, où elle en est.

#include <stdio.h>
#include <string.h>

#include "modele/cuire_pluck.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "ui/vues/mesure.h"

#define MILIEU 44
#define DEMI 37
#define BANDE 24

static struct
{
    uint8_t y[VUE_COLONNES + 1];    // comptées depuis le haut du dessin
    uint32_t cle;
    char titre[40], droite[24];
} V;

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
}

static void tache(void)
{
    const bool la = prise_de(son()) && son_valeur(R_TYPE) == TYPE_PLUCK;
    const bool feed = son_valeur(R_PLUCK_FEED) != 0;
    char note[8];
    texte_note(PLUCK_NOTE, note);
    if (feed)
        strcpy(V.titre, "THE STRING · FED BY THE TAKE");
    else
        snprintf(V.titre, sizeof(V.titre), "THE STRING · %s · 220 HZ", note);
    const int avance = pluck_avance();
    if (avance >= 0)
        snprintf(V.droite, sizeof(V.droite), "TUNING %d %%", avance % 1000);
    else if (feed)
        snprintf(V.droite, sizeof(V.droite), "%s · 220 HZ", note);
    else
    {
        char v[TEXTE_VALEUR], u[TEXTE_UNITE];
        reglage_texte(R_PLUCK_DECAY, son_valeur(R_PLUCK_DECAY), v, u);
        snprintf(V.droite, sizeof(V.droite), "%s S", v);
    }

    uint32_t cle = sig(sig(sig(1, prise_version()), (uint32_t)la), (uint32_t)feed);
    for (int id = R_PLUCK_HIT; id <= R_PLUCK_BODY; id++)
        cle = sig(cle, (uint32_t)son_valeur(id));
    if (cle == V.cle)
        return;
    V.cle = cle;
    uint8_t env[VUE_COLONNES + 1];
    memset(env, 0, sizeof(env));
    if (la)
        pluck_courbe(son(), env, VUE_COLONNES, false);
    static const int8_t ONDE[6] = { 1, 2, 1, -1, -2, -1 };     // en moitiés
    for (int x = 0; x <= VUE_COLONNES; x++)
    {
        const int v = env[x] * DEMI * ONDE[x % 6];
        V.y[x] = (uint8_t)(MILIEU - (v + (v < 0 ? -255 : 255)) / 510);
    }
}

static void dessiner(void)
{
    vue_titre(V.titre, V.droite);
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = 31;
        for (int x = x0; x <= x0 + BANDE && x <= VUE_COLONNES; x++)
            g = sig(g, V.y[x]);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        vue_trace(V.y, x0, x0 + BANDE, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "corde",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
