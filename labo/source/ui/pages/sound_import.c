// TakoTakt Lab : la page sound_import, posée vide par la fiche E02 de PLAN-SAMPLER.md.
// À remplir par la fiche E25 : IMPORT : les WAV de takotakt/import/, « Choose a file », « Choose a folder »
// (coque_demander).
//
// Une page du tour de l'onglet NEW (ui/pages.h, « tour ») : elle n'a pas encore de
// dessin, et tant qu'elle n'en a pas rien ne la montre (seul page_ouvrir l'ouvre :
// son essai). Dès qu'elle en a un, l'onglet NEW touché de nouveau, ou R, y mène ;
// B en revient. Sa signature ne change pas ; ce que sa fiche ajoute : ses cases,
// ouvrir, fermer, tache, dessiner, toucher, touches, pincer.

#include "ui/pages.h"

static const page_t PAGE_ =
{
    .nom = "sound_import",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = "IMPORT",
    .tour = 1,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
};
PAGE(PAGE_)
