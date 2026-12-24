// TakoTakt Lab : la vue « rendu » de l'écran du haut (fiche L13).
//
// À faire : le sample d'une zone : sa tête, puis la boucle. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("RENDER", NULL);
}

static const vue_t VUE_ =
{
    .nom = "rendu",
    .dessiner = dessiner,
};
VUE(VUE_)
