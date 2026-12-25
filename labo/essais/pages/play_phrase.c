// TakoTakt Lab : l'essai de la page play_phrase (fiches L16 et T22), sur la fausse DS.
//
// D'une prise : Note-Phrase-Yours, Note-Phrase-Track, Cloud-Phrase (YOURS prise au
// clavier de KEYS, les projets de la carte, DRONE). Ce que START joue : ../phrase_types.c.
//
// Planche : Play-Phrase. Les onglets au stylet et à la croix, les cases, ce que
// dit l'écran du haut, START, la tête de lecture. La phrase elle-même, ses
// notes et ses temps : ../phrase.c.

#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/phrase_plus.h"
#include "modele/type.h"
#include "cloud_essai.h"
#include "prise_essai.h"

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

// ---------------------------------------------------------------------------
// D'une prise

enum { B_CLEAR, B_RECORD };

static void demarrer_prise(void)
{
    banc_demarrer();
    faux_carte_vider();
    carte_init();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_SON)), "pas de prise");
    type_detail_poser(NULL);
    banc_attendre(2);
}

static bool sont_la(const int *phrases, int n)
{
    int la = 0;
    for (int i = 0; i < NB_PHRASES_TYPES; i++)
        la += banc_presente(CIBLE_ONGLET, i);
    for (int i = 0; i < n; i++)
        if (!banc_presente(CIBLE_ONGLET, phrases[i]))
            return false;
    return la == n;
}

static void essai_onglets_prise(void)
{
    banc_titre("play_phrase : les onglets d'une prise, d'un nuage ; une phrase sans onglet se nomme et joue");
    demarrer_prise();
    banc_ouvrir("play_phrase");
    static const int NOTE[] = { PHRASE_CHORDS, PHRASE_ARP, PHRASE_BASS, PHRASE_LEAD, PHRASE_YOURS, PHRASE_TRACK };
    static const int NUAGE[] = { PHRASE_DRONE, PHRASE_CHORDS, PHRASE_ARP, PHRASE_YOURS, PHRASE_TRACK };
    VERIFIER(sont_la(NOTE, 6), "ceux de NOTE");
    for (int i = 1; i <= 6; i++)
    {
        page_focus_poser(0);
        banc_touche(KEY_UP);
        banc_attendre(2);
        VERIFIER(son_valeur(R_PLAY_PHRASE) == NOTE[i % 6] && page_focus() == 0, "haut %d : la phrase %d, la case %d", i,
                 son_valeur(R_PLAY_PHRASE), page_focus());
    }
    // Des cases de six à quatre : la croix se repose sur la première.
    page_focus_poser(5);
    banc_toucher(CIBLE_ONGLET, PHRASE_YOURS);
    VERIFIER(page_focus() == 0 && page()->nb_cases == 4, "la case %d sur %d", page_focus(), page()->nb_cases);
    type_changer(TYPE_CLOUD);
    banc_attendre(2);
    VERIFIER(sont_la(NUAGE, 5), "ceux de CLOUD");
    banc_toucher(CIBLE_ONGLET, PHRASE_DRONE);
    VERIFIER(haut_dit("PHRASE", "Drone") && page()->nb_cases == 6, "DRONE : %s", ui_essai_lecture(1));
    type_changer(TYPE_PAD);
    banc_attendre(2);
    VERIFIER(sont_la(NUAGE, 5) && !strcmp(ui_essai_lecture(4), "It comes in slowly:"), "ceux de PAD : %s", ui_essai_lecture(4));
    type_changer(TYPE_NOTE);
    banc_attendre(2);
    VERIFIER(sont_la(NOTE, 6) && haut_dit("PHRASE", "Drone"), "DRONE d'un nuage devenu NOTE : %s", ui_essai_lecture(1));
    banc_touche(KEY_START);
    VERIFIER(phrase_joue() && drone_joue(), "elle joue");
    banc_touche(KEY_UP);
    VERIFIER(son_valeur(R_PLAY_PHRASE) == PHRASE_CHORDS && phrase_joue() && !drone_joue(), "la croix mène au premier onglet");
    banc_touche(KEY_START);
}

// La phrase de la planche, en doubles croches : le début, la durée, la note.
static void poser_yours(void)
{
    static const uint8_t N[][3] =
    {
        { 0, 3, 54 }, { 3, 1, 57 }, { 4, 2, 61 }, { 6, 2, 59 }, { 8, 4, 57 }, { 12, 2, 54 }, { 14, 2, 52 }, { 16, 3, 54 },
        { 19, 1, 57 }, { 20, 2, 61 }, { 22, 2, 64 }, { 24, 6, 61 }, { 30, 2, 59 },
    };
    phrase_yours_t *y = (phrase_yours_t *)(void *)type_detail_ecrire()->phrase;
    y->nb = sizeof(N) / sizeof(N[0]);
    y->mesures = 2;
    for (int i = 0; i < y->nb; i++)
        y->notes[i] = (yours_note_t){ (uint16_t)(24 * N[i][0]), (uint16_t)(24 * N[i][1]), N[i][2], 100 };
}

// La touche blanche w du clavier de KEYS.
#define BLANCHE_X(w) (9 + (w) * 17 + 8)

static void essai_yours(void)
{
    banc_titre("play_phrase : RECORD, puis KEYS : la prise tourne ; CLEAR ; RECORD et STOP sur KEYS");
    demarrer_prise();
    son_regler(R_PLAY_TEMPO, 240);
    son_regler(R_PLAY_BARS, 0);
    son_regler(R_PLAY_CLICK, 0);            // la phrase part de la première note (au clic : ../phrase_types.c)
    banc_ouvrir("play_phrase");
    banc_toucher(CIBLE_ONGLET, PHRASE_YOURS);
    VERIFIER(haut_dit("PHRASE", "Yours") && !strcmp(ui_essai_lecture(4), "for one bar. It loops,") && !banc_presente(CIBLE_BOUTON, B_CLEAR),
             "vide : %s", ui_essai_lecture(4));
    banc_ouvrir("play_keys");
    VERIFIER(banc_presente(CIBLE_BOUTON, 3), "RECORD sur KEYS");
    banc_ouvrir("play_phrase");
    page_focus_poser(2);                    // TEMPO : A seul va au bouton plein
    banc_touche(KEY_A);
    VERIFIER(yours_etat() == YOURS_ARMEE && !strcmp(ui_essai_lecture(3), "Now play on KEYS: the"), "armée : %s", ui_essai_lecture(3));
    banc_capture("Note-Phrase-Yours-armee");
    banc_touche(KEY_R);
    VERIFIER(!strcmp(ui_essai_page(), "play_keys") && !strcmp(ui_essai_lecture(3), "Play: the first note"), "KEYS : %s", ui_essai_lecture(3));
    banc_attendre(20);
    for (int i = 0; i < 3; i++)
    {
        banc_poser(BLANCHE_X(i * 2), 140);
        banc_attendre(4);
        banc_lever();
        VERIFIER(yours_etat() == YOURS_PRISE, "note %d : l'état %d", i, yours_etat());
        banc_attendre(4);
    }
    VERIFIER(!strncmp(ui_essai_lecture(3), "Recording.", 10), "KEYS : %s", ui_essai_lecture(3));
    banc_capture("Note-Phrase-Yours-keys");
    banc_attendre(80);                      // une mesure à 240 : une seconde
    VERIFIER(yours_etat() == YOURS_JOUE && phrase_joue() && son_modifie(), "elle tourne");
    banc_ouvrir("play_phrase");
    phrase_note_t n[PHRASE_NOTES_MAX];
    VERIFIER(phrase_notes(n, PHRASE_NOTES_MAX) == 3 && n[0].debut == 0 && n[0].note == 60 && n[1].note == 64 && n[2].note == 67,
             "la phrase : %d notes, la première %d à %d", phrase_notes(n, PHRASE_NOTES_MAX), n[0].note, n[0].debut);
    banc_attendre(70);
    banc_toucher(CIBLE_BOUTON, B_CLEAR);
    VERIFIER(phrase_yours_vide() && !banc_presente(CIBLE_BOUTON, B_CLEAR), "CLEAR");
    banc_touche(KEY_START);
    banc_ouvrir("play_keys");
    banc_toucher(CIBLE_BOUTON, 3);
    VERIFIER(yours_etat() == YOURS_ARMEE, "RECORD de KEYS");
    banc_toucher(CIBLE_BOUTON, 3);
    VERIFIER(yours_etat() == YOURS_ARRET && !phrase_joue(), "STOP de KEYS");
    son_regler(R_PLAY_PHRASE, PHRASE_ARP);
    banc_attendre(2);
    VERIFIER(!banc_presente(CIBLE_BOUTON, 3), "sans YOURS, pas de RECORD");

    banc_titre("play_phrase : la planche Note-Phrase-Yours ; une, deux et quatre mesures");
    son_regler(R_PLAY_TEMPO, 124);
    son_regler(R_PLAY_CLICK, 1);
    son_regler(R_PLAY_PHRASE, PHRASE_YOURS);
    poser_yours();
    banc_ouvrir("play_phrase");
    for (int b = 0; b < 3; b++)
    {
        son_regler(R_PLAY_BARS, b);
        banc_attendre(2);
        VERIFIER(phrase_longueur() == (b ? 2 : 1) * PHRASE_MESURE, "BARS %d : %d", b, phrase_longueur());
    }
    son_regler(R_PLAY_BARS, 1);
    page_focus_poser(1);
    banc_touche(KEY_START);
    int images = 0;
    while (phrase_place() < 275 && images++ < 1000)
        banc_attendre(1);
    banc_capture("Note-Phrase-Yours");
    banc_attendre(260);                     // plus d'un tour
    banc_touche(KEY_START);
}

static void ecrire_projet(const char *fichier, const projet_t *p)
{
    char chemin[128];
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    mkdir(FAUX_CARTE_RACINE "/takotakt/projets", 0777);
    snprintf(chemin, sizeof(chemin), FAUX_CARTE_RACINE "/takotakt/projets/%s.sds", fichier);
    FILE *f = fopen(chemin, "wb");
    VERIFIER(f && fwrite(p, sizeof(*p), 1, f) == 1, "le projet « %s »", fichier);
    if (f)
        fclose(f);
}

static void essai_track(void)
{
    banc_titre("play_phrase : TRACK sans projet, puis trois projets ; le choix, le tempo, la planche");
    demarrer_prise();
    banc_ouvrir("play_phrase");
    banc_toucher(CIBLE_ONGLET, PHRASE_TRACK);
    VERIFIER(haut_dit("PHRASE", "Track 2") && !strcmp(ui_essai_lecture(3), "No project on the card."), "vide : %s", ui_essai_lecture(3));
    banc_attendre(3);
    banc_ouvrir("play_keys");
    // « Final », au milieu de la liste : la basse de la planche.
    static projet_t p;
    projet_defaut(&p);
    snprintf(p.nom, sizeof(p.nom), "Acide");
    p.tempo = 132;
    ecrire_projet("acide", &p);
    snprintf(p.nom, sizeof(p.nom), "Un très très long mot");
    p.tempo = 90;
    ecrire_projet("long", &p);
    snprintf(p.nom, sizeof(p.nom), "Final");
    p.tempo = 150;
    ecrire_projet("final", &p);
    banc_ouvrir("play_phrase");
    VERIFIER(!strcmp(type_detail()->projet, "acide") && son_valeur(R_PLAY_TEMPO) == 132 && !strcmp(ui_essai_lecture(3), "From Acide, on the card:"),
             "le premier de la liste : « %s », %d, %s", type_detail()->projet, son_valeur(R_PLAY_TEMPO), ui_essai_lecture(3));
    // A tenu et la croix : la carte se lit au lâcher.
    page_focus_poser(0);
    banc_tenir(KEY_A, 2);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_tenir(KEY_A, 1);
    VERIFIER(!strcmp(type_detail()->projet, "final") && son_valeur(R_PLAY_TEMPO) == 132 && !strcmp(phrase_piste_projet(), "Acide"),
             "A tenu : « %s », « %s » encore lu", type_detail()->projet, phrase_piste_projet());
    banc_attendre(3);
    char val[TEXTE_VALEUR], unite[TEXTE_UNITE];
    reglage_texte(R_PLAY_PROJECT, son_valeur(R_PLAY_PROJECT), val, unite);
    VERIFIER(son_valeur(R_PLAY_TEMPO) == 150 && !strcmp(phrase_piste_projet(), "Final") && !strcmp(val, "Final"), "lâché : « %s », %d, la case « %s »",
             phrase_piste_projet(), son_valeur(R_PLAY_TEMPO), val);
    reglage_texte(R_PLAY_OCTAVE, 3, val, unite);
    VERIFIER(!strcmp(val, "0"), "OCTAVE : %s", val);
    VERIFIER(!son_modifie(), "PLAY ne marque pas le son");
    page_focus_poser(1);
    banc_touche(KEY_START);
    VERIFIER(track_joue(), "elle joue");
    int images = 0;
    while (phrase_place() < 137 && images++ < 1000)
        banc_attendre(1);
    banc_capture("Note-Phrase-Track");
    // Chaque piste, en jouant ; un long nom.
    for (int i = 0; i < NB_PISTES; i++)
    {
        page_focus_poser(1);
        banc_touche(KEY_A);
        banc_attendre(40);
        VERIFIER(phrase_joue() && type_detail()->piste == son_valeur(R_PLAY_TRACK), "la piste %d", type_detail()->piste);
    }
    son_regler(R_PLAY_PROJECT, 2);
    banc_attendre(3);
    VERIFIER(!strcmp(type_detail()->projet, "long") && k_largeur(F_PETITE, ui_essai_lecture(3)) < 150 && !strncmp(ui_essai_lecture(3), "From Un", 7),
             "un long nom : « %s »", ui_essai_lecture(3));
    banc_capture("Note-Phrase-Track-long");
    banc_touche(KEY_START);

    banc_titre("play_phrase : TRACK d'un son rouvert ; son projet déplacé dans la liste, puis plus là");
    char fichier[FICHIER_MAX];
    son_regler(R_PLAY_PROJECT, 1);
    banc_attendre(3);
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    banc_ouvrir("sound_library");
    snprintf(p.nom, sizeof(p.nom), "Bruit");
    ecrire_projet("bruit", &p);
    son_t s;
    VERIFIER(carte_charger(fichier, &s), "pas rouvert");
    son_charger(&s, "Take 1 loaded");
    son_regler(R_PLAY_TEMPO, 97);
    banc_ouvrir("play_phrase");
    VERIFIER(son_valeur(R_PLAY_PROJECT) == 2 && !strcmp(phrase_piste_projet(), "Final") && son_valeur(R_PLAY_TEMPO) == 97,
             "au rang %d, « %s », le tempo %d gardé", son_valeur(R_PLAY_PROJECT), phrase_piste_projet(), son_valeur(R_PLAY_TEMPO));
    remove(FAUX_CARTE_RACINE "/takotakt/projets/final.sds");
    banc_ouvrir("play_keys");
    banc_ouvrir("play_phrase");
    VERIFIER(!strcmp(ui_essai_lecture(3), "The project of this") && !strcmp(type_detail()->projet, "final") && !phrase_piste_projet()[0], "plus là : %s", ui_essai_lecture(3));

    banc_titre("play_phrase : beaucoup de projets, le mot d'abord ; la page quittée, PROJECT redevient un numéro");
    for (int i = 0; i < 12; i++)
    {
        char nom[16];
        snprintf(nom, sizeof(nom), "p%d", i);
        ecrire_projet(nom, &p);
    }
    banc_ouvrir("play_keys");
    page_ouvrir("play_phrase");
    banc_image(0, false, 0, 0);
    banc_capture("Note-Phrase-Track-attente");
    VERIFIER(page()->nb_cases == 0, "les cases pendant la lecture");
    banc_attendre(6);
    VERIFIER(page()->nb_cases == 4 && reglage_max(R_PLAY_PROJECT) == 14, "%d projets", reglage_max(R_PLAY_PROJECT) + 1);
    banc_toucher(CIBLE_ONGLET, PHRASE_LEAD);
    VERIFIER(reglage_max(R_PLAY_PROJECT) == REGLAGES[R_PLAY_PROJECT].max, "PROJECT : %d", reglage_max(R_PLAY_PROJECT));
    faux_carte_vider();
}

static void essai_drone(void)
{
    banc_titre("play_phrase : DRONE, la planche Cloud-Phrase ; HOLD éteint, trois mesures");
    banc_demarrer();
    labo_puissance(true);
    cloud_essai_prise();
    son_regler(R_CLOUD_POSITION, 64);
    son_regler(R_CLOUD_SPRAY_POS, 32);
    son_regler(R_PLAY_PHRASE, PHRASE_DRONE);
    son_regler(R_PLAY_OCTAVE, 2);
    son_regler(R_PLAY_VELOCITY, 80);
    son_regler(R_PLAY_HOLD, 1);
    banc_ouvrir("play_phrase");
    VERIFIER(!strcmp(haut_vue_nom(), "cloud") && !strcmp(ui_essai_lecture(4), "cloud moves inside it:"), "la vue %s, %s", haut_vue_nom(),
             ui_essai_lecture(4));
    page_focus_poser(2);
    banc_touche(KEY_START);
    int images = 0;
    while (phrase_place() < 550 && images++ < 1000)
        banc_attendre(1);
    banc_capture("Cloud-Phrase");
    son_regler(R_PLAY_HOLD, 0);
    banc_attendre(3);
    banc_capture("Cloud-Phrase-sans-hold");
    banc_touche(KEY_START);
}

static void essai(void)
{
    essai_onglets();
    essai_cases();
    essai_lecture();
    essai_onglets_prise();
    essai_yours();
    essai_track();
    essai_drone();
}
ESSAI_PAGE("play_phrase", essai)
