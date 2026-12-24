// TakoTakt Lab : la page sound_history (fiche L15).
//
// Planches : Sound-History, Sound-Unsaved. À faire : chaque geste, pour y revenir ; la question avant de perdre des changements.
// Posée par le socle avec sa signature ; L15 la remplit (labo/LISEZMOI.md,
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

// La question avant de perdre des changements. D'ici L15 : pas de question.
void sound_perdre(const char *quoi, void (*suite)(void))
{
    (void)quoi;
    if (suite)
        suite();
}

static const page_t PAGE_ =
{
    .nom = "sound_history",
    .lieu = LIEU_SOUND,
    .rang = 2,
    .rail = "HISTORY",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "spectre",
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
