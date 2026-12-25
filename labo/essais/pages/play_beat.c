// TakoTakt Lab : l'essai de la page play_beat (fiche T13), sur la fausse DS.
//
// Planche : Kit-Beat. Les motifs, les seize pas du coup choisi (au stylet), la
// question avant d'écraser YOURS, 32 et 8 pas, la moitié qui suit la lecture.

#include "banc.h"
#include "modele/motif.h"
#include "../coups_essai.h"

static beat_yours_t *yours(void)
{
    return (beat_yours_t *)type_detail_ecrire()->motif;
}

// YOURS vaut-il « motif », au pas (coup, pas) près, qui a basculé ?
static bool vaut_sauf(int motif, int coup, int pas)
{
    beat_yours_t y;
    memcpy(&y, type_detail()->motif, sizeof(y));
    for (int c = 0; c < BEAT_COUPS; c++)
        for (int p = 0; p < BEAT_PAS_MAX; p++)
        {
            int attendu = beat_force(motif, NULL, c, p);
            if (c == coup && p == pas)
                attendu = attendu == FORCE_RIEN ? FORCE_FORT : FORCE_RIEN;
            if (beat_force(BEAT_YOURS, &y, c, p) != attendu)
                return false;
        }
    return true;
}

static void essai_pas(void)
{
    banc_titre("play_beat : les motifs, le pas d'un motif tout fait passe par YOURS");
    banc_demarrer();
    essai_kit(6);
    VERIFIER(banc_ouvrir("play_beat"), "la page ne s'ouvre pas");
    for (int i = 0; i < NB_BEATS; i++)
        VERIFIER(banc_presente(CIBLE_ONGLET, i), "le motif %d n'a pas d'onglet", i);
    for (int i = 0; i < 16; i++)
        VERIFIER(banc_presente(CIBLE_BOUTON, i), "le pas %d manque", i + 1);
    banc_toucher(CIBLE_ONGLET, BEAT_TEK);
    VERIFIER(son_valeur(R_PLAY_BEAT) == BEAT_TEK && !strcmp(ui_essai_lecture(0), "BEAT") && !strcmp(ui_essai_lecture(1), "Tek"),
             "TEK : %d, %s %s", son_valeur(R_PLAY_BEAT), ui_essai_lecture(0), ui_essai_lecture(1));
    son_regler(R_KIT_HIT, 2);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(5), "belong to hit 3."), "en haut : %s", ui_essai_lecture(5));
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(!feuille_ouverte() && son_valeur(R_PLAY_BEAT) == BEAT_YOURS && vaut_sauf(BEAT_TEK, 2, 0),
             "le pas 1 de TEK : motif %d", son_valeur(R_PLAY_BEAT));
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(!feuille_ouverte() && vaut_sauf(BEAT_TEK, -1, -1), "le pas 1 retouché revient");
    banc_toucher(CIBLE_BOUTON, 5);
    VERIFIER(vaut_sauf(BEAT_TEK, 2, 5), "le pas 6");

    banc_titre("play_beat : YOURS ne s'écrase pas sans le demander");
    beat_yours_t garde;
    memcpy(&garde, yours(), sizeof(garde));
    banc_toucher(CIBLE_ONGLET, BEAT_FOUR);
    banc_toucher(CIBLE_BOUTON, 1);
    VERIFIER(feuille_ouverte() && son_valeur(R_PLAY_BEAT) == BEAT_FOUR && !memcmp(&garde, yours(), sizeof(garde)),
             "sans question");
    banc_touche(KEY_B);
    banc_attendre(2);
    VERIFIER(!feuille_ouverte() && son_valeur(R_PLAY_BEAT) == BEAT_FOUR && !memcmp(&garde, yours(), sizeof(garde)), "KEEP IT");
    banc_toucher(CIBLE_BOUTON, 1);
    banc_attendre(2);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!feuille_ouverte() && son_valeur(R_PLAY_BEAT) == BEAT_YOURS && vaut_sauf(BEAT_FOUR, 2, 1), "REPLACE");
    // YOURS qui n'est que la copie du motif : rien à demander.
    beat_copier(yours(), BEAT_HALF);
    banc_toucher(CIBLE_ONGLET, BEAT_HALF);
    banc_toucher(CIBLE_BOUTON, 3);
    VERIFIER(!feuille_ouverte() && vaut_sauf(BEAT_HALF, 2, 3), "la copie se change sans question");
}

static void essai_longueurs(void)
{
    banc_titre("play_beat : 8 pas, 32 pas, la moitié de la lecture");
    banc_demarrer();
    essai_kit(6);
    banc_ouvrir("play_beat");
    banc_toucher(CIBLE_ONGLET, BEAT_YOURS);
    beat_effacer(yours());
    son_regler(R_PLAY_STEPS, 0);
    banc_attendre(2);
    VERIFIER(banc_presente(CIBLE_BOUTON, 7) && !banc_presente(CIBLE_BOUTON, 8), "à 8 pas");
    son_regler(R_PLAY_STEPS, 2);
    banc_attendre(2);
    VERIFIER(banc_presente(CIBLE_BOUTON, 15) && !strcmp(ui_essai_lecture(3), "Steps 1–16 of"), "à 32 : %s", ui_essai_lecture(3));
    banc_toucher(CIBLE_ONGLET, BEAT_YOURS);
    VERIFIER(!strcmp(ui_essai_lecture(3), "Steps 17–32 of"), "l'onglet retouché : %s", ui_essai_lecture(3));
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(beat_force(BEAT_YOURS, yours(), 0, 16) == FORCE_FORT && beat_force(BEAT_YOURS, yours(), 0, 0) == FORCE_RIEN,
             "le premier bouton est le pas 17");
    banc_toucher(CIBLE_ONGLET, BEAT_YOURS);
    VERIFIER(!strcmp(ui_essai_lecture(3), "Steps 1–16 of"), "et revient : %s", ui_essai_lecture(3));

    // La lecture avance : la page montre sa moitié, et l'onglet ne bascule plus.
    const beat_t b = { .motif = BEAT_FOUR, .pas = 32, .tempo = 240, .velocite = 100, .coups = 6, .note = 36 };
    a_jouer_t notes[A_JOUER_MAX];
    beat_lancer();
    for (int i = 0; i < 4000 && beat_place() < 16; i++)
        beat_bloc(&b, yours(), notes);
    banc_attendre(2);
    VERIFIER(beat_place() >= 16 && !strcmp(ui_essai_lecture(3), "Steps 17–32 of")
             && !strcmp(ui_essai_lecture(5), "Following the beat."), "la lecture au pas %d : %s", beat_place(), ui_essai_lecture(3));
    banc_toucher(CIBLE_ONGLET, BEAT_YOURS);
    VERIFIER(!strcmp(ui_essai_lecture(3), "Steps 17–32 of"), "pendant la lecture : %s", ui_essai_lecture(3));
    beat_arreter(notes);
}

static void essai_planche(void)
{
    banc_titre("play_beat : la planche");
    banc_demarrer();
    essai_kit(6);
    son_regler(R_PLAY_BEAT, BEAT_TEK);
    son_regler(R_PLAY_TEMPO, 150);
    son_regler(R_KIT_HIT, 2);
    banc_ouvrir("play_beat");
    banc_attendre(4);
    banc_capture("Kit-Beat");
}

static void essai(void)
{
    essai_pas();
    essai_longueurs();
    essai_planche();
}
ESSAI_PAGE("play_beat", essai)
