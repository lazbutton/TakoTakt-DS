// TakoTakt Lab : la page push_grain (fiche E15 de PLAN-SAMPLER.md) : GRAIN, le
// sixième module de PUSH.
//
// Le graphe : le nuage tel que ses réglages le font, le temps de gauche à droite
// jusqu'à maintenant (NOW), la gauche et la droite de haut en bas. Un trait est
// un grain : sa longueur suit SIZE, leur nombre DENSITY ; ceux qui sautent d'un
// INTERVAL sont en blanc. Le carré est le coin du nuage : en travers SPRAY,
// jusqu'où il va en arrière ; de haut en bas WIDTH. C'est un dessin de ce que
// font les réglages, pas les grains qui sonnent. Module éteint : en gris.
//
// Le micro (MIC, ou B) : une source de plus pour le nuage, tant que le bouton
// est allumé ; quitter la page ou éteindre GRAIN le ferme. Le Lab ne se tait
// pas. Sans casque, le nuage reste sous son plafond (moteur/nuage.h), et la page
// l'écrit.
//
// Hors d'une machine forte, GRAIN ne se calcule pas : la page le dit, son dessin
// reste gris, il n'y a pas de micro. L'interrupteur et les cases marchent : un
// son fait sur l'iPhone garde ses réglages, et l'éteindre en refait un patch.

#include <nds.h>
#include <stdio.h>

#include "ds/coque.h"
#include "ds/micro.h"
#include "moteur/moteur.h"
#include "moteur/nuage.h"
#include "ui/pages/push_graphe.h"

static const int16_t CASES[] =
{
    R_GRAIN_SIZE, R_GRAIN_DENSITY, R_GRAIN_SPRAY, R_GRAIN_INTERVAL, R_GRAIN_WIDTH, R_GRAIN_FREEZE, R_GRAIN_FEEDBACK,
    R_GRAIN_MIX,
};
enum { CASE_SPRAY = 2 };

#define INTER (MODULE_GRAIN - MODULE_STACK)     // le module du nuage
enum { B_MICRO };

// Le graphe s'arrête avant la colonne de l'interrupteur et du micro.
#define ZONE_L 210
#define ZONE_H (CASES_Y - 2 - PAGE_Y)
#define MAINTENANT 196          // la colonne de NOW
#define MILIEU 66               // la ligne du centre
#define MIC_X 214
#define MIC_Y 72
#define MIC_L 34
#define MIC_H 22

static struct
{
    bool micro;                 // le bouton est allumé
    bool sourd;                 // le micro n'a pas répondu
    bool forte, casque, gele, attend;
} P;

// SPRAY (0 à 127) à la colonne du bord gauche, et retour ; WIDTH (0 à 100) à sa ligne.
static int colonne_de(int v)
{
    return MAINTENANT - 16 - v * 152 / 127;
}

static int spray_de(int x)
{
    return borner(((MAINTENANT - 16 - x) * 127 + 76) / 152, 0, 127);
}

static int ligne_de(int v)
{
    return MILIEU - 4 - v * 16 / 100;
}

static int largeur_de(int y)
{
    return borner(((MILIEU - 4 - y) * 100 + 8) / 16, 0, 100);
}

static const char *legende(char tampon[48])
{
    if (!P.forte)
        return "IPHONE ONLY. HERE: DRY SOUND";
    if (P.sourd)
        return "THE MICROPHONE DOES NOT ANSWER";
    if (P.micro && !P.casque)
    {
        snprintf(tampon, 48, "MIC, NO HEADPHONES: MIX %d AT MOST", NUAGE_PLAFOND);
        return tampon;
    }
    if (P.attend)
        return "FREEZE WAITS FOR A SOUND";
    if (P.gele)
        return "FROZEN: THE CLOUD HOLDS";
    return P.micro ? "THE MIC IS IN THE CLOUD" : "GRAINS OF THE LAST SECOND";
}

static void dessin(void)
{
    const bool vif = P.forte && son_pousse(son(), INTER);
    const couleur_t grain = vif ? K_SECOND : K_MARQUE, saut = vif ? K_BLANC : K_MARQUE;
    const int x0 = colonne_de(son_valeur(R_GRAIN_SPRAY)), y0 = ligne_de(son_valeur(R_GRAIN_WIDTH));
    const int demi = MILIEU - y0, taille = son_valeur(R_GRAIN_SIZE);
    const int l = 3 + taille * taille * 33 / (127 * 127), n = 4 + son_valeur(R_GRAIN_DENSITY) * 36 / 127;
    char tampon[48];
    k_texte(12, 31, F_CAP, !P.forte || P.micro || P.sourd || P.attend || P.gele ? K_TEXTE : K_SECOND, legende(tampon));
    // Le nuage : l'aire où naissent les grains, et maintenant.
    d_rect(x0, y0, MAINTENANT - x0, 2 * demi + 1, K_NUIT);
    k_tirets(MAINTENANT, 44, MAINTENANT, 87, 2, 4, K_SECOND);
    k_texte_centre(MAINTENANT - 20, 90, 40, F_CAP, K_SECOND, "NOW");
    // Les grains : les mêmes places à chaque dessin.
    uint32_t h = 0x9E3779B9u;
    for (int i = 0; i < n; i++)
    {
        h = h * 1664525u + 1013904223u;
        int a = (int)(h >> 20 & 0xFF), b = (int)(h >> 12 & 0xFF);
        int x = MAINTENANT - l - a * (MAINTENANT - l - x0 > 0 ? MAINTENANT - l - x0 : 0) / 255;
        int y = y0 + 1 + b * (2 * demi - 2) / 255;
        d_rect(x, y, l, 1, son_valeur(R_GRAIN_INTERVAL) && i % 2 ? saut : grain);
    }
    k_poignee(0, x0, y0, true);
}

static void dessiner(void)
{
    uint32_t g = sig(sig(sig(sig(0x47524149u, (uint32_t)son_valeur(R_GRAIN_SIZE)), (uint32_t)son_valeur(R_GRAIN_DENSITY)),
                         (uint32_t)son_valeur(R_GRAIN_SPRAY)), (uint32_t)son_valeur(R_GRAIN_WIDTH));
    g = sig(sig(sig(g, son_valeur(R_GRAIN_INTERVAL) != 0), k_tenu(CIBLE_POIGNEE, 0)),
            (uint32_t)(P.micro | P.sourd << 1 | P.forte << 2 | P.casque << 3 | P.gele << 4 | P.attend << 5));
    if (push_graphe(INTER, g))
    {
        // (Pas push_dessiner : il effacerait le bouton du micro, qui a sa zone.)
        decoupe_t d = d_clip_lire();
        d_clip_et(0, PAGE_Y, ZONE_L, ZONE_H);
        k_effacer(0, PAGE_Y, ZONE_L, ZONE_H);
        dessin();
        d_clip_remettre(d);
    }
    if (P.forte)
        k_bouton(B_MICRO, MIC_X, MIC_Y, MIC_L, MIC_H, "MIC",
                 !son_pousse(son(), INTER) ? BOUTON_POINTILLE : P.micro ? BOUTON_PLEIN : BOUTON_CONTOUR);
    push_poignee_cible(0, colonne_de(son_valeur(R_GRAIN_SPRAY)), ligne_de(son_valeur(R_GRAIN_WIDTH)));
}

// Le micro

static void micro_couper(void)
{
    if (P.micro)
        micro_fermer();
    P.micro = false;
    nuage_micro(false, false);
}

static void micro_basculer(void)
{
    if (P.micro)
    {
        micro_couper();
        return;
    }
    if (!P.forte || !son_pousse(son(), INTER))
        return;
    P.micro = micro_ouvrir();
    P.sourd = !P.micro;
    if (!P.micro)
        return;
    micro_regler_gain(son_valeur(R_MICRO_GAIN));
    nuage_micro(true, casque_lire());
}

static void ouvrir(void)
{
    P.micro = P.sourd = false;
}

static void tache(void)
{
    P.forte = labo_est_forte();
    P.casque = casque_lire();
    // Éteint d'ici, de l'accueil ou par l'historique : le micro n'a plus où aller.
    if (!P.forte || !son_pousse(son(), INTER))
    {
        micro_couper();
        P.sourd = false;
    }
    if (P.micro)
    {
        // Le plafond d'abord : le casque débranché, rien n'entre avant qu'il tombe.
        nuage_micro(true, P.casque);
        int16_t pcm[1024];
        uint32_t n;
        for (int tours = 0; tours < 16 && (n = micro_ecouter(pcm, 1024)) > 0; tours++)
            nuage_micro_donner(pcm, n);
    }
    nuage_etat_t e = nuage_etat();
    P.gele = e.gele;
    P.attend = e.attend;
}

// Où étaient SPRAY et WIDTH quand le stylet a pris le carré : il se tire de là.
static int spray_pris, largeur_prise;

static void toucher(const stylet_t *s)
{
    if (push_basculer(s, INTER))
        return;
    if (k_appui(s, CIBLE_BOUTON, B_MICRO))
    {
        micro_basculer();
        return;
    }
    if (s->genre != CIBLE_POIGNEE || s->id != 0)
        return;
    if (s->phase == STYLET_POSE)
    {
        spray_pris = son_valeur(R_GRAIN_SPRAY);
        largeur_prise = son_valeur(R_GRAIN_WIDTH);
        page_focus_poser(CASE_SPRAY);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dx = s->x - s->x0, dy = s->y - s->y0;
        son_regler(R_GRAIN_SPRAY, dx ? spray_de(colonne_de(spray_pris) + dx) : spray_pris);
        son_regler(R_GRAIN_WIDTH, dy ? largeur_de(ligne_de(largeur_prise) + dy) : largeur_prise);
    }
}

// B, sur une machine forte, est le micro aux touches ; ailleurs, le socle le garde (la page d'avant).
static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if (!P.forte || !(appuyees & KEY_B))
        return 0;
    micro_basculer();
    return KEY_B;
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
    .quoi = { "The sound in grains:", "a cloud around it,", "or a moment frozen." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = micro_couper,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
