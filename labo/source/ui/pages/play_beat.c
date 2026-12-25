// TakoTakt Lab : la page play_beat, le motif d'un KIT (fiche T13).
// Planche : Kit-Beat.
//
// En haut les cinq motifs (FOUR, BREAK, TEK, HALF, YOURS), puis les seize pas du
// coup choisi (la case HIT), chacun une cible de 28 × 26. Toucher un pas d'un
// motif tout fait le recopie dans YOURS, passe à YOURS et change le pas ; si
// YOURS tient déjà autre chose, la page demande d'abord (ce qu'on a tapé ne
// revient pas par l'historique). À 32 pas les boutons montrent la moitié où est
// la lecture ; à l'arrêt, le motif touché de nouveau passe à l'autre moitié. À
// 8 pas, seuls les huit premiers sont là.
//
// L'écran du haut : le motif entier (vue « grille »), et « BEAT Tek » tant que
// la croix tient HIT ; sur une autre case, le réglage de cette case.
//
// Rien ne joue d'ici : START lance le motif (modele/phrase.c, fiche T22).

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/motif.h"
#include "ui/pages.h"
#include "ui/vues/decoupe.h"
#include "ui/vues/grille.h"

#define NB_PAS 16
#define ONGLETS_Y 26
#define ONGLET_L (LARGE / NB_BEATS)
#define PAS_Y 52
#define PAS_PAS_X 30
#define PAS_PAS_Y 28
#define PAS_L 28
#define PAS_H 26

static const char *const ONGLETS[NB_BEATS] = { "FOUR", "BREAK", "TEK", "HALF", "YOURS" };
static const char *const NOMS[NB_BEATS] = { "Four", "Break", "Tek", "Half", "Yours" };

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_KIT_HIT, R_PLAY_TEMPO, R_PLAY_SWING, R_PLAY_STEPS,
};

static struct
{
    uint8_t moitie;             // à 32 pas : 0, les seize premiers ; 1, les seize derniers
    int8_t demande_pas;         // le pas qui attend la réponse de la feuille
} B;

static const beat_yours_t *yours(void)
{
    return (const beat_yours_t *)type_detail()->motif;
}

static int motif(void)
{
    return borner(son_valeur(R_PLAY_BEAT), 0, NB_BEATS - 1);
}

static int nb_pas(void)
{
    return beat_pas(son_valeur(R_PLAY_STEPS));
}

static int coup(void)
{
    const int n = kit_nb_coups();
    return borner(son_valeur(R_KIT_HIT), 0, n > 0 ? n - 1 : 0);
}

static int debut(void)          // le pas du premier bouton
{
    return nb_pas() > NB_PAS ? B.moitie * NB_PAS : 0;
}

static int nb_boutons(void)
{
    return nb_pas() < NB_PAS ? nb_pas() : NB_PAS;
}

// Un pas touché : rien ne devient fort, ou le pas se tait.
static void basculer(int pas)
{
    const int m = motif();
    beat_yours_t *y = (beat_yours_t *)type_detail_ecrire()->motif;
    if (m != BEAT_YOURS)
    {
        beat_copier(y, m);
        son_regler(R_PLAY_BEAT, BEAT_YOURS);
    }
    beat_basculer(y, coup(), pas);
    // Le motif n'est pas au sample : « EDITED », sans recuire (type_detail_change).
    son_alterer();
}

static void repondu(bool oui)
{
    if (oui)
        basculer(B.demande_pas);
}

// Toucher un motif tout fait écrase ce que YOURS gardait : le demander, sauf si
// YOURS n'en est que la copie ou est vide.
static void toucher_pas(int pas)
{
    const int m = motif();
    if (m != BEAT_YOURS && !beat_vide(yours()))
    {
        beat_yours_t copie;
        beat_copier(&copie, m);
        if (memcmp(&copie, yours(), sizeof(copie)))
        {
            char ligne[32];
            snprintf(ligne, sizeof(ligne), "%s would take its place.", NOMS[m]);
            B.demande_pas = (int8_t)pas;
            feuille_ouvrir(&(feuille_t){
                .sur = "BEFORE CHANGING A STEP",
                .titre = "Replace your beat?",
                .lignes = { "YOURS already holds a beat.", ligne, "" },
                .non = "KEEP IT",
                .oui = "REPLACE",
                .reponse = repondu,
            });
            return;
        }
    }
    basculer(pas);
}

static void ouvrir(void)
{
    B.moitie = 0;
    vue_grille_depuis(debut());
}

static void dire(void)
{
    static bool disait;
    // La case HIT ne dit pas plus que « hit N » : le motif prend sa place.
    const bool dit = !feuille_ouverte() && page_focus() <= 0;
    if (dit)
    {
        char l1[32], l2[32], l3[32];
        const int c = coup() + 1;
        if (nb_pas() > NB_PAS)
        {
            snprintf(l1, sizeof(l1), "Steps %d–%d of", debut() + 1, debut() + NB_PAS);
            snprintf(l2, sizeof(l2), "hit %d.", c);
            if (beat_place() >= 0)
                snprintf(l3, sizeof(l3), "Following the beat.");
            else
                snprintf(l3, sizeof(l3), "Tap %s again: %s.", ONGLETS[motif()], B.moitie ? "1–16" : "17–32");
        }
        else
        {
            snprintf(l1, sizeof(l1), "Your hits, in a pattern.");
            snprintf(l2, sizeof(l2), "The %s steps below", nb_pas() == 8 ? "eight" : "sixteen");
            snprintf(l3, sizeof(l3), "belong to hit %d.", c);
        }
        haut_dire("BEAT", NOMS[motif()], "", l1, l2, l3, -1);
    }
    else if (disait)
        haut_taire();
    disait = dit;
}

static void tache(void)
{
    const int place = beat_place();
    if (nb_pas() > NB_PAS && place >= 0)
        B.moitie = place >= NB_PAS;
    vue_grille_depuis(debut());
    dire();
}

static void dessiner_pas(int i, int n)
{
    const int x = MARGE + i % 8 * PAS_PAS_X, y = PAS_Y + i / 8 * PAS_PAS_Y, pas = debut() + i;
    const bool la = i < n;
    const bool joue = la && beat_force(motif(), yours(), coup(), pas) != FORCE_RIEN;
    if (la)
        k_cible(CIBLE_BOUTON, i, x, y, PAS_L, PAS_H);
    if (!k_zone(K_CLE(10 + i), sig(sig(0x50415321u, (uint32_t)(la * 2 + joue)), (uint32_t)pas)))
        return;
    k_effacer(x, y, PAS_L, PAS_H);
    if (!la)
        return;
    char t[12];
    snprintf(t, sizeof(t), "%d", pas + 1);
    if (joue)
        d_arrondi(x, y, PAS_L, PAS_H, 3, K_BLANC);
    else
        d_cadre(x, y, PAS_L, PAS_H, 3, K_MARQUE);
    k_texte_centre(x, y + 9, PAS_L, F_CAP, joue ? K_NOIR : pas % 4 ? K_SECOND : K_TEXTE, t);
}

static void dessiner(void)
{
    for (int i = 0; i < NB_BEATS; i++)
        k_onglet(i, MARGE + i * ONGLET_L, ONGLETS_Y, ONGLET_L, 22, ONGLETS[i], motif() == i);
    const int n = nb_boutons();
    for (int i = 0; i < NB_PAS; i++)
        dessiner_pas(i, n);
}

static void toucher(const stylet_t *s)
{
    if (s->phase != STYLET_LEVE || !s->dedans)
        return;
    if (s->genre == CIBLE_ONGLET)
    {
        if (s->id == motif() && nb_pas() > NB_PAS && beat_place() < 0)
            B.moitie ^= 1;
        else
            son_regler(R_PLAY_BEAT, s->id);
    }
    else if (s->genre == CIBLE_BOUTON && s->id < nb_boutons())
        toucher_pas(debut() + s->id);
}

static const page_t PAGE_ =
{
    .nom = "play_beat",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "BEAT",
    .source = POUR(TYPE_KIT),
    .module = MODULE_AUCUN,
    .vue = "grille",
    .quoi = { "Your hits in a beat:", "sixteen steps for", "the chosen hit." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .cases_y = 120,
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
