// TakoTakt Lab : la vue « niveau » de l'écran du haut (fiche L13).
//
// À faire : l'enveloppe sur trois secondes. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("LEVEL", NULL);
}

static const vue_t VUE_ =
{
    .nom = "niveau",
    .dessiner = dessiner,
};
VUE(VUE_)
