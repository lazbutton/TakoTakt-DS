// TakoTakt Lab : la page synth_kit (fiche T12), un coup du KIT à la fois.
//
// Planche : Kit-Page. La prise entière, un trait tous les deux pixels, et ses coupes :
// le coup choisi en blanc entre ses deux carrés (START et END), les autres en gris,
// leur numéro en haut. Toucher un coup le choisit (HIT) et le fait entendre tant que
// le stylet est posé. Tirer un carré déplace la coupe : CUTS passe à Hand.
//
// Ce que valent les cases, et ce que le son en garde : modele/cuire_kit.h.

#include <stdio.h>

#include "modele/cuire_kit.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "ui/pages.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_KIT_HIT, R_KIT_START, R_KIT_END,
    R_KIT_TUNE, R_KIT_LEVEL, R_KIT_CHOKE, R_KIT_CUTS,
};
enum { CASE_HIT = 1, CASE_START, CASE_END };

enum { CARRE_START, CARRE_END };
enum { SURFACE_ONDE };
#define AXE_Y (GRAPHE_Y + 34)
#define DEMI 24
#define TRAIT_H 61                  // une coupe, de haut en bas
#define CARRE_Y (GRAPHE_Y + 63)
#define NUMERO_Y (GRAPHE_Y + 2)
#define ZONE_H (CASES_Y - 2 - PAGE_Y)

static struct
{
    int note;                       // le coup qu'on fait entendre, −1 : aucun
    int depart;                     // ce que valait le réglage quand le stylet a pris son carré
    bool dit;                       // l'écran du haut lit ce que dit la page
} U = { .note = -1 };

// La colonne d'une trame ; un pixel avant elle, comme sur la planche : le coup commence
// à droite de son trait.
static int colonne(uint32_t trame)
{
    const uint32_t nb = son()->prise_trames;
    return GRAPHE_X - 1 + (nb ? (int)(((uint64_t)trame * GRAPHE_L + nb / 2) / nb) : 0);
}

static int coup_sous(int x)
{
    int k = 0;
    while (k < kit_nb() - 1 && colonne(kit_bords()[k + 1]) < x)
        k++;
    return k;
}

static void dessiner_onde(int n, int choisi)
{
    const uint8_t *traits = prise_traits();
    const uint32_t *b = kit_bords();
    const uint32_t nb = son()->prise_trames;
    d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
    if (!n)
        return;
    for (int i = 0; i < PRISE_TRAITS; i++)
    {
        const uint32_t milieu = (uint32_t)((uint64_t)nb * (unsigned)(2 * i + 1) / (2 * PRISE_TRAITS));
        const int h = (traits[i] * DEMI + 127) / 255;
        const bool dehors = milieu < b[0] || milieu >= b[n], ici = milieu >= b[choisi] && milieu < b[choisi + 1];
        d_rect(GRAPHE_X + i * GRAPHE_L / PRISE_TRAITS, AXE_Y - h, 1, 2 * h + 1, dehors ? K_MARQUE : ici ? K_BLANC : K_SECOND);
    }
}

static void dessiner_coupes(int n, int choisi, int focus)
{
    const uint32_t *b = kit_bords();
    for (int k = 0; k < n; k++)
        if (k != choisi && k != choisi + 1)
            k_tirets(colonne(b[k]), GRAPHE_Y, colonne(b[k]), GRAPHE_Y + TRAIT_H - 1, 2, 4, K_MARQUE);
    // Les numéros, tant qu'il y a la place ; celui du coup choisi, toujours.
    for (int k = 0; k < n; k++)
    {
        char t[4];
        snprintf(t, sizeof(t), "%d", (k + 1) % 100);
        const int l = k_largeur(F_CAP, t);
        int x = colonne(b[k]) + 3;
        if (k != choisi && x + l + 1 > colonne(b[k + 1]))
            continue;
        if (x + l > GRAPHE_X + GRAPHE_L)
            x = GRAPHE_X + GRAPHE_L - l;
        if (k == choisi)            // un coup trop court : son numéro passe sur ce qui le suit
            k_effacer(x - 1, NUMERO_Y - 1, l + 2, 9);
        k_texte(x, NUMERO_Y, F_CAP, k == choisi ? K_BLANC : K_SECOND, t);
    }
    // Ses deux bords ; un carré à ceux qui se tirent, plein pour celui qu'on règle.
    const bool fin = focus == CASE_END;
    for (int passe = 0; passe < 2; passe++)
        for (int e = CARRE_START; e <= CARRE_END; e++)
        {
            const bool plein = (e == CARRE_END) == fin;
            if (plein != (passe == 1))
                continue;
            const int x = colonne(b[choisi + e]);
            d_rect(x, GRAPHE_Y, 1, TRAIT_H, K_BLANC);
            if (kit_bord_libre(choisi + e))
                k_poignee(e, x, CARRE_Y, plein);
        }
}

static void dessiner(void)
{
    const int n = kit_nb(), choisi = kit_choisi(), focus = page_focus();
    uint32_t g = sig(sig(sig(1, son()->prise_trames), (uint32_t)(n * 256 + choisi)), (uint32_t)(focus == CASE_END));
    const uint8_t *traits = prise_traits();
    for (int i = 0; i < PRISE_TRAITS; i += 4)
        g = sig(g, (uint32_t)traits[i] << 24 | (uint32_t)traits[i + 1] << 16 | (uint32_t)traits[i + 2] << 8 | traits[i + 3]);
    for (int k = 0; n && k <= n; k++)
        g = sig(g, kit_bords()[k]);
    for (int e = CARRE_START; n && e <= CARRE_END; e++)
        g = sig(g, (uint32_t)(kit_bord_libre(choisi + e) * 2 + k_tenu(CIBLE_POIGNEE, e)));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, PAGE_Y, LARGEUR, ZONE_H);
        k_effacer(0, PAGE_Y, LARGEUR, ZONE_H);
        dessiner_onde(n, choisi);
        if (n)
            dessiner_coupes(n, choisi, focus);
        d_clip_remettre(d);
    }
    if (!n)
        return;
    k_cible(CIBLE_SURFACE, SURFACE_ONDE, GRAPHE_X, GRAPHE_Y, GRAPHE_L, TRAIT_H);
    // (Un pixel plus haut que le carré : la cible ne touche pas les cases.)
    for (int e = CARRE_START; e <= CARRE_END; e++)
        if (kit_bord_libre(choisi + e))
            k_poignee_cible(e, colonne(kit_bords()[choisi + e]), CARRE_Y - 1);
}

// Les gestes

static void taire(void)
{
    if (U.note >= 0)
        labo_note_off(U.note);
    U.note = -1;
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_SURFACE)
    {
        if (s->phase == STYLET_POSE && kit_nb())
        {
            const int k = coup_sous(s->x);
            son_regler(R_KIT_HIT, k);
            page_focus_poser(CASE_HIT);
            taire();
            U.note = kit_note(k);
            labo_note_on(U.note, son_valeur(R_PLAY_VELOCITY));
        }
        else if (s->phase == STYLET_LEVE)
        {
            taire();
        }
        return;
    }
    if (s->genre != CIBLE_POIGNEE || (s->id != CARRE_START && s->id != CARRE_END))
        return;
    const int id = s->id == CARRE_END ? R_KIT_END : R_KIT_START;
    if (s->phase == STYLET_POSE)
    {
        U.depart = son_valeur(id);
        page_focus_poser(s->id == CARRE_END ? CASE_END : CASE_START);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        // Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
        const int64_t num = (int64_t)(s->x - s->x0) * son()->prise_trames * 100, den = (int64_t)prise_freq() * GRAPHE_L;
        son_regler(id, U.depart + (int)((num + (num < 0 ? -den / 2 : den / 2)) / den));
    }
}

// START et END se lisent des coupes (cuire_kit.h). Dans un geste, ils en sont ; hors
// d'un geste, on les accorde sans rien dire à l'historique ni marquer le son.
static void accorder(int debut, int fin, bool dans_le_geste)
{
    if (son_valeur(R_KIT_START) == debut && son_valeur(R_KIT_END) == fin)
        return;
    if (dans_le_geste)
    {
        // Jamais l'un sur l'autre en route : une valeur bornée déplacerait la coupe.
        const bool fin_d_abord = debut >= son_valeur(R_KIT_END);
        son_regler(fin_d_abord ? R_KIT_END : R_KIT_START, fin_d_abord ? fin : debut);
        son_regler(fin_d_abord ? R_KIT_START : R_KIT_END, fin_d_abord ? debut : fin);
        return;
    }
    son_t s = *son();
    son_ecrire(&s, R_KIT_END, reglage_max(R_KIT_END));
    son_ecrire(&s, R_KIT_START, debut);
    son_ecrire(&s, R_KIT_END, fin);
    son_remettre(&s);
}

// L'écran du haut : le coup choisi et sa touche ; un bord qui ne se tire pas.
static void dire(void)
{
    const int k = kit_choisi(), focus = page_focus();
    const int bord = k + (focus == CASE_END);
    const bool fixe = (focus == CASE_START || focus == CASE_END) && !kit_bord_libre(bord);
    const bool dit = kit_nb() && (focus == CASE_HIT || fixe);
    if (dit && fixe)
    {
        char v[TEXTE_VALEUR], u[TEXTE_UNITE];
        const int id = focus == CASE_END ? R_KIT_END : R_KIT_START;
        reglage_texte(id, son_valeur(id), v, u);
        haut_dire(reglage_titre(id), v, u, "Equal parts: this edge", "holds. CUTS on Hand", "moves it.", -1);
    }
    else if (dit)
    {
        char v[12], u[16], touche[8], un[32], deux[32] = "Touch the wave to pick", trois[32] = "another one.";
        const int groupe = son_valeur(R_KIT_CHOKE);
        snprintf(v, sizeof(v), "%d", k + 1);
        snprintf(u, sizeof(u), "of %d", kit_nb());
        texte_note(kit_note(k), touche);
        snprintf(un, sizeof(un), "It plays whole, on %s.", touche);
        if (groupe)
        {
            snprintf(deux, sizeof(deux), "CHOKE %c: it cuts short", 'A' + groupe - 1);
            snprintf(trois, sizeof(trois), "the other hits of %c.", 'A' + groupe - 1);
        }
        haut_dire("HIT", v, u, un, deux, trois, -1);
    }
    else if (U.dit)
    {
        haut_taire();
    }
    U.dit = dit;
}

static void tache(void)
{
    // Sous X tenu, on voit et on entend le départ : rien ne s'accorde.
    if (kit_nb() && !historique_ecoute_depart())
    {
        int debut, fin;
        kit_centiemes(kit_choisi(), &debut, &fin);
        accorder(debut, fin, son_geste_en_cours());
    }
    dire();
}

static void ouvrir(void)
{
    U.note = -1;
    U.dit = false;
}

static void fermer(void)
{
    taire();
    // Le son ne garde pas ces deux cases : un son d'avant, seulement regardé, se récrit
    // à l'octet.
    accorder(REGLAGES[R_KIT_START].depart, REGLAGES[R_KIT_END].depart, false);
}

static const page_t PAGE_ =
{
    .nom = "synth_kit",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "KIT",
    .source = POUR(TYPE_KIT),
    .module = MODULE_OSC,
    .vue = "coup",
    .quoi = { "One hit at a time: its", "edges, tune and level,", "and what it cuts short." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
