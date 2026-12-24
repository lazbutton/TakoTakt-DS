// TakoTakt Lab : la page export_save (fiche L18).
//
// Planches : Export-Name, Export-Replace, Export-Saved. À faire : le clavier, le nom déjà pris, enregistré.
// Posée par le socle avec sa signature ; L18 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static void dessiner(void)
{
}

static void toucher(const stylet_t *s)
{
    (void)s;
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)appuyees;
    (void)tenues;
    (void)lachees;
    return 0;
}

// Nommer le son et l'enregistrer. D'ici L18 : la page s'ouvre, rien ne s'écrit.
void export_enregistrer(void)
{
    page_ouvrir("export_save");
}

static const page_t PAGE_ =
{
    .nom = "export_save",
    .lieu = LIEU_EXPORT,
    .rang = 2,
    .rail = "SAVE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "rendu",
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
