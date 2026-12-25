// TakoTakt Lab : la page synth_rec_grain, posée vide par la fiche E02 de PLAN-SAMPLER.md.
// À remplir par la fiche E16 : le nuage de la prise : R_CLOUD_… (labo.h), par pages de huit cases ; la fenêtre et la
// place au stylet sur l'onde ; les cinq nuages tout faits. Le bloc : son_nuage (modele/son.h).
//
// Une page du tour de l'onglet REC (ui/pages.h, « tour ») : elle n'a pas encore de
// dessin, et tant qu'elle n'en a pas rien ne la montre (seul page_ouvrir l'ouvre :
// son essai). Dès qu'elle en a un, l'onglet REC touché de nouveau, ou R, y mène ;
// B en revient. Sa signature ne change pas ; ce que sa fiche ajoute : ses cases,
// ouvrir, fermer, tache, dessiner, toucher, touches, pincer.

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "synth_rec_grain",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "GRAIN",
    .tour = 1,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
};
PAGE(PAGE_)
