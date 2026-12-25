// TakoTakt Lab : la page synth_rec_outils, posée vide par la fiche E02 de PLAN-SAMPLER.md.
// À remplir par la fiche E17 : TOOLS : STRETCH, PITCH, FIT TO TEMPO, CLEAN (R_TOOL_STRETCH, R_TOOL_PITCH,
// R_TOOL_BARS, R_TOOL_CLEAN : à la machine, comme le micro). Chacun récrit la prise gardée.
//
// Une page du tour de l'onglet REC (ui/pages.h, « tour ») : elle n'a pas encore de
// dessin, et tant qu'elle n'en a pas rien ne la montre (seul page_ouvrir l'ouvre :
// son essai). Dès qu'elle en a un, l'onglet REC touché de nouveau, ou R, y mène ;
// B en revient. Sa signature ne change pas ; ce que sa fiche ajoute : ses cases,
// ouvrir, fermer, tache, dessiner, toucher, touches, pincer.

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "synth_rec_outils",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TOOLS",
    .tour = 2,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
};
PAGE(PAGE_)
