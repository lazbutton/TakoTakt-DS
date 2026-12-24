// TakoTakt Lab : la vue « mouvement » de l'écran du haut (fiche L13).
//
// À faire : le LFO, puis les deux mouvements de MOTION sur une boucle. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("MOTION", NULL);
}

static const vue_t VUE_ =
{
    .nom = "mouvement",
    .dessiner = dessiner,
};
VUE(VUE_)
