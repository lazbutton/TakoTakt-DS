// TakoTakt Lab : le tempo, les mesures et les coupes d'une LOOP (fiche T14).
// Planche : Loop-Page.
//
// Le graphe : la prise, les barres de mesure en blanc, les temps en gris, les
// croches en petits traits du haut, dont ceux où une tranche commence plus clairs ;
// dessous, deux carrés. Celui de gauche glisse la boucle entière ; celui de droite
// déplace sa fin, et le tempo suit. TEMPO, BARS, START et END restent d'accord dans
// modele/cuire_loop.c : la page n'a qu'à les régler.
//
// À l'arrivée d'une prise, la boucle se cale : sur le tempo du clic, ou trouvé, s'il
// est su (prise_tempo) ; sinon la page écoute la prise (modele/ecoute.h), quand rien
// ne sonne ; sinon elle compte le tempo de START à END. Une seule fois : revenir en
// arrière dans l'historique ne la recale pas.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/cuire_loop.h"
#include "modele/ecoute.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_LOOP_TEMPO, R_LOOP_BARS, R_LOOP_CUTS,
    R_LOOP_FOLLOW, R_REC_START, R_REC_END, R_REC_REVERSE,
};
enum { CASE_FOLLOW = 4, CASE_START, CASE_END };

enum { CARRE_START, CARRE_END, NB_CARRES };
static const int16_t REGLAGE_DE[NB_CARRES] = { R_REC_START, R_REC_END };

#define AXE_Y (GRAPHE_Y + 33)       // le milieu de l'onde
#define DEMI 24
#define TRAITS_H 60                 // les barres et les temps
#define CROCHE_H 5
#define CARRES_Y (GRAPHE_Y + 64)
#define NOMS_Y 88                   // « BAR 1 »
#define ENTRE 4                     // autour d'un nom de mesure

#define VUE_MILIEU 51               // l'onde de l'écran du haut
#define VUE_DEMI 35
#define VUE_BANDE_L 24
#define VUE_NOMS_Y 37

#define PATIENCE 20                 // les images avant de caler : la case TYPE ne fait peut-être que passer

static struct
{
    loop_t l;
    uint32_t total;
    uint32_t bords[TRANCHES_MAX + 1];
    int n;
    int tete;                       // la colonne de la lecture dans la prise ; −1 : rien ne joue
    int images;                     // depuis que la page est là, ou que la prise a changé
    uint32_t version;
    uint32_t calee;                 // la prise et les réglages, juste avant qu'on les cale
    bool ecoute;
    int valeur_prise;               // le réglage quand le stylet a pris son carré
} U = { .tete = -1 };

static ecoute_t OREILLE;
static prise_t ecoutee;

// ---------------------------------------------------------------------------
// Caler la boucle à l'arrivée

static uint32_t etat(void)
{
    uint32_t g = sig(sig(sig(1, prise_version()), son()->prise_trames), (uint32_t)son_valeur(R_LOOP_TEMPO));
    g = sig(sig(g, (uint32_t)son_valeur(R_LOOP_BARS)), (uint32_t)son_valeur(R_REC_START));
    return sig(g, (uint32_t)son_valeur(R_REC_END));
}

// La boucle dit un autre tempo que la prise (un outil l'a étirée), ou ne dit rien de juste.
static bool a_caler(uint32_t su)
{
    if (!U.l.juste)
        return true;
    const uint32_t ecart = su > U.l.milli_bpm ? su - U.l.milli_bpm : U.l.milli_bpm - su;
    return su && ecart > 100;
}

static void caler(void)
{
    if (!prise_de(son()) || !U.l.milli_bpm || historique_ecoute_depart() || son_geste_en_cours() || k_stylet()
        || rendu()->etat == RENDU_EN_COURS)
    {
        U.ecoute = false;
        return;
    }
    if (U.version != prise_version())
    {
        U.version = prise_version();
        U.images = 0;
        U.ecoute = false;
    }
    if (U.images < PATIENCE)
    {
        U.images++;
        return;
    }
    if (U.ecoute)
    {
        // Une étape par image, et rien pendant qu'une note sonne : sur la DS, une
        // étape dure presque autant que l'avance du son.
        if (labo_voix() || ecoute_avancer(&OREILLE))
            return;
        U.ecoute = false;
        U.calee = etat();                       // revenir à cette ligne de l'historique n'y changera rien
        if (OREILLE.milli_bpm && loop_caler(OREILLE.milli_bpm, OREILLE.debut, OREILLE.temps / 4))
            return;
        loop_compter();
        U.calee = etat();
        return;
    }
    const uint32_t su = loop_tempo_su(son());
    if (!a_caler(su) || U.calee == etat())
        return;
    // Un son d'avant les types : ses bornes sont les siennes, on ne fait que compter.
    if (!type_choisi(son()))
    {
        loop_compter();
    }
    else if (su)
    {
        U.calee = etat();
        if (loop_caler(su, U.l.debut, 0))
            return;
        loop_compter();
    }
    else
    {
        ecoutee = (prise_t){ .note = PRISE_SANS_NOTE };
        ecoutee.pcm = (int16_t *)prise_gardee(&ecoutee.nb);     // l'oreille ne fait que la lire
        ecoutee.debut = U.l.debut;
        ecoutee.fin = ecoutee.nb;
        ecoute_commencer(&OREILLE, &ecoutee);
        U.ecoute = true;
        return;
    }
    U.calee = etat();
}

// ---------------------------------------------------------------------------
// Le dessin

static int colonne(uint32_t trame)
{
    if (!U.total)
        return 0;
    const uint32_t x = (uint32_t)(((uint64_t)trame * GRAPHE_L + U.total / 2) / U.total);
    return x < GRAPHE_L ? (int)x : GRAPHE_L - 1;
}

// La place du k-ième des « parts » de la boucle.
static int colonne_de(int k, int parts)
{
    return colonne(U.l.debut + (uint32_t)((uint64_t)U.l.longueur * (unsigned)k / (unsigned)parts));
}

static bool dans_la_boucle(int trait)
{
    const uint32_t milieu = (uint32_t)((uint64_t)U.total * (unsigned)(2 * trait + 1) / (2 * PRISE_TRAITS));
    return milieu >= U.l.debut && milieu < U.l.fin;
}

// Le nom d'une mesure s'il tient avant ce qui le suit : « BAR 3 », « 3 », ou rien.
static bool nom_de_mesure(int m, int x, int droite, char nom[12])
{
    snprintf(nom, 12, "BAR %d", (m + 1) % 100);
    if (x + k_largeur(F_CAP, nom) + ENTRE <= droite)
        return true;
    snprintf(nom, 12, "%d", (m + 1) % 100);
    return x + k_largeur(F_CAP, nom) + ENTRE <= droite;
}

static uint32_t signature_onde(uint32_t g)
{
    const uint8_t *traits = prise_traits();
    g = sig(sig(sig(sig(g, U.total), U.l.debut), U.l.fin), U.l.longueur);
    g = sig(sig(g, (uint32_t)U.l.mesures), prise_de(son()));
    for (int i = 0; i < PRISE_TRAITS; i += 4)
        g = sig(g, (uint32_t)traits[i] << 24 | (uint32_t)traits[i + 1] << 16 | (uint32_t)traits[i + 2] << 8 | traits[i + 3]);
    return g;
}

static void dessiner_noms(int fin)
{
    for (int m = 0; m < U.l.mesures; m++)
    {
        // Le premier à côté du carré de START ; aucun sous celui de END.
        const int x = colonne_de(m, U.l.mesures) + (m ? 4 : 8);
        const int droite = m + 1 < U.l.mesures ? colonne_de(m + 1, U.l.mesures) + ENTRE : fin - 4;
        char nom[12];
        if (nom_de_mesure(m, x, droite, nom))
            k_texte(GRAPHE_X + x, NOMS_Y, F_CAP, K_SECOND, nom);
    }
}

static void dessiner(void)
{
    const int focus = page_focus(), temps = 4 * U.l.mesures;
    const int x[NB_CARRES] = { colonne(U.l.debut), colonne(U.l.fin) };
    uint32_t g = signature_onde(2);
    for (int k = 0; k <= U.n; k++)
        g = sig(g, U.bords[k]);
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, (uint32_t)(k_tenu(CIBLE_POIGNEE, k) * 2 + (focus == CASE_START + k)));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, PAGE_Y, LARGEUR, CASES_Y - 2 - PAGE_Y);
        k_effacer(0, PAGE_Y, LARGEUR, CASES_Y - 2 - PAGE_Y);
        d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
        for (int k = 0; U.total && k <= temps; k++)
        {
            const int xt = GRAPHE_X + colonne_de(k, temps);
            if (k % 4 == 0)
                k_tirets(xt, GRAPHE_Y, xt, GRAPHE_Y + TRAITS_H - 1, 2, 4, K_BLANC);
            else
                d_rect(xt, GRAPHE_Y, 1, TRAITS_H, K_FILET);
        }
        // Les croches, tant qu'elles se distinguent ; puis où commence chaque tranche.
        for (int k = 0; U.total && k < 2 * temps && U.l.mesures < 8; k++)
            d_rect(GRAPHE_X + colonne_de(k, 2 * temps), GRAPHE_Y, 1, CROCHE_H, K_MARQUE);
        for (int k = 0; k < U.n; k++)
            d_rect(GRAPHE_X + colonne(U.bords[k]), GRAPHE_Y, 1, CROCHE_H, K_TEXTE);
        const uint8_t *traits = prise_traits();
        for (int i = 0; prise_de(son()) && i < PRISE_TRAITS; i++)
        {
            const int h = (traits[i] * DEMI + 127) / 255;
            d_rect(GRAPHE_X + 2 * i, AXE_Y - h, 1, 2 * h + 1, dans_la_boucle(i) ? K_TEXTE : K_MARQUE);
        }
        if (U.total)
            dessiner_noms(x[CARRE_END]);
        for (int k = 0; U.total && k < NB_CARRES; k++)
            k_poignee(k, GRAPHE_X + x[k], CARRES_Y, focus == CASE_START + k);
        d_clip_remettre(d);
    }
    for (int k = 0; U.total && k < NB_CARRES; k++)
        k_poignee_cible(k, GRAPHE_X + x[k], CARRES_Y);
}

// Ce que dit FOLLOW, en haut : la planche, et ce que la DS ne sait pas faire.
static void dire(void)
{
    static bool disait;
    const stylet_t *s = k_stylet();
    const bool dit = page_focus() == CASE_FOLLOW && !s && !(keysHeld() & KEY_A);
    if (dit)
    {
        const int voulu = son_valeur(R_LOOP_FOLLOW);
        if (voulu == LOOP_SPEED)
            haut_dire("FOLLOW", "Speed", "", "Like a tape: faster is", "higher, slower is lower.", "", -1);
        else if (voulu == LOOP_SLICES)
            haut_dire("FOLLOW", "Slices", "", "Each slice starts on its", "beat, at any tempo. The", "DS can play it this way.", -1);
        else if (loop_suivi(son()) == LOOP_STRETCH)
            haut_dire("FOLLOW", "Stretch", "", "The beat follows, by", "grains, and the pitch", "does not move.", -1);
        else
            haut_dire("FOLLOW", "Stretch", "", "Only on the iPhone. The", "DS plays it as Slices,", "each one on its beat.", -1);
    }
    else if (disait)
        haut_taire();
    disait = dit;
}

// ---------------------------------------------------------------------------
// Les gestes

// Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES)
        return;
    const int id = REGLAGE_DE[s->id];
    if (s->phase == STYLET_POSE)
    {
        U.valeur_prise = son_valeur(id);
        page_focus_poser(CASE_START + s->id);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        const int64_t num = (int64_t)(s->x - s->x0) * son()->prise_trames * 100, den = (int64_t)prise_freq() * GRAPHE_L;
        const int v = U.valeur_prise + (int)((num + (num < 0 ? -den / 2 : den / 2)) / den);
        son_regler(id, v);
    }
}

static void relever(void)
{
    loop_lire(son(), &U.l);
    U.total = U.l.milli_bpm ? son()->prise_trames : 0;
    U.n = loop_tranches(son(), U.bords);
}

// (Quinze fois par seconde, comme ce qui bouge dans les autres vues.)
static void relever_tete(void)
{
    static int images;
    if (++images % 4)
        return;
    int tete = prise_tete();
    if (tete >= 0 && loop_suivi(son()) == LOOP_STRETCH)
    {
        // Par grains, la lecture est où est le nuage dans sa tranche.
        uint32_t de, a;
        const int ou = synthe_grain_tete(PISTE_LABO, NULL);
        tete = prise_zone(&de, &a) >= 0 && ou >= 0 ? (int)(de + (uint32_t)((uint64_t)(a - de) * (uint32_t)ou / 65536u)) : -1;
        if (tete >= 0 && son_valeur(R_REC_REVERSE))
            tete = (int)(de + a) - 1 - tete;
    }
    U.tete = tete >= 0 && U.total ? colonne((uint32_t)tete) : -1;
}

static void tache(void)
{
    relever();
    caler();
    relever();
    relever_tete();
    dire();
}

static void ouvrir(void)
{
    U.images = 0;
    U.ecoute = false;
    relever();
}

static const page_t PAGE_ =
{
    .nom = "synth_loop",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "LOOP",
    .source = POUR(TYPE_LOOP),
    .module = MODULE_OSC,
    .vue = "loop_mesures",
    .quoi = { "The tempo of a loop, its", "bars and slices, how it", "follows PLAY." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)

// ---------------------------------------------------------------------------
// La vue du haut : la boucle sur ses mesures. Elle montre ce que la page a relevé ;
// ailleurs (EXPORT la montre aussi), elle le relève elle-même.
static void vue_tache(void)
{
    if (page() == &PAGE_)
        return;
    U.ecoute = false;
    relever();
    relever_tete();
}

// (mesure.h, ce que partagent les vues, a un autre ecoute_t que celui de l'oreille : ce
// fichier ne peut pas avoir les deux, et n'a besoin que d'une bande.)
static bool vue_bande_boucle(int bande, uint32_t signature)
{
    if (!k_zone(K_CLE(bande), signature))
        return false;
    d_clip(VUE_X + bande * VUE_BANDE_L, VUE_DESSIN_Y, VUE_BANDE_L, VUE_DESSIN_H);
    k_effacer(VUE_X + bande * VUE_BANDE_L, VUE_DESSIN_Y, VUE_BANDE_L, VUE_DESSIN_H);
    return true;
}

static void vue_dessiner(void)
{
    char titre[32], droite[20];
    if (!U.total)
        strcpy(titre, "THE LOOP");
    else
        snprintf(titre, sizeof(titre), "THE LOOP · %d BAR%s OF 4", U.l.mesures, U.l.mesures > 1 ? "S" : "");
    const unsigned dixiemes = (unsigned)((U.l.milli_bpm + 50) / 100) % 100000u;
    if (U.ecoute)
        strcpy(droite, "FINDING THE TEMPO");
    else if (U.total)
        snprintf(droite, sizeof(droite), "%u.%u BPM", dixiemes / 10, dixiemes % 10);
    else
        droite[0] = 0;
    vue_titre(titre, droite);

    const int temps = 4 * U.l.mesures;
    const uint32_t g = signature_onde(3);
    const uint8_t *traits = prise_traits();
    for (int b = 0; b < VUE_L / VUE_BANDE_L; b++)
    {
        const int x0 = b * VUE_BANDE_L, x1 = x0 + VUE_BANDE_L;
        const bool tete = U.tete >= x0 && U.tete < x1;
        if (!vue_bande_boucle(b, sig(g, tete ? (uint32_t)U.tete + 1 : 0)))
            continue;
        d_rect(VUE_X + x0, VUE_DESSIN_Y + VUE_MILIEU, VUE_BANDE_L, 1, K_FILET);
        for (int k = 0; U.total && k <= temps; k++)
        {
            const int x = colonne_de(k, temps);
            if (x < x0 || x >= x1)
                continue;
            if (k % 4 == 0)
                k_tirets(VUE_X + x, VUE_DESSIN_Y, VUE_X + x, VUE_DESSIN_Y + VUE_DESSIN_H - 1, 2, 4, K_BLANC);
            else
                d_rect(VUE_X + x, VUE_DESSIN_Y, 1, VUE_DESSIN_H, K_FILET);
        }
        for (int i = x0 / 2; prise_de(son()) && i < x1 / 2; i++)
        {
            const int h = (traits[i] * VUE_DEMI + 127) / 255;
            d_rect(VUE_X + 2 * i, VUE_DESSIN_Y + VUE_MILIEU - h, 1, 2 * h + 1, dans_la_boucle(i) ? K_TEXTE : K_MARQUE);
        }
        for (int m = 0; U.total && m < U.l.mesures; m++)
        {
            const int x = colonne_de(m, U.l.mesures) + 4, droite_m = colonne_de(m + 1, U.l.mesures) + ENTRE;
            char nom[12];
            if (x < x1 && nom_de_mesure(m, x, droite_m, nom) && x + k_largeur(F_CAP, nom) > x0)
                k_texte(VUE_X + x, VUE_NOMS_Y, F_CAP, K_SECOND, nom);
        }
        if (tete)
            d_rect(VUE_X + U.tete, VUE_DESSIN_Y, 1, VUE_DESSIN_H, K_BLANC);
        d_clip(0, VUE_Y, LARGEUR, VUE_H);       // celle que pose haut.c autour d'une vue
    }
}

static const vue_t VUE_ =
{
    .nom = "loop_mesures",
    .ouvrir = vue_tache,
    .tache = vue_tache,
    .dessiner = vue_dessiner,
};
VUE(VUE_)
