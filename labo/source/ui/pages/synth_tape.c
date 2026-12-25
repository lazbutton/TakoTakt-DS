// TakoTakt Lab : la vitesse d'une TAPE, son lancement et son arrêt (fiche T21).
// Planche : Tape-Page.
//
// Le graphe : la prise, START et END en blanc avec leur carré dessous, et
// au-dessus la rampe de la vitesse : elle monte depuis START et retombe sur END,
// sur ce que la bande parcourt pendant qu'elle se lance. Le carré de la rampe
// règle SPIN. TYPE, SPEED (négative : à l'envers), START, END, LOOP, SPIN, WOW
// et AGE sont aux cases.
//
// Une bande ne cuit rien : ces réglages se jouent (moteur/jeu_tape.c). Seul WOW
// s'écrit dans le patch (modele/cuire_tape.c) : la page le pose à l'arrivée d'un
// son qui ne l'a pas encore.
//
// Sa page de PLAY : play_tape.c. Le mode d'emploi : labo/LISEZMOI.md, « Les types
// de sampling ».

#include <stdio.h>

#include <nds.h>

#include "modele/cuire_tape.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"
#include "ui/vues/tape.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_TAPE_SPEED, R_REC_START, R_REC_END,
    R_REC_LOOP, R_TAPE_SPIN, R_TAPE_WOW, R_TAPE_AGE,
};
enum { CASE_START = 2, CASE_END, CASE_SPIN = 5 };

enum { CARRE_START, CARRE_END, CARRE_SPIN, NB_CARRES };
static const int16_t REGLAGE_DE[NB_CARRES] = { R_REC_START, R_REC_END, R_TAPE_SPIN };
static const int8_t CASE_DE[NB_CARRES] = { CASE_START, CASE_END, CASE_SPIN };

#define AXE_Y (GRAPHE_Y + 38)       // le milieu de l'onde
#define DEMI 22
#define BORNE_HAUT (GRAPHE_Y + 12)  // START et END, jusqu'à leurs carrés
#define BORNE_BAS (GRAPHE_Y + 62)
#define CARRES_Y (GRAPHE_Y + 64)
#define SOL_Y (GRAPHE_Y + 11)       // la rampe à l'arrêt
#define PLAT_Y (GRAPHE_Y + 3)       // à sa vitesse : le carré de SPIN
#define NOM_Y 33                    // « SPEED »
#define BAS_Y (CASES_Y - 2)         // le graphe s'arrête là

#define PATIENCE 20                 // les images avant de poser WOW : la case TYPE ne fait peut-être que passer

static struct
{
    uint32_t total, de, a;          // la prise et ses bornes, en trames
    int montee;                     // la rampe, en pixels
    int images;                     // depuis que la page est là, ou que la prise a changé
    uint32_t version;
    int valeur_prise;               // le réglage quand le stylet a pris son carré
} U;

static int colonne(uint32_t trame)
{
    if (!U.total)
        return 0;
    const uint32_t x = (uint32_t)(((uint64_t)trame * GRAPHE_L + U.total / 2) / U.total);
    return x < GRAPHE_L ? (int)x : GRAPHE_L - 1;
}

// Ce que la bande parcourt pendant qu'elle se lance, à SPIN près : la moitié de
// ce qu'elle ferait à sa vitesse (elle part de l'arrêt).
static void mesurer(void)
{
    uint32_t total;
    U.total = prise_gardee(&total) ? total : 0;
    U.de = 0;
    U.a = U.total;
    uint32_t bords[TRANCHES_MAX + 1];
    const int n = U.total ? prise_tranches(bords) : 0;
    if (n > 0)
    {
        U.de = bords[0];
        U.a = bords[n];
    }
    const int vitesse = son_valeur(R_TAPE_SPEED);
    const uint64_t trames = (uint64_t)son_valeur(R_TAPE_SPIN) * prise_freq() * (unsigned)(vitesse < 0 ? -vitesse : vitesse) / 2000;
    U.montee = U.total ? (int)((trames * GRAPHE_L + U.total / 2) / U.total) : 0;
    const int place = (colonne(U.a) - colonne(U.de)) / 2;
    if (U.montee > place)
        U.montee = place;
}

static int carre_x(int k)
{
    const int de = GRAPHE_X + colonne(U.de), a = GRAPHE_X + colonne(U.a);
    if (k == CARRE_START)
        return de;
    if (k == CARRE_END)
        return a;
    return son_valeur(R_TAPE_SPEED) < 0 ? a - U.montee : de + U.montee;
}

// WOW d'une bande arrivée sans lui : une ligne d'historique, une seule fois (le
// patch qui l'a, ou qui a un mouvement à lui, ne le redemande pas).
static void poser_wow(void)
{
    if (!prise_de(son()) || !type_choisi(son()) || historique_ecoute_depart() || son_geste_en_cours() || k_stylet()
        || rendu()->etat == RENDU_EN_COURS)
        return;
    if (U.version != prise_version())
    {
        U.version = prise_version();
        U.images = 0;
    }
    if (U.images < PATIENCE)
    {
        U.images++;
        return;
    }
    if (tape_wow_a_poser())
    {
        son_geste_debut();
        tape_wow_ecrire();
        son_geste_fin();
    }
}

static void ouvrir(void)
{
    U.images = 0;
    U.version = prise_version();
    mesurer();
}

static void tache(void)
{
    mesurer();
    poser_wow();
    vue_tape_dire("THE TAPE", true);
}

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES || !U.total)
        return;
    const int id = REGLAGE_DE[s->id];
    const uint32_t freq = prise_freq();
    if (s->phase == STYLET_POSE)
    {
        U.valeur_prise = son_valeur(id);
        // Une borne au-delà de la prise part de son bout : la première glisse compte.
        const int bout = (int)((uint64_t)U.total * 100 / freq);
        if (s->id != CARRE_SPIN && U.valeur_prise > bout)
            U.valeur_prise = bout;
        page_focus_poser(CASE_DE[s->id]);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int64_t num, den;
        if (s->id == CARRE_SPIN)
        {
            const int vitesse = son_valeur(R_TAPE_SPEED), a = vitesse < 0 ? -vitesse : vitesse;
            num = (int64_t)(vitesse < 0 ? s->x0 - s->x : s->x - s->x0) * U.total * 2000;
            den = (int64_t)freq * GRAPHE_L * (a < 50 ? 50 : a);
        }
        else
        {
            num = (int64_t)(s->x - s->x0) * U.total * 100;
            den = (int64_t)freq * GRAPHE_L;
        }
        son_regler(id, U.valeur_prise + (int)((num + (num < 0 ? -den / 2 : den / 2)) / den));
    }
}

static void dessiner_nom(void)
{
    if (!U.total)
        return;
    const int x = carre_x(CARRE_SPIN);
    const int l = k_largeur(F_CAP, "SPEED");
    const bool gauche = son_valeur(R_TAPE_SPEED) < 0 || x + 8 + l > GRAPHE_X + GRAPHE_L;
    k_texte(gauche ? x - 8 - l : x + 8, NOM_Y, F_CAP, K_SECOND, "SPEED");
}

static void dessiner(void)
{
    const uint8_t *traits = prise_traits();
    const int focus = page_focus();
    const int de = colonne(U.de), a = colonne(U.a);
    uint32_t g = sig(sig(sig(0x54415045u, prise_version()), U.total), (uint32_t)de << 16 | (uint32_t)a);
    g = sig(sig(g, (uint32_t)U.montee), (uint32_t)son_valeur(R_TAPE_SPEED));
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, (uint32_t)(k_tenu(CIBLE_POIGNEE, k) * 2 + (focus == CASE_DE[k])));
    for (int i = 0; U.total && i < PRISE_TRAITS; i += 4)
        g = sig(g, (uint32_t)traits[i] << 24 | (uint32_t)traits[i + 1] << 16 | (uint32_t)traits[i + 2] << 8 | traits[i + 3]);
    if (k_zone(K_CLE(1), g))
    {
        const decoupe_t d = d_clip_lire();
        d_clip_et(0, PAGE_Y, LARGEUR, BAS_Y - PAGE_Y);
        k_effacer(0, PAGE_Y, LARGEUR, BAS_Y - PAGE_Y);
        d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
        if (U.total)
        {
            for (int i = 0; i < PRISE_TRAITS; i++)
            {
                const int x = 2 * i, v = (traits[i] * DEMI + 127) / 255;
                if (v)
                    d_rect(GRAPHE_X + x, AXE_Y - v, 1, 2 * v + 1, x >= de && x < a ? K_TEXTE : K_MARQUE);
            }
            const int xde = GRAPHE_X + de, xa = GRAPHE_X + a, m = U.montee;
            d_rect(xde, BORNE_HAUT, 1, BORNE_BAS - BORNE_HAUT + 1, K_BLANC);
            d_rect(xa, BORNE_HAUT, 1, BORNE_BAS - BORNE_HAUT + 1, K_BLANC);
            d_ligne(xde, SOL_Y, xde + m, PLAT_Y, K_BLANC);
            d_ligne(xde + m, PLAT_Y, xa - m, PLAT_Y, K_BLANC);
            d_ligne(xa - m, PLAT_Y, xa, SOL_Y, K_BLANC);
            dessiner_nom();
            k_poignee(CARRE_START, xde, CARRES_Y, focus == CASE_START);
            k_poignee(CARRE_END, xa, CARRES_Y, focus == CASE_END);
            k_poignee(CARRE_SPIN, carre_x(CARRE_SPIN), PLAT_Y, focus == CASE_SPIN);
        }
        d_clip_remettre(d);
    }
    if (!U.total)
        return;
    k_poignee_cible(CARRE_START, carre_x(CARRE_START), CARRES_Y);
    k_poignee_cible(CARRE_END, carre_x(CARRE_END), CARRES_Y);
    // Celle de SPIN s'arrête sous le rail.
    k_cible(CIBLE_POIGNEE, CARRE_SPIN, carre_x(CARRE_SPIN) - CIBLE_MIN_L / 2, PAGE_Y, CIBLE_MIN_L, CIBLE_MIN_H);
}

static const page_t PAGE_ =
{
    .nom = "synth_tape",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TAPE",
    .source = POUR(TYPE_TAPE),
    .module = MODULE_OSC,
    .vue = "tape",
    .quoi = { "The tape: speed, bounds,", "time to start and stop,", "wow and age." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
