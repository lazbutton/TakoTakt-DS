// TakoTakt Lab : la page synth_amp (fiche L12).
//
// Planche : Synth-Amp. Le carré du volume et du pano (en travers : le pano ; en
// hauteur : le volume) et l'envoi à l'écho (une barre couchée).

#include "ui/pages.h"

static const int16_t CASES[] =
{
    P_VOLUME, P_PAN, P_ECHO, P_GLISSE, P_JEU,
};
enum { CASE_VOLUME, CASE_PAN, CASE_ECHO };
enum { POIGNEE_CARRE, POIGNEE_ECHO };

// Le cadre (planche : 0,5 ; 2,5 ; 150 × 62) et la course du carré, rentrée de 3
// pour qu'il reste dedans : à 64, le pano est au milieu (la ligne en pointillés).
#define CADRE_X 8
#define CADRE_Y 30
#define CADRE_L 151
#define CADRE_H 63
#define COURSE_X 11
#define COURSE_L 144
#define COURSE_BAS 89
#define COURSE_H 56
#define MILIEU_X 83
// L'écho : la barre de 182 à 244.
#define ECHO_X 182
#define ECHO_L 62
#define ECHO_Y 86

static int carre_x(void)
{
    return COURSE_X + (COURSE_L * son_valeur(P_PAN) + 63) / 127;
}

static int carre_y(void)
{
    return COURSE_BAS - (COURSE_H * son_valeur(P_VOLUME) + 63) / 127;
}

static void carre(void)
{
    int x = carre_x(), y = carre_y();
    uint32_t g = sig(sig(sig(0x43415252u, (uint32_t)x), (uint32_t)y), k_tenu(CIBLE_POIGNEE, POIGNEE_CARRE));
    if (k_zone(K_CLE(1), g))
    {
        k_effacer(0, PAGE_Y, 176, 76);
        d_cadre(CADRE_X, CADRE_Y, CADRE_L, CADRE_H, 0, K_MARQUE);
        k_tirets(MILIEU_X, CADRE_Y + 1, MILIEU_X, CADRE_Y + CADRE_H - 2, 1, 4, K_FILET);
        k_texte(12, 84, F_CAP, K_SECOND, "L");
        k_texte_droite(154, 84, F_CAP, K_SECOND, "R");
        k_poignee(POIGNEE_CARRE, x, y, true);
    }
    k_poignee_cible(POIGNEE_CARRE, x, y);      // au plus bas, elle finit juste au-dessus des cases
}

static void echo(void)
{
    int v = son_valeur(P_ECHO), l = (ECHO_L * v + 63) / 127;
    bool tenu = k_tenu(CIBLE_POIGNEE, POIGNEE_ECHO);
    if (k_zone(K_CLE(2), sig(0x4543484Fu, 0)))
    {
        k_effacer(176, 28, 72, 28);
        k_texte(ECHO_X, 32, F_CAP, K_SECOND, "ACROSS, PAN");
        k_texte(ECHO_X, 42, F_CAP, K_SECOND, "UP, VOLUME");
    }
    if (k_zone(K_CLE(3), sig(sig(0x454E564Fu, (uint32_t)l), tenu)))
    {
        k_effacer(176, 58, 72, 40);
        k_texte(ECHO_X, 62, F_CAP, K_SECOND, "ECHO SEND");
        d_rect(ECHO_X, ECHO_Y, ECHO_L, 1, K_FILET);
        d_rect(ECHO_X, ECHO_Y - 1, l < 1 ? 1 : l, 3, K_BLANC);
        if (tenu)
            d_pointilles(ECHO_X - 4, ECHO_Y - 7, ECHO_L + 8, 15, K_BLANC);
    }
    k_cible(CIBLE_POIGNEE, POIGNEE_ECHO, ECHO_X - 4, ECHO_Y - 11, ECHO_L + 4, CIBLE_MIN_H);
}

static void dessiner(void)
{
    carre();
    echo();
}

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->phase == STYLET_LEVE)
        return;
    if (s->id == POIGNEE_CARRE)
    {
        page_focus_poser(CASE_VOLUME);
        int pan = borner(s->x - COURSE_X, 0, COURSE_L), vol = borner(COURSE_BAS - s->y, 0, COURSE_H);
        son_regler(P_PAN, (pan * 127 + COURSE_L / 2) / COURSE_L);
        son_regler(P_VOLUME, (vol * 127 + COURSE_H / 2) / COURSE_H);
    }
    else if (s->id == POIGNEE_ECHO)
    {
        page_focus_poser(CASE_ECHO);
        son_regler(P_ECHO, (borner(s->x - ECHO_X, 0, ECHO_L) * 127 + ECHO_L / 2) / ECHO_L);
    }
}

static const page_t PAGE_ =
{
    .nom = "synth_amp",
    .lieu = LIEU_SYNTH,
    .rang = 5,
    .rail = "AMP",
    .source = POUR_TOUTES,
    .module = MODULE_AMP,
    .vue = "niveau",
    .quoi = { "Volume, side, echo,", "glide, and how one", "note follows another." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
