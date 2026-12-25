// TakoTakt Lab : la page play_phrase (fiche L16).
//
// Planche : Play-Phrase. Les cinq phrases en haut, les notes de la phrase
// choisie sur ses quatre mesures (la tête de lecture et la mesure en cours en
// blanc quand elle joue), puis les cases.
//
// Une phrase se choisit à son onglet ; aux touches, la croix vers le haut
// depuis la première rangée de cases passe à la suivante. L'écran du haut dit
// la phrase ; pendant qu'on règle une case (stylet ou A tenu), il dit la case.

#include <nds.h>

#include "modele/phrase.h"
#include "ui/pages.h"

static const int16_t CASES[] =
{
    R_PLAY_KEY, R_PLAY_OCTAVE, R_PLAY_TEMPO, R_PLAY_VELOCITY, R_PLAY_LENGTH, R_PLAY_HOLD,
};

static const char *const MOTS[NB_PHRASES] = { "CHORD", "CHORDS", "ARP", "BASS", "LEAD" };

#define ONGLET_L 48
#define ONGLET_Y 26
// Le dessin des notes : 240 × 46 pour les quatre mesures, un peu plus pour le
// dernier trait.
#define NOTES_Y 50
#define NOTES_H 46
#define MESURE_L (GRAPHE_L / PHRASE_MESURES)

// Ce que montre le dessin, pris dans tache : le son du moteur peut tourner
// pendant qu'on dessine.
static struct
{
    phrase_note_t notes[PHRASE_NOTES_MAX];
    int nb;
    int place;              // −1 : rien ne joue
    uint32_t sig;           // les notes
    int haut, bas;          // la plus aiguë et la plus grave
} V;

static void tache(void)
{
    V.nb = phrase_notes(V.notes, PHRASE_NOTES_MAX);
    V.place = phrase_place();
    V.haut = 0;
    V.bas = 127;
    uint32_t g = 1;
    for (int i = 0; i < V.nb; i++)
    {
        const phrase_note_t *n = &V.notes[i];
        V.haut = n->note > V.haut ? n->note : V.haut;
        V.bas = n->note < V.bas ? n->note : V.bas;
        g = sig(sig(sig(g, (uint32_t)n->debut), (uint32_t)n->fin), n->note);
    }
    V.sig = g;

    // En haut : la phrase, sauf pendant qu'on règle une case.
    const stylet_t *s = k_stylet();
    if ((s && s->genre == CIBLE_CASE) || (keysHeld() & KEY_A))
    {
        haut_taire();
        return;
    }
    char accords[PHRASE_TEXTE];
    phrase_accords(accords);
    haut_dire("PHRASE", REGLAGES[R_PLAY_PHRASE].choix[son_valeur(R_PLAY_PHRASE)], "", accords,
              "START plays and stops.", "Y: one chord, any time.", -1);
}

// La rangée d'une note dans le dessin : l'étendue de la phrase centrée, 2,2
// pixels par demi-ton au plus.
static int rangee(int note)
{
    int etendue = V.haut - V.bas, pas10 = etendue > 16 ? 360 / etendue : 22;
    return 23 - (2 * note - V.haut - V.bas) * pas10 / 20;
}

static int colonne(int impulsion)
{
    return impulsion * GRAPHE_L / PHRASE_LONGUEUR;
}

// Une mesure du dessin : ses traits, les notes qui la traversent, la tête.
static void dessiner_mesure(int m)
{
    int x0 = m * MESURE_L, l = MESURE_L + (m == PHRASE_MESURES - 1);
    bool joue = V.place >= 0 && V.place / PHRASE_MESURE == m;
    int tete = joue ? colonne(V.place) : -1;
    uint32_t g = sig(sig(sig(V.sig, (uint32_t)m), (uint32_t)joue), (uint32_t)tete);
    if (!k_zone(K_CLE(1 + m), g))
        return;
    decoupe_t d = d_clip_lire();
    d_clip_et(GRAPHE_X + x0, NOTES_Y, l, NOTES_H);
    k_effacer(GRAPHE_X + x0, NOTES_Y, l, NOTES_H);
    for (int i = 0; i <= PHRASE_MESURES; i++)
        d_rect(GRAPHE_X + i * MESURE_L, NOTES_Y, 1, NOTES_H,
               i == 0 || i == PHRASE_MESURES ? K_MARQUE : K_FILET);
    for (int i = 0; i < V.nb; i++)
    {
        const phrase_note_t *n = &V.notes[i];
        int a = colonne(n->debut) + 2, b = colonne(n->fin) - 3;
        if (b < a + 1)
            b = a + 1;
        d_rect(GRAPHE_X + a, NOTES_Y + rangee(n->note), b - a, 2, joue ? K_BLANC : K_TEXTE);
    }
    if (tete >= 0)
        d_rect(GRAPHE_X + tete, NOTES_Y, 1, NOTES_H, K_BLANC);
    d_clip_remettre(d);
}

static void dessiner(void)
{
    int choisie = son_valeur(R_PLAY_PHRASE);
    for (int i = 0; i < NB_PHRASES; i++)
        k_onglet(i, MARGE + i * ONGLET_L, ONGLET_Y, ONGLET_L, CIBLE_MIN_H, MOTS[i], i == choisie);
    for (int m = 0; m < PHRASE_MESURES; m++)
        dessiner_mesure(m);
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_ONGLET && k_appui(s, CIBLE_ONGLET, s->id))
        son_regler(R_PLAY_PHRASE, s->id);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)lachees;
    // Vers le haut depuis la première rangée : la phrase suivante.
    int place = page_focus();
    if ((appuyees & KEY_UP) && !(tenues & KEY_A) && place >= 0 && place < 4)
    {
        son_regler(R_PLAY_PHRASE, (son_valeur(R_PLAY_PHRASE) + 1) % NB_PHRASES);
        return KEY_UP;
    }
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "play_phrase",
    .lieu = LIEU_PLAY,
    .rang = 0,
    .rail = "PHRASE",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "niveau",
    .quoi = { "Five phrases to hear", "the sound with. START", "plays them anywhere." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
