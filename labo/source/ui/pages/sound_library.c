// TakoTakt Lab : la page sound_library (fiche L14).
//
// Planche : Main. À faire : les 65 sons d'usine en sept familles ; toucher charge et fait sonner.
// Posée par le socle avec sa signature ; L14 la remplit (labo/LISEZMOI.md,
// « Remplir une page »).

#include "ui/pages.h"

static void ouvrir(void)
{
    haut_dire("LOADED", son()->nom, "", "Touch a sound: it loads", "and plays. Y: once more.", "", -1);
}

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

static const page_t PAGE_ =
{
    .nom = "sound_library",
    .lieu = LIEU_SOUND,
    .rang = 0,
    .rail = "LIBRARY",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .ouvrir = ouvrir,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
