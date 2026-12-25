// TakoTakt Lab : la page synth_note (fiche T11), la prise d'une NOTE.
//
// Planche : Note-Page. La prise et ses trois carrés (START, END, LOOP AT), ses
// cases (TYPE, celles de REC qui comptent, TAKES). REVERSE, FINE, les outils et
// le zoom au pincement restent dans REC, la première page de son tour.
//
// Plusieurs prises : l'écran du haut montre leurs zones (la vue « note »), et la
// case TAKES, tenue, en dit le nombre ; une seule : la vue « prise », comme REC.
// Choisir une autre prise (la case TAKES) change les réglages de REC à l'écran :
// chacune a les siens (modele/prise_cuite.h). Ce que la note cuit et joue est au
// socle (modele/cuire_note.c, moteur/jeu_note.c : rien à y ajouter).

#include <stdio.h>

#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_REC_START, R_REC_END, R_REC_ROOT,
    R_REC_LOOP, R_REC_LOOP_AT, R_REC_XFADE, R_NOTE_TAKE,
};
#define NB_CASES ((int)(sizeof(CASES) / sizeof(CASES[0])))

// Les carrés, par le réglage qu'ils tirent ; les mêmes places que dans REC.
enum { CARRE_START, CARRE_END, CARRE_LOOP, NB_CARRES };
static const int16_t REGLAGE_DE[NB_CARRES] = { R_REC_START, R_REC_END, R_REC_LOOP_AT };
#define HAUT_Y (GRAPHE_Y + 4)       // les carrés de START et END
#define AXE_Y (GRAPHE_Y + 30)       // le milieu de l'onde
#define BOUCLE_Y (GRAPHE_Y + 62)    // le crochet

// La zone du graphe : ses carrés débordent sur les marges quand le stylet les tient.
#define ZONE_Y PAGE_Y
#define ZONE_H (CASES_Y - 2 - PAGE_Y)

// Ce que valait le réglage quand le stylet a pris son carré.
static int valeur_prise;
static bool disait;                 // l'écran du haut dit nos TAKES

// Plusieurs prises qui jouent ensemble (en tranches, les autres se taisent).
static bool plusieurs(void)
{
    return prises_nb(son()) > 1 && type_tranches(son()) == SLICE_OFF && prise_cuite();
}

static bool boucle_la(void)
{
    return son_valeur(R_REC_LOOP) != REC_LOOP_OFF && !son_sans_objet(son(), R_REC_LOOP);
}

// Une place, en centièmes de seconde, sur la largeur du graphe (0 à GRAPHE_L − 1).
static int place_de(int centiemes)
{
    const uint32_t nb = son()->prise_trames, f = (uint32_t)centiemes * prise_freq() / 100u;
    int x = nb ? (int)(((uint64_t)f * GRAPHE_L + nb / 2) / nb) : 0;
    return borner(x, 0, GRAPHE_L - 1);
}

static void dessiner_onde(int debut, int fin)
{
    d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
    if (!prise_de(son()))
        return;
    const uint8_t *traits = prise_traits();
    for (int i = 0; i < PRISE_TRAITS; i++)
    {
        int x = i * GRAPHE_L / PRISE_TRAITS, h = (traits[i] * 24 + 127) / 255;
        d_rect(GRAPHE_X + x, AXE_Y - h, 1, 2 * h + 1, x >= debut && x <= fin ? K_TEXTE : K_MARQUE);
    }
}

static void dessiner(void)
{
    int focus = page_focus(), regle = focus >= 0 ? CASES[focus] : R_AUCUN;
    int x[NB_CARRES];
    for (int k = 0; k < NB_CARRES; k++)
        x[k] = place_de(son_valeur(REGLAGE_DE[k]));
    const bool boucle = boucle_la(), envers = son_valeur(R_REC_REVERSE) != 0;
    const bool ping = son_valeur(R_REC_LOOP) == REC_LOOP_PING;
    uint32_t g = sig(sig(sig(1, son()->prise_trames), prise_de(son())), prise_version());
    const uint8_t *traits = prise_traits();
    for (int i = 0; i < PRISE_TRAITS; i += 4)
        g = sig(g, (uint32_t)traits[i] << 24 | (uint32_t)traits[i + 1] << 16 | (uint32_t)traits[i + 2] << 8 | traits[i + 3]);
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, (uint32_t)(x[k] * 4 + k_tenu(CIBLE_POIGNEE, k) * 2 + (regle == REGLAGE_DE[k])));
    g = sig(g, (uint32_t)(boucle * 4 + envers * 2 + ping));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, ZONE_Y, LARGEUR, ZONE_H);
        k_effacer(0, ZONE_Y, LARGEUR, ZONE_H);
        dessiner_onde(x[CARRE_START], x[CARRE_END]);
        d_rect(GRAPHE_X + x[CARRE_START], GRAPHE_Y + 2, 1, 57, K_BLANC);
        d_rect(GRAPHE_X + x[CARRE_END], GRAPHE_Y + 2, 1, 57, K_BLANC);
        if (boucle)
        {
            // À l'envers, la boucle va de LOOP AT à START (modele/prise_cuite.h).
            int a = GRAPHE_X + x[CARRE_LOOP], b = GRAPHE_X + x[envers ? CARRE_START : CARRE_END];
            int gauche = a < b ? a : b, droite = a < b ? b : a;
            d_rect(gauche, BOUCLE_Y, droite - gauche + 1, 1, K_BLANC);
            d_rect(a, BOUCLE_Y - 4, 1, 9, K_BLANC);
            d_rect(b, BOUCLE_Y - 4, 1, 9, K_BLANC);
            // Son nom hors du crochet, à côté du carré ; faute de place, de l'autre côté.
            const char *mot = ping ? "PING" : "LOOP";
            int l = k_largeur(F_CAP, mot), xm = envers ? a + 8 : a - 8 - l;
            if (xm < GRAPHE_X)
                xm = droite + 8;
            if (xm + l > GRAPHE_X + GRAPHE_L)
                xm = gauche - 8 - l;
            if (xm >= GRAPHE_X)
            {
                // Le trait de START ou de END qui passerait au-dessus ne le touche pas.
                k_effacer(xm - 1, BOUCLE_Y - 6, l + 2, 10);
                k_texte(xm, BOUCLE_Y - 3, F_CAP, K_SECOND, mot);
            }
        }
        // Celui qu'on règle, plein, par-dessus les autres.
        for (int passe = 0; passe < 2; passe++)
            for (int k = 0; k < NB_CARRES; k++)
            {
                const bool plein = regle == REGLAGE_DE[k];
                if (plein != (passe == 1) || (k == CARRE_LOOP && !boucle))
                    continue;
                k_poignee(k, GRAPHE_X + x[k], k == CARRE_LOOP ? BOUCLE_Y : HAUT_Y, plein);
            }
        d_clip_remettre(d);
    }
    for (int k = 0; k < NB_CARRES; k++)
        if (k != CARRE_LOOP || boucle)
            k_poignee_cible(k, GRAPHE_X + x[k], k == CARRE_LOOP ? BOUCLE_Y : HAUT_Y);
}

// Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES)
        return;
    const int id = REGLAGE_DE[s->id];
    if (s->phase == STYLET_POSE)
    {
        valeur_prise = son_valeur(id);
        for (int k = 0; k < NB_CASES; k++)
            if (CASES[k] == id)
                page_focus_poser(k);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        // Les pixels glissés, en centièmes de seconde à l'échelle de l'écran.
        const int64_t num = (int64_t)(s->x - s->x0) * son()->prise_trames * 100, den = (int64_t)prise_freq() * GRAPHE_L;
        son_regler(id, valeur_prise + (int)((num + (num < 0 ? -den / 2 : den / 2)) / den));
    }
}

// L'écran du haut : les zones de plusieurs prises, sinon la prise ; la case
// TAKES tenue dit combien il y en a (la planche écrit « 3 notes »).
static void dire(void)
{
    // Une feuille a ses propres textes et sa vue.
    if (feuille_ouverte())
        return;
    haut_vue(plusieurs() ? "note" : "prise");
    const int nb = prises_nb(son()), focus = page_focus();
    const bool dit = nb > 0 && focus >= 0 && CASES[focus] == R_NOTE_TAKE;
    if (dit)
    {
        char valeur[12];
        const reglage_t *r = &REGLAGES[R_NOTE_TAKE];
        snprintf(valeur, sizeof(valeur), "%d", nb);
        haut_dire(r->nom, valeur, nb > 1 ? "notes" : "note", r->aide[0], r->aide[1], r->aide[2], -1);
    }
    else if (disait)
        haut_taire();
    disait = dit;
}

static void tache(void)
{
    vue_prise_tete(prise_tete());
    dire();
}

static void ouvrir(void)
{
    // Record a pu montrer une autre prise, qu'on n'a pas gardée.
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, nb, NULL);
    disait = false;
    dire();
}

static const page_t PAGE_ =
{
    .nom = "synth_note",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "NOTE",
    .source = POUR(TYPE_NOTE),
    .module = MODULE_OSC,
    .vue = "prise",                 // « note » (les zones) dès qu'il y a plusieurs prises
    .quoi = { "Where the note starts,", "ends and loops, and", "its other takes." },
    .cases = CASES,
    .nb_cases = NB_CASES,
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
