// TakoTakt Lab : la page synth_rec_tranches (SLICE, fiche E23 de PLAN-SAMPLER.md),
// la prise coupée en tranches, une par touche. Une page du tour de REC.
//
// Le graphe montre la prise de START à END, sur toute sa largeur. Il a deux
// bandes : en haut, les coupes, dont le stylet tire la plus proche (tiré plus bas
// que la bande, huit fois plus finement) ; dessous, l'onde, où une tranche touchée
// s'entend. Aux touches : la croix monte des cases aux coupes, gauche et droite en
// choisissent une, A la fait entendre, A tenu + croix la déplace (1 ms, 10 ms).
//
// Les coupes ne sont pas des réglages : modele/prise_cuite.h, « Les tranches ».

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"
#include "ui/vues/prise.h"

// (La touche de la première tranche est ROOT, qui a sa case dans REC.)
static const int16_t CASES[] = { R_SLICE_MODE, R_SLICE_COUNT };

#define LIGNE_INFO 27
#define ENTRE 8                     // au moins, entre ses deux textes
#define COUPES_Y 36                 // la bande des coupes
#define COUPES_H 22
#define CARRE_Y 47
#define ONDE_Y 58
#define ONDE_H 40
#define AXE_Y 78
#define DEMI 18
#define BOUTONS_Y 133
#define DIT_X (MARGE + 2 * CASE_PAS_X)
#define PRES 14                     // d'aussi loin, en pixels, une coupe se prend
#define FIN 8                       // sous la bande, le stylet tire huit fois moins vite
#define BARRES PRISE_TRAITS

enum { B_AUTO };
enum { SURFACE_COUPES, SURFACE_ONDE };

static struct
{
    uint32_t bords[TRANCHES_MAX + 1];
    int n;                          // les tranches (0 : pas de prise, 1 : d'une pièce)
    int coupe;                      // celle que tient la croix, ou le stylet (1 à n − 1)
    bool tient;                     // le stylet la tient
    int x;
    int64_t place;                  // où il la mène, en huitièmes de trame
    int note;                       // la tranche qu'on fait entendre, −1 : aucune
    uint8_t traits[BARRES];
    uint32_t vus;                   // d'après quoi l'onde a été mesurée
} U = { .coupe = 1, .note = -1 };

static bool tranches_la(void) { return U.n > 1; }

// La croix est sur les coupes, pas sur les cases.
static bool sur_les_coupes(void) { return page_focus() < 0 && tranches_la(); }

static uint32_t longueur(void) { return U.n ? U.bords[U.n] - U.bords[0] : 0; }

static int colonne(uint32_t trame)
{
    uint32_t l = longueur();
    return GRAPHE_X + (l ? (int)(((uint64_t)(trame - U.bords[0]) * (GRAPHE_L - 1) + l / 2) / l) : 0);
}

// Les bords d'aujourd'hui, et l'onde de START à END quand elle a changé. (Hors de
// dessiner : la mesure lit toute la prise.)
static void mesurer(void)
{
    U.n = prise_tranches(U.bords);
    U.coupe = borner(U.coupe, 1, U.n > 1 ? U.n - 1 : 1);
    uint32_t nb, g = 1;
    const int16_t *pcm = prise_gardee(&nb);
    if (U.n)
        g = sig(sig(sig(sig(g, U.bords[0]), U.bords[U.n]), nb), (uint32_t)prises_choisie());
    // Un outil a pu récrire la prise à la même longueur : ses traits le disent.
    for (int i = 0; U.n && i < PRISE_TRAITS; i++)
        g = sig(g, prise_traits()[i]);
    if (g == U.vus)
        return;
    U.vus = g;
    memset(U.traits, 0, sizeof(U.traits));
    for (uint32_t i = 0; U.n && i < BARRES; i++)
    {
        uint32_t de = U.bords[0] + (uint32_t)((uint64_t)longueur() * i / BARRES);
        uint32_t a = U.bords[0] + (uint32_t)((uint64_t)longueur() * (i + 1) / BARRES);
        if (a > de)
            prise_barres(pcm + de, a - de, &U.traits[i], 1);
        if (i % 16 == 15)
            k_souffler();
    }
}

static void taire(void)
{
    if (U.note >= 0)
        labo_note_off(U.note);
    U.note = -1;
}

static void entendre(int tranche)
{
    taire();
    if (!U.n)
        return;
    U.note = tranches_la() ? prise_tranche_note(tranche) : son_valeur(R_REC_ROOT);
    labo_note_on(U.note, son_valeur(R_PLAY_VELOCITY));
}

static int tranche_sous(int x)
{
    int k = 0;
    while (k < U.n - 1 && colonne(U.bords[k + 1]) <= x)
        k++;
    return k;
}

// Le dessin

static void dessiner_info(void)
{
    char gauche[48], a[8], b[8];
    const char *droite = "";
    if (!U.n)
    {
        strcpy(gauche, "THE TAKE IS NOT HERE");
    }
    else if (type_tranches(son()) == SLICE_OFF)
    {
        strcpy(gauche, "ONE PIECE");
        droite = "SLICES: HITS OR EQUAL";
    }
    else
    {
        texte_note(prise_tranche_note(0), a);
        texte_note(prise_tranche_note(U.n - 1), b);
        if (tranches_la())
            snprintf(gauche, sizeof(gauche), "%d SLICES · %s TO %s", U.n, a, b);
        else
            snprintf(gauche, sizeof(gauche), "ONE SLICE · %s", a);
        if (son_nb_pousses(son()))
            droite = "PUSH ON: EXPORT SETS THE KEYS";
        else if (rendu_se_rend(son()))
            droite = "A RENDER LOSES THESE KEYS";
        else if (prise_coupes_retouchees())
            droite = "CUT BY HAND";
        else if (U.n < son_valeur(R_SLICE_COUNT))
            droite = type_tranches(son()) == SLICE_HITS ? "NO MORE HITS" : "TOO SHORT FOR MORE";
        else if (prises_nb(son()) > 1)
            droite = "THIS TAKE PLAYS ALONE";
        // Les deux ne tiennent pas toujours : les touches s'en vont.
        if (tranches_la() && k_largeur(F_CAP, gauche) + k_largeur(F_CAP, droite) + ENTRE > LARGE)
            snprintf(gauche, sizeof(gauche), "%d SLICES", U.n);
    }
    if (!k_zone(K_CLE(1), sig_texte(sig_texte(1, gauche), droite)))
        return;
    k_effacer(0, LIGNE_INFO - 3, LARGEUR, COUPES_Y - LIGNE_INFO + 3);
    k_texte(MARGE, LIGNE_INFO, F_CAP, K_SECOND, gauche);
    k_texte_droite(MARGE + LARGE, LIGNE_INFO, F_CAP, K_SECOND, droite);
}

static void dessiner_graphe(void)
{
    bool croix = sur_les_coupes();
    int joue = U.note >= 0 && tranches_la() ? U.note - prise_tranche_note(0) : -1;
    uint32_t g = sig(sig(sig(2, U.vus), (uint32_t)U.n), (uint32_t)(croix * 2 + U.tient) << 8 | (uint32_t)U.coupe);
    g = sig(g, (uint32_t)(joue + 1));
    for (int k = 1; k < U.n; k++)
        g = sig(g, U.bords[k]);
    if (k_zone(K_CLE(2), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, COUPES_Y, LARGEUR, CASES_Y - 2 - COUPES_Y);
        k_effacer(0, COUPES_Y, LARGEUR, CASES_Y - 2 - COUPES_Y);
        d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
        // Une tranche sur deux plus sombre ; celle qui s'entend, en blanc.
        for (int i = 0; U.n && i < BARRES; i++)
        {
            int x = GRAPHE_X + i * GRAPHE_L / BARRES, h = (U.traits[i] * DEMI + 127) / 255, k = tranche_sous(x);
            d_rect(x, AXE_Y - h, 1, 2 * h + 1, k == joue ? K_BLANC : k % 2 ? K_SECOND : K_TEXTE);
        }
        // La coupe choisie par-dessus les autres.
        for (int passe = 0; passe < 2; passe++)
            for (int k = 1; k < U.n; k++)
            {
                bool plein = k == U.coupe && (croix || U.tient);
                if (plein != (passe == 1))
                    continue;
                d_rect(colonne(U.bords[k]), CARRE_Y, 1, ONDE_Y + ONDE_H - CARRE_Y, plein ? K_BLANC : K_SECOND);
                k_poignee(k, colonne(U.bords[k]), CARRE_Y, plein);
            }
        d_clip_remettre(d);
    }
    if (tranches_la())
        k_cible(CIBLE_SURFACE, SURFACE_COUPES, GRAPHE_X, COUPES_Y, GRAPHE_L, COUPES_H);
    if (U.n)
        k_cible(CIBLE_SURFACE, SURFACE_ONDE, GRAPHE_X, ONDE_Y, GRAPHE_L, ONDE_H);
}

static void dessiner(void)
{
    dessiner_info();
    dessiner_graphe();
    // Un KIT que CUTS coupe a sa propre première touche (modele/cuire_kit.h).
    const bool kit = son_valeur(R_TYPE) == TYPE_KIT && son_valeur(R_SLICE_MODE) == SLICE_OFF;
    if (k_zone(K_CLE(3), 3 + kit))
    {
        k_effacer(DIT_X, CASES_Y + 5, MARGE + LARGE - DIT_X, 20);
        k_texte(DIT_X, CASES_Y + 5, F_CAP, K_SECOND, kit ? "THE FIRST KEY IS C1," : "THE FIRST KEY IS ROOT,");
        k_texte(DIT_X, CASES_Y + 16, F_CAP, K_SECOND, kit ? "SET CUTS IN KIT" : "IN REC");
    }
    k_bouton(B_AUTO, MARGE, BOUTONS_Y, 112, 24, "BACK TO AUTO CUTS", prise_coupes_retouchees() ? BOUTON_CONTOUR : BOUTON_POINTILLE);
}

// Ce que dit l'écran du haut quand la croix ou le stylet tient une coupe.
static void dire(void)
{
    static bool disait;
    bool dit = tranches_la() && (sur_les_coupes() || U.tient);
    if (dit)
    {
        char nom[32], v[16];
        uint32_t ms = (uint32_t)((uint64_t)(U.bords[U.coupe] - U.bords[0]) * 1000u / prise_freq());
        snprintf(nom, sizeof(nom), "CUT %d OF %d", U.coupe, U.n - 1);
        snprintf(v, sizeof(v), "%u.%03u", (unsigned)(ms / 1000 % 1000), (unsigned)(ms % 1000));
        if (U.tient)
            haut_dire(nom, v, "s", "Pull below the cuts", "to move it finely.", "", -1);
        else
            haut_dire(nom, v, "s", "A: hear the slice.", "A + cross: move it.", "", -1);
    }
    else if (disait)
        haut_taire();
    disait = dit;
}

// Les gestes

static void tirer(const stylet_t *s)
{
    if (s->phase == STYLET_POSE)
    {
        int mieux = PRES + 1;
        U.tient = false;
        for (int k = 1; k < U.n; k++)
        {
            int loin = abs(colonne(U.bords[k]) - s->x);
            if (loin < mieux)
            {
                mieux = loin;
                U.coupe = k;
                U.tient = true;
            }
        }
        U.x = s->x;
        U.place = U.tient ? (int64_t)U.bords[U.coupe] * FIN : 0;
        return;
    }
    if (!U.tient)
        return;
    if (s->phase == STYLET_LEVE)
    {
        U.tient = false;
        return;
    }
    // De là où on l'a prise : la toucher ne la déplace pas.
    int64_t pas = (int64_t)longueur() * (s->x - U.x) / (GRAPHE_L - 1);
    U.place += s->y >= ONDE_Y ? pas : pas * FIN;
    U.x = s->x;
    if (U.place < 0)
        U.place = 0;
    prise_coupe_poser(U.coupe, (uint32_t)(U.place / FIN));
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_SURFACE && s->id == SURFACE_COUPES)
    {
        tirer(s);
    }
    else if (s->genre == CIBLE_SURFACE && s->id == SURFACE_ONDE)
    {
        if (s->phase == STYLET_POSE)
            entendre(tranche_sous(s->x));
        else if (s->phase == STYLET_LEVE)
            taire();
    }
    else if (k_appui(s, CIBLE_BOUTON, B_AUTO))
    {
        prise_coupes_oublier();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    uint32_t croix = appuyees & (KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN);
    if (lachees & KEY_A)
        taire();
    if (!sur_les_coupes())
    {
        if (page_focus() < 0 || !(croix & KEY_UP) || (tenues & KEY_A) || !tranches_la())
            return 0;
        page_focus_lever();             // des cases aux coupes
        return croix;
    }
    if (appuyees & KEY_A)
        entendre(U.coupe);
    else if (croix && (tenues & KEY_A))
    {
        int ms = croix & KEY_LEFT ? -1 : croix & KEY_RIGHT ? 1 : croix & KEY_DOWN ? -10 : 10;
        int trame = (int)U.bords[U.coupe] + ms * (int)prise_freq() / 1000;
        prise_coupe_poser(U.coupe, (uint32_t)(trame > 0 ? trame : 0));
    }
    else if (croix & KEY_LEFT)
        U.coupe = U.coupe > 1 ? U.coupe - 1 : U.n - 1;
    else if (croix & KEY_RIGHT)
        U.coupe = U.coupe < U.n - 1 ? U.coupe + 1 : 1;
    else if (croix & KEY_DOWN)
        page_focus_poser(0);
    return croix | KEY_A;
}

static void tache(void)
{
    mesurer();
    if (!tranches_la() && page_focus() < 0)
        page_focus_poser(0);            // plus de coupes sous la croix
    vue_prise_tete(prise_tete());
    dire();
}

static void ouvrir(void)
{
    // Record a pu montrer une autre prise, qu'on n'a pas gardée.
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, nb, NULL);
    U.vus = 0;
    U.tient = false;
    U.note = -1;
    mesurer();
}

static void fermer(void)
{
    taire();
}

static const page_t PAGE_ =
{
    .nom = "synth_rec_tranches",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "SLICE",
    .tour = 3,
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .quoi = { "The take cut at its hits", "or in equal parts:", "one slice a key." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
