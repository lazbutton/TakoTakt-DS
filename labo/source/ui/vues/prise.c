// TakoTakt Lab : la vue « prise » de l'écran du haut (fiche L13).
//
// À faire : la prise au micro, trait par trait. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("THE TAKE", NULL);
}

static const vue_t VUE_ =
{
    .nom = "prise",
    .dessiner = dessiner,
};
VUE(VUE_)
