// TakoTakt Lab : une LOOP au tempo de PLAY, et son ordre (fiche T15). Planche :
// Loop-Play.
//
// En haut, les cinq ordres ; dessous, les tranches dans l'ordre où elles jouent,
// celles qui ont bougé en blanc, et la tête de lecture ; puis TEMPO, PITCH, GATE
// et SWING. La boucle elle-même est jouée par modele/motif.h, que START lance
// (modele/phrase.c) ; PITCH est au patch (moteur/jeu_loop.c).
//
// Un ordre se choisit à son onglet ; aux touches, la croix vers le haut depuis
// la première case passe au suivant.

#include <stdio.h>

#include <nds.h>

#include "modele/motif.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/loop_coups.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_PLAY_TEMPO, R_PLAY_PITCH, R_PLAY_GATE, R_PLAY_SWING,
};

static const char *const MOTS[NB_ORDRES] = { "STRAIGHT", "HALF", "DOUBLE", "BACK", "YOURS" };

#define ONGLET_L 48
#define ONGLET_Y 26
#define CELLULES_Y 50
#define CELLULES_H 46
#define AXE_Y 78
#define DEMI 16
#define LIGNE_Y 140

// Ce que montre le dessin, pris dans tache : le son du moteur peut tourner
// pendant qu'on dessine.
static struct
{
    int n;                              // les cases
    int tranche[LOOP_TRANCHES];         // celle que joue chacune
    int tete;                           // la colonne de la tête ; −1 : rien ne joue
    bool yours;
} V = { .tete = -1 };

static const ordre_yours_t *yours(void)
{
    return (const ordre_yours_t *)type_detail()->ordre;
}

static void tache(void)
{
    loop_coupes_tache();
    const loop_coupes_t *c = loop_coupes();
    // La boucle arrêtée, sa coupe suit les réglages : en lecture, c'est à qui la lance.
    if (!boucle_joue() && c->n)
        boucle_couper(c->bords, c->n, loi_mesures(son_valeur(R_LOOP_BARS)));

    int ordre = son_valeur(R_PLAY_ORDER), tour = boucle_passe();
    V.n = c->n;
    for (int i = 0; i < V.n; i++)
        V.tranche[i] = boucle_tranche(ordre, yours(), i, V.n, tour);
    int tete = boucle_tete();
    V.tete = V.n && tete >= 0 ? borner(tete * GRAPHE_L / 1000, 0, GRAPHE_L - 1) : -1;
    V.yours = ordre == ORDRE_YOURS;

    int joue = -1;
    if (boucle_place(&joue) < 0 || joue >= V.n)
        joue = -1;
    int tempo = son_valeur(R_PLAY_TEMPO);
    char titre[32], droite[16];
    if (joue >= 0)
        snprintf(titre, sizeof(titre), "THE LOOP · SLICE %d PLAYS", joue + 1);
    else
        snprintf(titre, sizeof(titre), "THE LOOP · %d SLICE%s", V.n, V.n == 1 ? "" : "S");
    snprintf(droite, sizeof(droite), "%d BPM", tempo);
    loop_coups_dire(titre, droite, joue);

    // En haut : à quel tempo, sauf pendant qu'on règle une case.
    const stylet_t *s = k_stylet();
    if ((s && s->genre == CIBLE_CASE) || (keysHeld() & KEY_A))
    {
        haut_taire();
        return;
    }
    char valeur[8], trouve[28];
    snprintf(valeur, sizeof(valeur), "%d", tempo);
    int pris = (son_valeur(R_LOOP_TEMPO) + 5) / 10;
    // Stretch demande une machine forte : ailleurs, les tranches jouent.
    int suit = son_valeur(R_LOOP_FOLLOW);
    if (suit == 1 && !labo_est_forte())
        suit = 0;
    snprintf(trouve, sizeof(trouve), "Found at %d. %s", pris, suit == 1 ? "Stretched" : (suit == 2 ? "Played" : "Each slice"));
    haut_dire("PLAYS AT", valeur, "BPM", trouve,
              suit == 1 ? "by grains: the pitch" : (suit == 2 ? "faster or slower: the" : "lands on its beat: the"),
              suit == 1 ? "does not move." : (suit == 2 ? "pitch moves with it." : "pitch does not move."),
              (tempo - 40) * 1000 / 200);
}

// Une case : la tranche qu'elle joue, en blanc si elle a bougé, la tête.
static void dessiner_case(int i)
{
    const loop_coupes_t *c = loop_coupes();
    int x0 = i * GRAPHE_L / V.n, x1 = (i + 1) * GRAPHE_L / V.n, l = x1 - x0, tr = V.tranche[i];
    bool bougee = tr != i;
    bool tete = V.tete >= x0 && V.tete < x1;
    uint32_t g = sig(sig(sig(sig(1, (uint32_t)tr), (uint32_t)i), (uint32_t)V.n), tete ? (uint32_t)V.tete + 1 : 0);
    g = loop_coupes_sig(g, tr);
    if (!k_zone(K_CLE(1 + i), g))
        return;
    int gx = GRAPHE_X + x0;
    decoupe_t d = d_clip_lire();
    d_clip_et(gx, CELLULES_Y, l, CELLULES_H);     // à seize, le numéro touche au bord
    k_effacer(gx, CELLULES_Y, l, CELLULES_H);
    d_rect(gx, CELLULES_Y, 1, CELLULES_H, i % 4 == 0 ? K_MARQUE : K_FILET);
    if (i == V.n - 1)
        d_rect(gx + l - 1, CELLULES_Y, 1, CELLULES_H, K_MARQUE);
    // La forme de sa tranche, un trait tous les deux pixels.
    int traits = (l - 2 + 1) / 2;
    for (int t = 0; tr >= 0 && tr < c->n && t < traits; t++)
    {
        int de = t * LOOP_PETITS / traits, a = (t + 1) * LOOP_PETITS / traits, crete = 0;
        for (int k = de; k < a || k == de; k++)
            crete = c->petits[tr][k] > crete ? c->petits[tr][k] : crete;
        int v = (crete * DEMI + 127) / 255;
        d_rect(gx + 1 + 2 * t, AXE_Y - v, 1, 2 * v + 1, bougee ? K_BLANC : K_TEXTE);
    }
    char numero[4];
    snprintf(numero, sizeof(numero), "%d", tr + 1);
    k_texte(gx + 3, CELLULES_Y + 2, F_CAP, bougee ? K_BLANC : K_SECOND, numero);
    if (tete)
        d_rect(GRAPHE_X + V.tete, CELLULES_Y, 1, CELLULES_H, K_BLANC);
    d_clip_remettre(d);
}

static void dessiner(void)
{
    int ordre = son_valeur(R_PLAY_ORDER);
    for (int i = 0; i < NB_ORDRES; i++)
        k_onglet(i, MARGE + i * ONGLET_L, ONGLET_Y, ONGLET_L, CIBLE_MIN_H, MOTS[i], i == ordre);
    for (int i = 0; i < V.n; i++)
        dessiner_case(i);
    if (k_zone(K_CLE(30), sig(1, (uint32_t)V.yours)))
    {
        k_effacer(MARGE, LIGNE_Y - 2, LARGE, 16);
        if (V.yours)
            k_texte(MARGE, LIGNE_Y, F_TEXTE, K_SECOND, "YOURS: the order you tapped in SLICES.");
    }
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_ONGLET && k_appui(s, CIBLE_ONGLET, s->id))
        son_regler(R_PLAY_ORDER, s->id);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    // Vers le haut depuis les cases : l'ordre suivant.
    int place = page_focus();
    if ((appuyees & KEY_UP) && !(tenues & KEY_A) && place >= 0 && place < 4)
    {
        son_regler(R_PLAY_ORDER, (son_valeur(R_PLAY_ORDER) + 1) % NB_ORDRES);
        return KEY_UP;
    }
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "play_loop",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "LOOP",
    .source = POUR(TYPE_LOOP),
    .module = MODULE_AUCUN,
    .vue = "loop_coups",
    .quoi = { "The loop in time: its", "order, tempo, pitch,", "gate and swing." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
