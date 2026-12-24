// TakoTakt Lab : la vue « onde » de l'écran du haut (fiche L13).
//
// À faire : l'oscilloscope, calé sur la période de la note la plus grave. Posée par le socle avec sa signature ;
// L13 la remplit (labo/LISEZMOI.md, « Remplir une vue »).

#include "ui/pages.h"

static void dessiner(void)
{
    vue_titre("WAVE", NULL);
}

static const vue_t VUE_ =
{
    .nom = "onde",
    .dessiner = dessiner,
};
VUE(VUE_)
