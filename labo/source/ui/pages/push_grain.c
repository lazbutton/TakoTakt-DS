// TakoTakt Lab : la page push_grain, posée par la fiche E02 de PLAN-SAMPLER.md.
// À remplir par la fiche E15 : GRAIN, le sixième module de PUSH. Ce que joue le
// Lab entre dans un anneau et en ressort en nuage de grains (moteur/nuage.h, que
// moteur.c branche dès qu'il est là : voir « Les prises » de moteur.c).
//
// Posée comme les autres pages de PUSH l'ont été par le socle : ses huit cases,
// son interrupteur (le module 5), que le stylet et A basculent. Le graphe du
// nuage, la source micro (micro_ecouter, ds/micro.h) et le plafond du mélange
// sans casque sont à E15.

#include "ui/pages/push_graphe.h"

static const int16_t CASES[] =
{
    R_GRAIN_SIZE, R_GRAIN_DENSITY, R_GRAIN_SPRAY, R_GRAIN_INTERVAL, R_GRAIN_WIDTH, R_GRAIN_FREEZE, R_GRAIN_FEEDBACK,
    R_GRAIN_MIX,
};

#define INTER (MODULE_GRAIN - MODULE_STACK)     // le module du nuage

static void dessin(void)
{
    k_filet(GRAPHE_X, GRAPHE_Y + GRAPHE_H / 2, GRAPHE_L);
}

static void dessiner(void)
{
    if (push_graphe(INTER, 0x47524149u))
        push_dessiner(dessin);
}

static void toucher(const stylet_t *s)
{
    push_basculer(s, INTER);
}

static const page_t PAGE_ =
{
    .nom = "push_grain",
    .lieu = LIEU_PUSH,
    .rang = 5,
    .rail = "GRAIN",
    .source = POUR_TOUTES,
    .module = MODULE_GRAIN,
    .vue = "onde",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
