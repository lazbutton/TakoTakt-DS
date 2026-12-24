// TakoTakt Lab : l'essai de la page play_phrase (fiche L16), sur la fausse DS.
//
// Planche : Play-Phrase. Les onglets au stylet et à la croix, les cases, ce que
// dit l'écran du haut, START, la tête de lecture. La phrase elle-même, ses
// notes et ses temps : ../phrase.c.

#include "banc.h"
#include "modele/phrase.h"

#define CASE_X(i) (MARGE + CASE_PAS_X * ((i) % 4) + CASE_L / 2)
#define CASE_Y(i) (CASES_Y + CASE_PAS_Y * ((i) / 4) + CASE_H / 2)

static bool haut_dit(const char *nom, const char *valeur)
{
    return !strcmp(ui_essai_lecture(0), nom) && !strcmp(ui_essai_lecture(1), valeur);
}

static void essai_onglets(void)
{
    banc_titre("play_phrase : les cinq onglets au stylet");
    banc_demarrer();
    VERIFIER(banc_ouvrir("play_phrase"), "la page ne s'ouvre pas");
    VERIFIER(son_valeur(R_PLAY_PHRASE) == PHRASE_CHORDS && haut_dit("PHRASE", "Chords"), "au départ : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(!strcmp(ui_essai_lecture(3), "Dmaj7 C#m7 D#/F# Dmaj7") && !strcmp(ui_essai_lecture(4), "START plays and stops.")
             && !strcmp(ui_essai_lecture(5), "Y: one chord, any time."), "les trois lignes : %s / %s / %s",
             ui_essai_lecture(3), ui_essai_lecture(4), ui_essai_lecture(5));
    static const char *const NOMS[NB_PHRASES] = { "Chord", "Chords", "Arp", "Bass", "Lead" };
    for (int i = NB_PHRASES - 1; i >= 0; i--)
    {
        VERIFIER(banc_toucher(CIBLE_ONGLET, i), "l'onglet %d", i);
        VERIFIER(son_valeur(R_PLAY_PHRASE) == i && haut_dit("PHRASE", NOMS[i]), "onglet %d : %d, « %s »", i,
                 son_valeur(R_PLAY_PHRASE), ui_essai_lecture(1));
    }
    VERIFIER(!strcmp(ui_essai_lecture(3), "F#m, held."), "Chord : %s", ui_essai_lecture(3));

    banc_titre("play_phrase : la croix vers le haut, depuis la première rangée, passe à la phrase suivante");
    for (int i = 1; i <= NB_PHRASES; i++)
    {
        banc_touche(KEY_UP);
        VERIFIER(son_valeur(R_PLAY_PHRASE) == i % NB_PHRASES && page_focus() == 0, "haut %d : phrase %d, case %d", i,
                 son_valeur(R_PLAY_PHRASE), page_focus());
    }
    int phrase = son_valeur(R_PLAY_PHRASE);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 4, "vers le bas : la case %d", page_focus());
    banc_touche(KEY_UP);
    VERIFIER(page_focus() == 0 && son_valeur(R_PLAY_PHRASE) == phrase, "vers le haut depuis la seconde rangée : la case");
}

static void essai_cases(void)
{
    banc_titre("play_phrase : les cases ; en haut, la case qu'on règle, sinon la phrase");
    banc_demarrer();
    banc_ouvrir("play_phrase");
    banc_stylet(CASE_X(0), CASE_Y(0));                       // KEY, à crans : le suivant
    VERIFIER(son_valeur(R_PLAY_KEY) == 7 && page_focus() == 0, "KEY au stylet : %d", son_valeur(R_PLAY_KEY));
    VERIFIER(haut_dit("PHRASE", "Chords") && !strcmp(ui_essai_lecture(3), "D#maj7 Dm7 E/G D#maj7"),
             "en haut, la phrase dans la nouvelle tonalité : %s", ui_essai_lecture(3));
    banc_touche(KEY_A);                                      // A seul : le suivant
    VERIFIER(son_valeur(R_PLAY_KEY) == 8, "KEY à A : %d", son_valeur(R_PLAY_KEY));

    banc_image(0, true, CASE_X(2), CASE_Y(2));               // TEMPO tenu au stylet
    banc_image(0, true, CASE_X(2), CASE_Y(2));
    VERIFIER(haut_dit("TEMPO", "90"), "le stylet sur TEMPO : %s %s", ui_essai_lecture(0), ui_essai_lecture(1));
    banc_image(0, true, CASE_X(2) + 20, CASE_Y(2));
    VERIFIER(son_valeur(R_PLAY_TEMPO) > 90, "glissé à droite : %d", son_valeur(R_PLAY_TEMPO));
    banc_attendre(2);
    VERIFIER(haut_dit("PHRASE", "Chords"), "levé : la phrase (%s)", ui_essai_lecture(0));

    int tempo = son_valeur(R_PLAY_TEMPO);
    banc_tenir(KEY_A, 2);
    VERIFIER(haut_dit("TEMPO", ui_essai_lecture(1)), "A tenu : la case (%s)", ui_essai_lecture(0));
    banc_tenir(KEY_A | KEY_LEFT, 1);
    banc_tenir(KEY_A, 1);
    VERIFIER(son_valeur(R_PLAY_TEMPO) == tempo - 1, "A + gauche : %d", son_valeur(R_PLAY_TEMPO));
    banc_attendre(2);
    VERIFIER(haut_dit("PHRASE", "Chords"), "A lâché : la phrase (%s)", ui_essai_lecture(0));

    // Les autres cases : OCTAVE, VELOCITY, LENGTH, HOLD.
    banc_stylet(CASE_X(1), CASE_Y(1));
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == 4, "OCTAVE : %d", son_valeur(R_PLAY_OCTAVE));
    banc_glisser(CASE_X(3), CASE_Y(3), CASE_X(3) - 30, CASE_Y(3));
    VERIFIER(son_valeur(R_PLAY_VELOCITY) < 100, "VELOCITY : %d", son_valeur(R_PLAY_VELOCITY));
    banc_glisser(CASE_X(4), CASE_Y(4), CASE_X(4) - 40, CASE_Y(4));
    VERIFIER(son_valeur(R_PLAY_LENGTH) < 100, "LENGTH : %d", son_valeur(R_PLAY_LENGTH));
    banc_stylet(CASE_X(5), CASE_Y(5));
    VERIFIER(son_valeur(R_PLAY_HOLD) == 1, "HOLD : %d", son_valeur(R_PLAY_HOLD));
}

static void essai_lecture(void)
{
    banc_titre("play_phrase : START la joue, la tête avance, la planche ; le bouton l'arrête");
    banc_demarrer();
    banc_ouvrir("play_phrase");
    page_focus_poser(2);
    banc_capture("Play-Phrase-arret");
    banc_touche(KEY_START);
    VERIFIER(phrase_joue() && labo_voix() >= 3, "%d voix", labo_voix());
    // Au milieu de la deuxième mesure, comme la planche.
    int images = 0;
    while (phrase_place() < 550 && images++ < 1000)
        banc_attendre(1);
    VERIFIER(phrase_place() >= PHRASE_MESURE && phrase_place() < 2 * PHRASE_MESURE, "la tête : %d", phrase_place());
    banc_capture("Play-Phrase");
    // La tête traverse les quatre mesures et revient : chaque image se compare
    // à un dessin complet (le banc).
    son_regler(R_PLAY_TEMPO, 240);
    int passe = 0, avant = phrase_place();
    for (images = 0; images < 400; images++)
    {
        banc_attendre(1);
        passe += phrase_place() < avant;
        avant = phrase_place();
    }
    VERIFIER(passe >= 1, "la tête n'est pas revenue au début");
    for (int p = 0; p < NB_PHRASES; p++)
    {
        son_regler(R_PLAY_PHRASE, p);
        banc_attendre(20);
    }
    banc_toucher(CIBLE_LECTURE, 0);
    VERIFIER(!phrase_joue(), "arrêtée");
    banc_attendre(3);
}

static void essai(void)
{
    essai_onglets();
    essai_cases();
    essai_lecture();
}
ESSAI_PAGE("play_phrase", essai)
