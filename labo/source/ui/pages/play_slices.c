// TakoTakt Lab : un pad par tranche d'une LOOP (fiche T15). Planche : Loop-Slices.
//
// Touché, un pad fait sauter la boucle à sa tranche, à la case suivante ; tenu,
// il la fait bégayer (modele/motif.h). La boucle arrêtée, il joue la tranche
// comme une touche. RECORD garde ce qu'on touche dans YOURS : l'ordre de la
// boucle, case par case, noté à mesure qu'elle tourne.
//
// Aux touches : la croix passe d'un pad à l'autre (le cadre blanc), A le tient ;
// sans cadre (vers le haut depuis la première rangée, ou à l'arrivée), A est
// RECORD.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/motif.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/loop_coups.h"

enum { B_RECORD };

#define PAD_L 58
#define PAD_PAS_X 60
#define PADS_Y 28
#define GRAND_H 50
#define GRAND_PAS 54
#define PETIT_H 25              // plus de huit tranches : quatre rangées
#define PETIT_PAS 27
#define RECORD_X 188
#define RECORD_Y 138

static struct
{
    int focus;                  // le pad que tient la croix ; −1 : aucun
    int tenu;                   // le pad appuyé ; −1
    bool par_a;                 // par A (sinon le stylet) : c'est à lui de le lever
    int note;                   // la note qui sonne pour lui (la boucle arrêtée) ; −1
    int dernier;                // le dernier touché ; −1
    int joue;                   // celui que joue la boucle ; −1
    bool enregistre;
    bool tournait;              // la boucle a joué depuis RECORD
    int case_vue;               // la case déjà notée (le tour et la case)
    uint8_t avant[DETAIL_ORDRE];    // YOURS au départ de RECORD
} U = { .focus = -1, .tenu = -1, .note = -1, .dernier = -1, .joue = -1, .case_vue = -1 };

static ordre_yours_t *yours(void)
{
    return (ordre_yours_t *)type_detail_ecrire()->ordre;
}

static void lacher(void)
{
    if (U.tenu < 0)
        return;
    if (U.note >= 0)
        labo_note_off(U.note);
    else
        boucle_lever();
    U.tenu = U.note = -1;
    U.par_a = false;
}

static void appuyer(int k)
{
    const loop_coupes_t *c = loop_coupes();
    if (k < 0 || k >= c->n || k == U.tenu)
        return;
    lacher();
    U.tenu = U.dernier = k;
    if (!boucle_toucher(k))
    {
        U.note = c->note + k;
        labo_note_on(U.note, son_valeur(R_PLAY_VELOCITY));
    }
}

// La case de la boucle : son tour et son rang ; −1 : rien ne joue.
static int case_en_cours(int *tranche)
{
    int i = boucle_place(tranche);
    return i < 0 ? -1 : boucle_passe() * BOUCLE_TRANCHES + i;
}

static void commencer(void)
{
    const loop_coupes_t *c = loop_coupes();
    if (!c->n)
        return;
    memcpy(U.avant, type_detail()->ordre, sizeof(U.avant));
    // Ce qu'on ne touche pas reste comme cela jouait.
    boucle_copier(yours(), son_valeur(R_PLAY_ORDER), c->n);
    son_regler(R_PLAY_ORDER, ORDRE_YOURS);
    U.enregistre = true;
    U.tournait = boucle_joue();
    int tr;
    U.case_vue = case_en_cours(&tr);
    if (!boucle_joue() && !phrase_joue())
        phrase_lancer();
}

static void finir(void)
{
    if (!U.enregistre)
        return;
    U.enregistre = false;
    // L'ordre a changé : le son est « EDITED » (la prise et ses coupes ne bougent pas).
    if (memcmp(U.avant, type_detail()->ordre, sizeof(U.avant)))
        type_detail_change();
}

// Chaque case neuve de la boucle, notée d'après ce qu'elle joue.
static void noter(void)
{
    if (!boucle_joue())
    {
        if (U.tournait)
            finir();            // arrêtée (START) : l'ordre est pris
        return;
    }
    U.tournait = true;
    int tr, la_case = case_en_cours(&tr);
    if (la_case < 0 || la_case == U.case_vue)
        return;
    U.case_vue = la_case;
    if (tr >= 0)
        yours()->tranches[la_case % BOUCLE_TRANCHES] = (uint8_t)(tr + 1);
}

static void ouvrir(void)
{
    U.focus = U.dernier = U.joue = -1;
    U.tenu = U.note = -1;
    U.par_a = U.enregistre = false;
}

static void fermer(void)
{
    lacher();
    finir();
}

static void tache(void)
{
    loop_coupes_tache();
    const loop_coupes_t *c = loop_coupes();
    if (!boucle_joue() && c->n)
        boucle_couper(c->bords, c->n, loi_mesures(son_valeur(R_LOOP_BARS)));
    if (U.enregistre)
        noter();
    if (U.focus >= c->n)
        U.focus = c->n - 1;
    if (U.tenu >= c->n)
        lacher();

    int joue = -1;
    if (boucle_place(&joue) < 0 || joue >= c->n)
        joue = -1;
    U.joue = joue;

    // En haut : la tranche qu'on tient, qui joue ou qu'on a touchée ; sinon la première.
    int tr = U.tenu >= 0 ? U.tenu : (U.joue >= 0 ? U.joue : U.dernier);
    if (tr >= c->n)
        tr = -1;
    int mesures = loi_mesures(son_valeur(R_LOOP_BARS)), mesure, temps;
    bool plus;
    loop_coupes_place(tr < 0 ? 0 : tr, mesures, &mesure, &temps, &plus);
    char titre[32], droite[16], nom[12], valeur[12], unite[12];
    snprintf(titre, sizeof(titre), "THE LOOP · %d SLICE%s", c->n, c->n == 1 ? "" : "S");
    snprintf(droite, sizeof(droite), "%d BPM", son_valeur(R_PLAY_TEMPO));
    loop_coups_dire(titre, droite, tr);
    snprintf(nom, sizeof(nom), "SLICE %d", (tr < 0 ? 0 : tr) + 1);
    snprintf(valeur, sizeof(valeur), "Bar %d", mesure);
    snprintf(unite, sizeof(unite), "beat %d%s", temps, plus ? "+" : "");
    haut_dire(nom, valeur, unite, "Touch: the loop jumps", "there, in time. RECORD", "keeps your order: YOURS.", -1);
}

// Le pad k des n : sa place.
static void place(int k, int n, int *x, int *y, int *h)
{
    bool grands = n <= 8;
    *x = MARGE + k % 4 * PAD_PAS_X;
    *y = PADS_Y + k / 4 * (grands ? GRAND_PAS : PETIT_PAS);
    *h = grands ? GRAND_H : PETIT_H;
}

static void dessiner_pad(int k)
{
    const loop_coupes_t *c = loop_coupes();
    int x, y, h;
    place(k, c->n, &x, &y, &h);
    k_cible(CIBLE_TOUCHE, k, x, y, PAD_L, h);
    bool allume = U.tenu >= 0 ? U.tenu == k : U.joue == k;
    int mesure, temps;
    bool plus;
    loop_coupes_place(k, loi_mesures(son_valeur(R_LOOP_BARS)), &mesure, &temps, &plus);
    uint32_t g = sig(sig(sig(sig(1, (uint32_t)c->n), (uint32_t)allume), (uint32_t)(U.focus == k)),
                     (uint32_t)(mesure * 16 + temps * 2 + plus));
    g = loop_coupes_sig(g, k);
    if (!k_zone(K_CLE(1 + k), g))
        return;
    k_effacer(x, y, PAD_L, h);
    if (allume)
        d_arrondi(x, y, PAD_L, h, 4, K_BLANC);
    else
        d_cadre(x, y, PAD_L, h, 4, K_MARQUE);
    if (U.focus == k)
        d_cadre(x + (allume ? 2 : 0), y + (allume ? 2 : 0), PAD_L - (allume ? 4 : 0), h - (allume ? 4 : 0), 4,
                allume ? K_NOIR : K_BLANC);
    bool grand = h == GRAND_H;
    char numero[4], quand[12];
    snprintf(numero, sizeof(numero), "%d", k + 1);
    snprintf(quand, sizeof(quand), "%d.%d%s", mesure, temps, plus ? "+" : "");
    int haut = grand ? y + 4 : y + (h - 9) / 2;
    k_texte(x + 5, haut, F_FORTE, allume ? K_NOIR : K_BLANC, numero);
    k_texte_droite(x + PAD_L - 5, haut + (grand ? 2 : 1), F_CAP, allume ? K_NOIR : K_SECOND, quand);
    if (!grand)
        return;
    int axe = y + h - 22 + 9;
    for (int t = 0; t < LOOP_PETITS; t++)
    {
        int v = (c->petits[k][t] * 9 + 127) / 255;
        d_rect(x + 5 + 2 * t, axe - v, 1, 2 * v + 1, allume ? K_NOIR : K_TEXTE);
    }
}

static void dessiner(void)
{
    const loop_coupes_t *c = loop_coupes();
    for (int k = 0; k < c->n; k++)
        dessiner_pad(k);
    if (k_zone(K_CLE(30), sig(1, (uint32_t)U.enregistre)))
    {
        k_effacer(MARGE, 141, RECORD_X - MARGE - 4, 14);
        k_texte(MARGE, 143, F_CAP, K_SECOND, U.enregistre ? "RECORDING: TAP THE PADS" : "HOLD A PAD: IT STUTTERS");
    }
    k_bouton(B_RECORD, RECORD_X, RECORD_Y, 60, 18, U.enregistre ? "STOP" : "RECORD", BOUTON_PLEIN);
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_TOUCHE)
    {
        if (s->phase == STYLET_POSE)
            appuyer(s->id);
        else if (s->phase == STYLET_LEVE && s->id == U.tenu && !U.par_a)
            lacher();
    }
    else if (k_appui(s, CIBLE_BOUTON, B_RECORD))
    {
        if (U.enregistre)
            finir();
        else
            commencer();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    const int n = loop_coupes()->n;
    uint32_t prises = 0;
    const uint32_t croix = KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN;
    if ((appuyees & croix) && !(tenues & KEY_A) && n)
    {
        int k = U.focus;
        if (k < 0)
            k = appuyees & KEY_UP ? -1 : 0;
        else if (appuyees & KEY_LEFT)
            k = (k + n - 1) % n;
        else if (appuyees & KEY_RIGHT)
            k = (k + 1) % n;
        else if (appuyees & KEY_UP)
            k = k < 4 ? -1 : k - 4;
        else if (k + 4 < n)
            k += 4;
        U.focus = k;
        prises |= appuyees & croix;
    }
    // Ce que A tenait, même le cadre levé depuis.
    if ((lachees & KEY_A) && U.par_a)
    {
        lacher();
        prises |= KEY_A;
    }
    if (U.focus >= 0 && ((appuyees | tenues) & KEY_A))
    {
        if (appuyees & KEY_A)
        {
            appuyer(U.focus);
            U.par_a = U.tenu == U.focus;
        }
        prises |= KEY_A;
    }
    return prises;
}

static const page_t PAGE_ =
{
    .nom = "play_slices",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "SLICES",
    .source = POUR(TYPE_LOOP),
    .module = MODULE_AUCUN,
    .vue = "loop_coups",
    .quoi = { "One pad a slice: jump,", "stutter, and RECORD", "keeps your order." },
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
