// TakoTakt Lab : la page export_grain, posée vide par la fiche E02 de PLAN-SAMPLER.md.
// À remplir par la fiche E24 : CLOUD : les rendus du grain (PAD, SMEAR avec R_TOOL_SMEAR, WAVETABLE, VOICE
// GRAINS, SECOND SOUND).
//
// Une page du tour de l'onglet SAMPLE (ui/pages.h, « tour ») : elle n'a pas encore de
// dessin, et tant qu'elle n'en a pas rien ne la montre (seul page_ouvrir l'ouvre :
// son essai). Dès qu'elle en a un, l'onglet SAMPLE touché de nouveau, ou R, y mène ;
// B en revient. Sa signature ne change pas ; ce que sa fiche ajoute : ses cases,
// ouvrir, fermer, tache, dessiner, toucher, touches, pincer.

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "export_grain",
    .lieu = LIEU_EXPORT,
    .rang = 1,
    .rail = "CLOUD",
    .tour = 1,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
};
PAGE(PAGE_)
