// TakoTakt Lab : la page synth_rec_prises, posée vide par la fiche E02 de PLAN-SAMPLER.md.
// À remplir par la fiche E23 : TAKES : jusqu'à 16 prises dans un son, par hauteur ou en kit (R_TAKES_LAYOUT).
//
// Une page du tour de l'onglet REC (ui/pages.h, « tour ») : elle n'a pas encore de
// dessin, et tant qu'elle n'en a pas rien ne la montre (seul page_ouvrir l'ouvre :
// son essai). Dès qu'elle en a un, l'onglet REC touché de nouveau, ou R, y mène ;
// B en revient. Sa signature ne change pas ; ce que sa fiche ajoute : ses cases,
// ouvrir, fermer, tache, dessiner, toucher, touches, pincer.

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "synth_rec_prises",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TAKES",
    .tour = 4,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
};
PAGE(PAGE_)
