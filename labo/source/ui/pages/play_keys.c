// TakoTakt Lab : la page play_keys (fiche L16).
//
// Planche : Play-Keys. Deux octaves au stylet, de C<OCTAVE> au B deux octaves
// plus haut : plus haut sur la touche, plus fort. HOLD garde les notes (les
// retoucher les lâche). OCTAVE − et + ; aux touches, la croix à gauche et à
// droite, et A pour HOLD.
//
// YOURS choisie dans PHRASE : ce qu'on joue ici est la prise (fiche T22). RECORD, entre
// OCTAVE et HOLD, l'arme et l'arrête ; le clic, la première note qui la commence et la
// boucle au bout sont à phrase.c, que le clavier prévient lui-même.

#include <stdio.h>

#include <nds.h>

#include "modele/phrase.h"
#include "modele/phrase_plus.h"
#include "ui/pages.h"

enum { B_MOINS, B_PLUS, B_HOLD, B_RECORD };

#define CLAVIER_X 9         // la première touche blanche
#define CLAVIER_Y 58
#define CLAVIER_H 98
#define BLANCHES 14
#define BLANCHE_PAS 17
#define BLANCHE_L 16
#define NOIRE_L 10
#define NOIRE_H 60
#define DEMI_TONS 24
#define VEL_BAS 30          // la plus douce, au bas d'une touche

static const uint8_t DEMI_TON[7] = { 0, 2, 4, 5, 7, 9, 11 };

// Une noire après la blanche w (0 à 12) ?
static bool noire_apres(int w)
{
    return w >= 0 && w < BLANCHES - 1 && w % 7 != 2 && w % 7 != 6;
}

static int demi_ton_blanche(int w)
{
    return 12 * (w / 7) + DEMI_TON[w % 7];
}

static int gauche_noire(int w)          // le bord gauche de la noire après w
{
    return CLAVIER_X + (w + 1) * BLANCHE_PAS - 5;
}

static int base(void)                   // la note la plus grave du clavier
{
    return 12 * (son_valeur(R_PLAY_OCTAVE) + 2);
}

// La touche sous le stylet (en demi-tons depuis la base), et la force.
static int touche_sous(int x, int y, int *velocite)
{
    int demi = -1, h = CLAVIER_H;
    if (y < CLAVIER_Y + NOIRE_H)
        for (int w = 0; w < BLANCHES - 1 && demi < 0; w++)
            if (noire_apres(w) && x >= gauche_noire(w) && x < gauche_noire(w) + NOIRE_L)
            {
                demi = demi_ton_blanche(w) + 1;
                h = NOIRE_H;
            }
    if (demi < 0)
        demi = demi_ton_blanche(borner((x - CLAVIER_X) / BLANCHE_PAS, 0, BLANCHES - 1));
    int d = borner(y - CLAVIER_Y, 0, h - 1);
    *velocite = 127 - d * (127 - VEL_BAS) / (h - 1);
    return demi;
}

// Ce que montre l'écran, pris dans tache.
static struct
{
    uint32_t tenues;        // un bit par demi-ton depuis la base
    int octave;
    bool hold;
    bool yours;             // RECORD est là
    int etat;               // YOURS_…
} V;

static bool en_prise(void)
{
    return V.etat == YOURS_ARMEE || V.etat == YOURS_PRISE;
}

// Une prise dont START joue la phrase (un kit joue son motif, une boucle ses tranches).
static bool yours_ici(void)
{
    int type = son()->source == SOURCE_PRISE ? son_valeur(R_TYPE) : TYPE_KIT;
    return son_valeur(R_PLAY_PHRASE) == PHRASE_YOURS && type != TYPE_KIT && type != TYPE_LOOP;
}

static void tache(void)
{
    V.octave = son_valeur(R_PLAY_OCTAVE);
    V.hold = son_valeur(R_PLAY_HOLD) != 0;
    V.tenues = 0;
    for (int d = 0; d < DEMI_TONS; d++)
        V.tenues |= (uint32_t)clavier_tenue(base() + d) << d;

    // En haut : les notes tenues (trois au plus, puis combien d'autres).
    int notes[3];
    int n = clavier_notes(notes, 3);
    char texte[32] = "–";
    int lu = 0;
    for (int i = 0; i < n && i < 3; i++)
    {
        char nom[8];
        texte_note(notes[i], nom);
        lu += snprintf(texte + lu, sizeof(texte) - (size_t)lu, "%s%s", i ? " · " : "", nom);
    }
    if (n > 3)
        snprintf(texte + lu, sizeof(texte) - (size_t)lu, " +%d", n - 3);
    V.yours = yours_ici();
    V.etat = V.yours ? yours_etat() : YOURS_ARRET;
    if (V.etat == YOURS_ARMEE)
        haut_dire("KEYS", texte, "", "Play: the first note", "starts the phrase.", "", -1);
    else if (V.etat == YOURS_PRISE)
        haut_dire("KEYS", texte, "", "Recording. At the end", "it loops by itself.", "",
                  1000 * borner(phrase_place(), 0, phrase_longueur()) / phrase_longueur());
    else
        haut_dire("KEYS", texte, "", "Higher on a key is", "louder. HOLD keeps", "the notes down.", -1);
}

// Une colonne du clavier, large d'un pas : la blanche w et les bords des deux
// noires qui l'entourent.
static void dessiner_colonne(int w)
{
    int x = CLAVIER_X + w * BLANCHE_PAS, blanche = demi_ton_blanche(w);
    bool b = V.tenues >> blanche & 1;
    bool avant = noire_apres(w - 1), apres = noire_apres(w);
    bool g = avant && (V.tenues >> (blanche - 1) & 1), d = apres && (V.tenues >> (blanche + 1) & 1);
    uint32_t s = sig(sig(0x4B455953u, (uint32_t)w), (uint32_t)(b + 2 * g + 4 * d));
    if (!k_zone(K_CLE(16 + w), s))
        return;
    decoupe_t dec = d_clip_lire();
    d_clip_et(x, CLAVIER_Y, BLANCHE_PAS, CLAVIER_H);
    k_effacer(x, CLAVIER_Y, BLANCHE_PAS, CLAVIER_H);
    d_arrondi(x, CLAVIER_Y, BLANCHE_L, CLAVIER_H, 2, b ? K_BLANC : K_SECOND);
    if (b)
        d_rect(x + 5, CLAVIER_Y + 84, 6, 6, K_NOIR);
    for (int c = 0; c < 2; c++)
    {
        int v = c ? w : w - 1;
        if (!noire_apres(v))
            continue;
        bool tenue = c ? d : g;
        int xn = gauche_noire(v);
        d_arrondi(xn, CLAVIER_Y, NOIRE_L, NOIRE_H, 1, tenue ? K_BLANC : K_NOIR);
        d_cadre(xn, CLAVIER_Y, NOIRE_L, NOIRE_H, 1, K_MARQUE);
        if (tenue)
            d_rect(xn + 2, CLAVIER_Y + NOIRE_H - 10, 6, 6, K_NOIR);
    }
    d_clip_remettre(dec);
}

static void dessiner(void)
{
    if (k_zone(K_CLE(1), 1))
        k_texte(MARGE, 35, F_CAP, K_SECOND, "OCTAVE");
    k_bouton(B_MOINS, 52, 28, 24, 22, "–", V.octave > REGLAGES[R_PLAY_OCTAVE].min ? BOUTON_CONTOUR : BOUTON_POINTILLE);
    if (k_zone(K_CLE(2), sig(2, (uint32_t)V.octave)))
    {
        char nom[8];
        texte_note(12 * (V.octave + 2), nom);
        k_effacer(78, 32, 30, 14);
        k_texte_centre(78, 34, 30, F_FORTE, K_BLANC, nom);
    }
    k_bouton(B_PLUS, 110, 28, 24, 22, "+", V.octave < REGLAGES[R_PLAY_OCTAVE].max ? BOUTON_CONTOUR : BOUTON_POINTILLE);
    if (V.yours)
        k_bouton(B_RECORD, 140, 28, 52, 22, en_prise() ? "STOP" : "RECORD", BOUTON_CONTOUR);
    k_bouton(B_HOLD, 196, 28, 52, 22, "HOLD", V.hold ? BOUTON_PLEIN : BOUTON_CONTOUR);
    k_cible(CIBLE_SURFACE, 0, MARGE, CLAVIER_Y, LARGE, CLAVIER_H);
    for (int w = 0; w < BLANCHES; w++)
        dessiner_colonne(w);
}

static void octave_de(int pas)
{
    son_regler(R_PLAY_OCTAVE, son_valeur(R_PLAY_OCTAVE) + pas);
}

static void basculer_hold(void)
{
    son_regler(R_PLAY_HOLD, !son_valeur(R_PLAY_HOLD));
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_SURFACE)
    {
        int velocite, demi = touche_sous(s->x, s->y, &velocite);
        if (s->phase == STYLET_POSE)
            clavier_poser(base() + demi, velocite);
        else if (s->phase == STYLET_LEVE)
            clavier_lever();
        else if (s->dedans)
            clavier_glisser(base() + demi, velocite);
        return;
    }
    if (k_appui(s, CIBLE_BOUTON, B_MOINS))
        octave_de(-1);
    else if (k_appui(s, CIBLE_BOUTON, B_PLUS))
        octave_de(1);
    else if (k_appui(s, CIBLE_BOUTON, B_HOLD))
        basculer_hold();
    else if (k_appui(s, CIBLE_BOUTON, B_RECORD))
    {
        if (en_prise())
            phrase_arreter();
        else
            phrase_enregistrer();
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    if (appuyees & KEY_LEFT)
        octave_de(-1);
    if (appuyees & KEY_RIGHT)
        octave_de(1);
    if (appuyees & KEY_A)
        basculer_hold();
    // A est à la page de bout en bout : pas de « A seul » du socle.
    return (appuyees & (KEY_LEFT | KEY_RIGHT)) | ((appuyees | tenues | lachees) & KEY_A);
}

// Partie avec le stylet posé (SELECT, L, R) : la note ne reste pas.
static void fermer(void)
{
    clavier_lever();
}

static const page_t PAGE_ =
{
    .nom = "play_keys",
    .lieu = LIEU_PLAY,
    .rang = 1,
    .rail = "KEYS",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .quoi = { "Two octaves under the", "stylus. Higher on a", "key is louder." },
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
