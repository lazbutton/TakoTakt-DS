// TakoTakt Lab : la vue « zones » de l'écran du haut (fiche L13).
//
// À faire : les zones d'un sample sur le clavier. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("ZONES", NULL);
}

static const vue_t VUE_ =
{
    .nom = "zones",
    .dessiner = dessiner,
};
VUE(VUE_)
