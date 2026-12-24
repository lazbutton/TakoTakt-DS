// TakoTakt Lab : la vue « champ » de l'écran du haut (fiche L13).
//
// À faire : la gauche contre la droite. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("FIELD", NULL);
}

static const vue_t VUE_ =
{
    .nom = "champ",
    .dessiner = dessiner,
};
VUE(VUE_)
