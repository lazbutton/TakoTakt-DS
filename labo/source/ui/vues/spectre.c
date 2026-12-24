// TakoTakt Lab : la vue « spectre » de l'écran du haut (fiche L13).
//
// À faire : une transformée courte de ce qui sort, la courbe du filtre par-dessus. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("SPECTRUM", NULL);
}

static const vue_t VUE_ =
{
    .nom = "spectre",
    .dessiner = dessiner,
};
VUE(VUE_)
