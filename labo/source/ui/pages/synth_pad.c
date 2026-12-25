// TakoTakt Lab : la part de la prise dont on fait un PAD, et MAKE (fiche T20). Planches :
// Pad-Page, Pad-Made.
//
// En haut du graphe, ce que REC garde de la prise, et la part choisie entre ses deux
// carrés : celui de gauche la promène (FROM), celui de droite l'allonge (SPAN). Dessous,
// la nappe qu'on en tire : pas encore faite, en train de se faire, ou faite.
//
// MAKE la fait par étapes (modele/cuire_pad.h), pendant que la page est ouverte ; CANCEL,
// ou B, ou une autre page, l'abandonnent. Faite, le bouton dit AGAIN : plein dès qu'un
// réglage a changé depuis. La DS n'a pas de quoi la faire : elle joue celle qui l'est.
//
// L'écran du haut (la vue « nappe », ici) : la prise et sa part, puis la nappe.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/cuire_pad.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/mesure.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_PAD_FROM, R_PAD_SPAN, R_PAD_SMEAR,
    R_PAD_LENGTH, R_PAD_TONE, R_PAD_TUNE,
};
enum { CASE_FROM = 1, CASE_SPAN };

enum { POIGNEE_FROM, POIGNEE_SPAN };
enum { B_FAIRE, B_ANNULER };

#define PRISE_AXE (GRAPHE_Y + 13)
#define DEMI 13                     // des deux ondes de la page
#define PRISE_BAS (GRAPHE_Y + 41)   // sous les deux traits qui mènent à la nappe
#define NAPPE_H 26
#define NAPPE_AXE (PRISE_BAS + 13)
#define ETAPES_IMAGE 6              // un demi-morceau de nappe par image : une demi-seconde à deux secondes en tout
#define TRAITS_IMAGE 6              // par onde et par appel : l'écran du haut et la page relèvent chacun

#define VUE_AXE 44
#define VUE_DEMI_PRISE 40
#define VUE_DEMI_NAPPE 35

// ---------------------------------------------------------------------------
// Ce qu'on montre

// Une onde en PRISE_TRAITS crêtes, relevées quelques-unes à la fois.
typedef struct
{
    const int16_t *x;
    uint32_t nb, version;
    int lus;
    uint8_t v[PRISE_TRAITS];
} onde_vue_t;

static struct
{
    onde_vue_t prise, nappe;        // ce que REC garde, et la boucle de la nappe
    uint32_t debut, fin, de, a;     // ce qui est gardé, et la part, en trames de la prise
    bool la;                        // il y a une part
    bool a_jour;
    int avance;
    uint8_t refus;
    int depart;                     // la valeur du réglage quand le stylet a pris son carré
    bool dit;                       // l'écran du haut lit ce que dit la page
} U;

static void relever_onde(onde_vue_t *o, const int16_t *x, uint32_t nb)
{
    if (!x || !nb)
    {
        memset(o, 0, sizeof(*o));
        return;
    }
    if (o->x != x || o->nb != nb || o->version != prise_version())
    {
        o->x = x;
        o->nb = nb;
        o->version = prise_version();
        o->lus = 0;
    }
    for (int k = 0; k < TRAITS_IMAGE && o->lus < PRISE_TRAITS; k++, o->lus++)
    {
        const uint32_t de = (uint32_t)((uint64_t)nb * (unsigned)o->lus / PRISE_TRAITS);
        const uint32_t a = (uint32_t)((uint64_t)nb * (unsigned)(o->lus + 1) / PRISE_TRAITS);
        o->v[o->lus] = 0;
        if (a > de)
            prise_barres(x + de, a - de, &o->v[o->lus], 1);
    }
}

static void relever(void)
{
    uint32_t nb;
    U.la = pad_part(&U.debut, &U.fin, &U.de, &U.a);
    const int16_t *prise = prise_gardee(&nb);
    relever_onde(&U.prise, U.fin > U.debut ? prise + U.debut : NULL, U.fin - U.debut);
    const int16_t *nappe = pad_boucle(&nb);
    relever_onde(&U.nappe, nappe, nb);
    U.a_jour = pad_a_jour();
    U.avance = pad_avance();
    U.refus = (uint8_t)pad_refus();
}

// La colonne d'une trame de la prise, de 0 à GRAPHE_L − 1.
static int colonne(uint32_t trame)
{
    const uint32_t nb = U.fin - U.debut;
    return nb ? borner((int)(((uint64_t)(trame - U.debut) * GRAPHE_L + nb / 2) / nb), 0, GRAPHE_L - 1) : 0;
}

static bool dans_la_part(int trait)
{
    return U.la && 2 * trait >= colonne(U.de) && 2 * trait <= colonne(U.a);
}

static uint32_t sig_onde(uint32_t g, const onde_vue_t *o, int de, int a)
{
    for (int i = de; i < a; i++)
        g = sig(g, o->v[i]);
    return g;
}

// Des dixièmes de seconde, au plus près.
static int dixiemes(uint32_t trames)
{
    return borner((int)(((uint64_t)trames * 10 + prise_freq() / 2) / prise_freq()), 0, 9999);
}

// ---------------------------------------------------------------------------
// Le graphe

static void dessiner_prise(int de, int a)
{
    k_effacer(0, PAGE_Y, LARGEUR, PRISE_BAS - PAGE_Y);
    for (int i = 0; i < PRISE_TRAITS; i++)
    {
        const int h = (U.prise.v[i] * DEMI + 127) / 255;
        if (U.prise.nb)
            d_rect(GRAPHE_X + 2 * i, PRISE_AXE - h, 1, 2 * h + 1, dans_la_part(i) ? K_TEXTE : K_MARQUE);
    }
    if (!U.la)
        return;
    d_ligne(GRAPHE_X + de, GRAPHE_Y + 28, GRAPHE_X, PRISE_BAS - 1, K_FILET);
    d_ligne(GRAPHE_X + a, GRAPHE_Y + 28, GRAPHE_X + GRAPHE_L - 1, PRISE_BAS - 1, K_FILET);
    d_rect(GRAPHE_X + de, GRAPHE_Y, 1, 28, K_BLANC);
    d_rect(GRAPHE_X + a, GRAPHE_Y, 1, 28, K_BLANC);
    k_poignee(POIGNEE_FROM, GRAPHE_X + de, GRAPHE_Y + 3, page_focus() == CASE_FROM);
    k_poignee(POIGNEE_SPAN, GRAPHE_X + a, GRAPHE_Y + 3, page_focus() == CASE_SPAN);
}

// Ce qu'on lit à la place de la nappe ; NULL : elle est là.
static const char *mot_de_la_nappe(char t[24])
{
    if (U.avance >= 0)
    {
        snprintf(t, 24, "MAKING IT · %d %%", U.avance % 101);
        return t;
    }
    if (U.refus == PAD_PLEINE)
        return "NOT ENOUGH MEMORY";
    if (U.nappe.nb)
        return NULL;
    if (!U.la && U.prise.nb)
        return "THE TAKE IS TOO SHORT";
    return labo_est_forte() ? "NOT MADE YET" : "MAKE NEEDS THE IPHONE";
}

static void dessiner_nappe(const char *mot)
{
    k_effacer(GRAPHE_X, PRISE_BAS, GRAPHE_L, NAPPE_H + 1);
    if (mot)
    {
        d_pointilles(GRAPHE_X, PRISE_BAS, GRAPHE_L, NAPPE_H, K_MARQUE);
        if (U.avance > 0)
            d_rect(GRAPHE_X, PRISE_BAS + NAPPE_H - 2, GRAPHE_L * U.avance / 100, 2, K_BLANC);
        k_texte_centre(GRAPHE_X, PRISE_BAS + 10, GRAPHE_L, F_CAP, K_SECOND, mot);
        return;
    }
    for (int i = 0; i < PRISE_TRAITS; i++)
    {
        const int h = (U.nappe.v[i] * DEMI + 127) / 255;
        d_rect(GRAPHE_X + 2 * i, NAPPE_AXE - h, 1, 2 * h + 1, K_TEXTE);
    }
    k_tirets(GRAPHE_X, PRISE_BAS, GRAPHE_X, PRISE_BAS + NAPPE_H, 2, 4, K_BLANC);
    k_tirets(GRAPHE_X + GRAPHE_L - 1, PRISE_BAS, GRAPHE_X + GRAPHE_L - 1, PRISE_BAS + NAPPE_H, 2, 4, K_BLANC);
}

static void dessiner(void)
{
    const int de = U.la ? colonne(U.de) : 0, a = U.la ? colonne(U.a) : 0;
    uint32_t g = sig(sig(sig(sig(1, U.la), (uint32_t)de), (uint32_t)a), U.prise.nb != 0);
    g = sig(g, (uint32_t)(page_focus() == CASE_FROM) * 2 + (page_focus() == CASE_SPAN));
    g = sig(g, (uint32_t)k_tenu(CIBLE_POIGNEE, POIGNEE_FROM) * 2 + k_tenu(CIBLE_POIGNEE, POIGNEE_SPAN));
    if (k_zone(K_CLE(1), sig_onde(g, &U.prise, 0, PRISE_TRAITS)))
        dessiner_prise(de, a);

    char t[24];
    const char *mot = mot_de_la_nappe(t);
    if (k_zone(K_CLE(2), mot ? sig_texte(2, mot) : sig_onde(3, &U.nappe, 0, PRISE_TRAITS)))
        dessiner_nappe(mot);

    if (U.la)
    {
        k_poignee_cible(POIGNEE_FROM, GRAPHE_X + de, GRAPHE_Y + 6);
        k_poignee_cible(POIGNEE_SPAN, GRAPHE_X + a, GRAPHE_Y + 6);
    }
    if (U.avance >= 0)
        k_bouton(B_ANNULER, 188, 132, 60, 22, "CANCEL", BOUTON_CONTOUR);
    else
        k_bouton(B_FAIRE, 188, 132, 60, 22, U.nappe.nb ? "AGAIN" : "MAKE",
                 !labo_est_forte() || !U.la ? BOUTON_POINTILLE : U.nappe.nb && U.a_jour ? BOUTON_CONTOUR : BOUTON_PLEIN);
}

// ---------------------------------------------------------------------------
// Les gestes

static int centiemes(uint32_t trames) { return (int)(((uint64_t)trames * 100 + prise_freq() / 2) / prise_freq()); }

static void toucher(const stylet_t *s)
{
    if (k_appui(s, CIBLE_BOUTON, B_ANNULER))
    {
        pad_abandonner();
        return;
    }
    if (k_appui(s, CIBLE_BOUTON, B_FAIRE))
    {
        pad_commencer();
        return;
    }
    // Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
    if (s->genre != CIBLE_POIGNEE || !U.la)
        return;
    const bool from = s->id == POIGNEE_FROM;
    if (s->phase == STYLET_POSE)
    {
        U.depart = centiemes(from ? U.de - U.debut : U.a - U.de);
        page_focus_poser(from ? CASE_FROM : CASE_SPAN);
    }
    else if (s->phase == STYLET_GLISSE && s->x != s->x0)
    {
        const int num = (s->x - s->x0) * centiemes(U.fin - U.debut), demi = num < 0 ? -GRAPHE_L / 2 : GRAPHE_L / 2;
        son_regler(from ? R_PAD_FROM : R_PAD_SPAN, U.depart + (num + demi) / GRAPHE_L);
    }
}

// B arrête ce qui se fait.
static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    if (!(appuyees & KEY_B) || pad_avance() < 0)
        return 0;
    pad_abandonner();
    return KEY_B;
}

// ---------------------------------------------------------------------------
// L'écran du haut

// Tant que la croix ne tient aucune case, ou que la nappe se fait.
static void dire(void)
{
    static const char *const DUREE[] = { "Two seconds that turn", "Four seconds that turn", "Eight seconds that turn" };
    const bool faite = U.nappe.nb != 0;
    const bool dit = U.avance >= 0 || (page_focus() < 0 && (faite || !labo_est_forte()));
    if (U.avance >= 0)
    {
        char v[8];
        snprintf(v, sizeof(v), "%d", U.avance % 101);
        haut_dire("PAD", v, "%", "The part you chose,", "stretched. The take", "does not change.", U.avance * 10);
    }
    else if (dit && faite)
    {
        const int s = dixiemes(U.nappe.nb) / 10;
        const bool forte = labo_est_forte();
        haut_dire("PAD", "Made", "", DUREE[s >= 7 ? 2 : s >= 3 ? 1 : 0], forte ? "without a seam. Change" : "without a seam, made on",
                  forte ? "a setting, then AGAIN." : "the iPhone.", -1);
    }
    else if (dit)
    {
        haut_dire("PAD", "Not here", "", "Stretching a take needs", "the iPhone. Here, it", "plays as it is.", -1);
    }
    else if (U.dit)
    {
        haut_taire();
    }
    U.dit = dit;
}

// ---------------------------------------------------------------------------
// La page

static void tache(void)
{
    if (pad_avance() >= 0)
    {
        for (int i = 0; i < ETAPES_IMAGE && pad_avancer(); i++)
            ;
        uint32_t nb;
        if (pad_avance() < 0 && pad_refus() == PAD_RIEN && pad_boucle(&nb))
            page_focus_lever();     // l'écran du haut dit qu'elle est faite
    }
    relever();
    if (!feuille_ouverte())
        dire();
}

static void ouvrir(void)
{
    uint32_t nb;
    memset(&U, 0, sizeof(U));
    relever();
    if (pad_boucle(&nb) || !labo_est_forte())
        page_focus_lever();
}

static void fermer(void)
{
    pad_abandonner();
}

static const page_t PAGE_ =
{
    .nom = "synth_pad",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "PAD",
    .source = POUR(TYPE_PAD),
    .module = MODULE_OSC,
    .vue = "nappe",
    .quoi = { "A part of the take,", "stretched into a pad", "that never ends." },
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

// ---------------------------------------------------------------------------
// La vue « nappe » : la prise et sa part, ou la nappe une fois faite. Elle relève
// elle-même ce qu'elle montre : EXPORT l'ouvre sans la page.

static void vue_dessiner(void)
{
    const bool nappe = U.nappe.nb != 0;
    const onde_vue_t *o = nappe ? &U.nappe : &U.prise;
    const int demi = nappe ? VUE_DEMI_NAPPE : VUE_DEMI_PRISE;
    char titre[40], droite[24];
    const int d = dixiemes(o->nb), part = dixiemes(U.a - U.de);
    if (nappe)
        strcpy(titre, "THE PAD · NO SEAM");
    else if (U.la)
        snprintf(titre, sizeof(titre), "THE TAKE · %d.%d S CHOSEN", part / 10, part % 10);
    else
        strcpy(titre, "THE TAKE");
    snprintf(droite, sizeof(droite), "%d.%d S · %s K", d / 10, d % 10, prise_freq() > 24000 ? "32" : "16");
    vue_titre(titre, o->nb ? droite : NULL);
    for (int b = 0; b < VUE_COLONNES / VUE_BANDE; b++)
    {
        const int x0 = b * VUE_BANDE, i0 = x0 / 2, i1 = i0 + VUE_BANDE / 2;
        uint32_t g = sig(sig(4, nappe), o->nb != 0);
        for (int i = i0; i < i1; i++)
            g = sig(g, (uint32_t)o->v[i] * 2 + (nappe || dans_la_part(i)));
        if (!vue_bande(b, g, x0, x0 + VUE_BANDE, NULL))
            continue;
        vue_rect(x0, VUE_AXE, VUE_BANDE, 1, K_FILET);
        for (int i = i0; o->nb && i < i1; i++)
        {
            const int h = (o->v[i] * demi + 127) / 255;
            if (h)
                vue_rect(2 * i, VUE_AXE - h, 1, 2 * h + 1, nappe || dans_la_part(i) ? K_TEXTE : K_MARQUE);
        }
        if (nappe && !b)
            vue_tirets(0, 2, 4, K_BLANC);
        if (nappe && x0 + VUE_BANDE == VUE_COLONNES)
            vue_tirets(VUE_COLONNES - 1, 2, 4, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "nappe",
    .tache = relever,
    .dessiner = vue_dessiner,
};
VUE(VUE_)
