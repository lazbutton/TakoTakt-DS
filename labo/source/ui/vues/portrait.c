// TakoTakt Lab : la vue « portrait » de l'écran du haut (fiche L13).
//
// À faire : SOUND : l'onde et trois lignes. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("SOUND", NULL);
}

static const vue_t VUE_ =
{
    .nom = "portrait",
    .dessiner = dessiner,
};
VUE(VUE_)
