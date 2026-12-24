// TakoTakt Lab : la vue « onde » de l'écran du haut (fiche L13).
//
// Deux périodes de la note la plus grave qui sonne, calées sur sa fondamentale
// pour qu'elles ne bougent pas ; en blanc ce qu'on entend, en gris, quand rien
// ne joue, le son au repos d'après ses réglages (mesure.h).

#include <stdio.h>

#include "ui/vues/mesure.h"

#define MILIEU 44
#define DEMI 37
#define BANDE VUE_BANDE         // 10 bandes de 24 colonnes

static void tache(void)
{
    onde_tache(MILIEU, DEMI);
}

static void dessiner(void)
{
    const onde_t *o = onde();
    char droite[24], note[8];
    texte_note(o->note, note);
    snprintf(droite, sizeof(droite), "%s · %d HZ", note, note_hertz(o->note));
    vue_titre("WAVE", droite);
    couleur_t c = o->vive ? K_BLANC : K_SECOND;
    for (int x = 0; x < VUE_COLONNES; x += BANDE)
    {
        uint32_t g = sig(11, c);
        for (int i = x; i <= x + BANDE; i++)
            g = sig(g, o->y[i]);
        if (!vue_bande(x / BANDE, g, x, x + BANDE, &o->bornes))
            continue;
        vue_rect(x, MILIEU, BANDE, 1, K_FILET);
        vue_trace(o->y, x, x + BANDE, c);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "onde",
    .ouvrir = onde_ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
