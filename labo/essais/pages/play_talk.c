// TakoTakt Lab : l'essai de la page play_talk (fiche T18), sur la fausse DS. Planche :
// Talk-Keys.
//
// Trois touches disent les trois premières syllabes ; un bouton en choisit une ; HOLD, la
// croix ; plus de syllabes qu'il ne tient de boutons ; RECORD de YOURS ; la DS.

#include "../talk_essai.h"
#include "modele/phrase.h"
#include "modele/phrase_plus.h"
#include "moteur/jeu.h"

static const talk_voix_t VOIX = { .note = 52, .ton = 3, .consonne = 1, .souffle = 12 };
enum { B_HOLD, B_RECORD };

static void ouvrir(bool forte)
{
    banc_demarrer();
    labo_puissance(forte);
    talk_essai_prise(&VOIX);
    jeu_talk_quitter();
    VERIFIER(banc_ouvrir("play_talk"), "la page ne s'ouvre pas (%s)", ui_essai_page());
    banc_attendre(6);
}

// Le milieu de la k-ième touche blanche, en bas : doucement.
static int blanche(int k) { return 9 + 17 * k + 8; }

static void essai(void)
{
    banc_titre("play_talk : chaque touche dit la syllabe suivante");
    ouvrir(true);
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == 3 && banc_presente(CIBLE_TOUCHE, 4) && !banc_presente(CIBLE_TOUCHE, 5), "cinq syllabes");
    VERIFIER(!strcmp(ui_essai_lecture(0), "KEYS") && !strcmp(ui_essai_lecture(3), "Each key sings the next"), "au repos : « %s »", ui_essai_lecture(3));
    banc_capture("Talk-Keys-repos");
    static const int TOUCHES[3] = { 1, 2, 7 };
    for (int i = 0; i < 3; i++)
    {
        talk_tenir(blanche(TOUCHES[i]), 140, 10);
        VERIFIER(jeu_talk_dite() == i && jeu_talk_sonne() && labo_voix() >= 1, "la touche %d dit la %d", i + 1, jeu_talk_dite() + 1);
        if (i < 2)
            banc_lever();
    }
    // Do 4 (MIDI 72), une octave au-dessus de la base.
    VERIFIER(clavier_tenue(72) && jeu_talk_note_de(2) == 72 && !strcmp(ui_essai_lecture(1), "C4")
             && !strcmp(ui_essai_lecture(3), "This key sings syllable") && !strcmp(ui_essai_lecture(4), "3. The next key sings"),
             "en haut : %s, « %s », « %s »", ui_essai_lecture(1), ui_essai_lecture(3), ui_essai_lecture(4));
    banc_capture("Talk-Keys");
    banc_lever();
    banc_attendre(20);
    VERIFIER(!labo_voix() && jeu_talk_suivante() == 3, "levé : %d voix", labo_voix());

    banc_titre("play_talk : un bouton choisit sa syllabe et la fait entendre");
    banc_toucher(CIBLE_TOUCHE, 1);
    VERIFIER(jeu_talk_dite() == 1 && jeu_talk_note_de(1) == 72 && jeu_talk_suivante() == 2, "la %d, à %d", jeu_talk_dite() + 1, jeu_talk_note_de(1));
    banc_attendre(30);
    VERIFIER(!labo_voix(), "le bouton levé, elle sonne encore");
    banc_touche(KEY_DOWN);
    VERIFIER(jeu_talk_suivante() == 3, "↓ : la %d", jeu_talk_suivante() + 1);
    banc_touche(KEY_UP);
    banc_touche(KEY_UP);
    VERIFIER(jeu_talk_suivante() == 1, "↑ deux fois : la %d", jeu_talk_suivante() + 1);
    banc_touche(KEY_RIGHT);
    VERIFIER(son_valeur(R_PLAY_OCTAVE) == 4, "→ : l'octave %d", son_valeur(R_PLAY_OCTAVE));
    banc_touche(KEY_LEFT);

    banc_titre("play_talk : HOLD au stylet et par A ; la voyelle tient");
    son_regler(R_TALK_ADVANCE, PAROLE_HOLD);
    banc_toucher(CIBLE_BOUTON, B_HOLD);
    VERIFIER(son_valeur(R_PLAY_HOLD), "HOLD au stylet");
    banc_stylet(blanche(0), 140);
    banc_attendre(60);
    VERIFIER(clavier_tenue(60) && jeu_talk_sonne() && labo_voix() == 1 && !strcmp(ui_essai_lecture(3), "This key holds syllable"), "tenue : « %s »",
             ui_essai_lecture(3));
    banc_stylet(blanche(4), 140);
    banc_attendre(30);
    VERIFIER(clavier_tenue(60) && clavier_tenue(67) && labo_voix() == 2, "deux touches gardées : %d voix", labo_voix());
    banc_capture("Talk-Keys-hold");
    banc_touche(KEY_A);
    banc_attendre(40);
    VERIFIER(!son_valeur(R_PLAY_HOLD) && !labo_voix(), "A éteint HOLD et lâche tout : %d voix", labo_voix());

    banc_titre("play_talk : seize syllabes, les boutons tournent par pages");
    uint8_t v[PAROLE_MAX];
    for (int k = 0; k < PAROLE_MAX; k++)
        v[k] = (uint8_t)(10 + 7 * k);
    parole_poser(v, PAROLE_MAX);
    jeu_talk_choisir(0);
    banc_attendre(4);
    VERIFIER(parole_lire()->nb == 16 && banc_presente(CIBLE_TOUCHE, 6) && !banc_presente(CIBLE_TOUCHE, 7), "sept boutons");
    banc_capture("Talk-Keys-seize");
    for (int k = 0; k < 8; k++)
        banc_touche(KEY_DOWN);
    banc_attendre(2);
    VERIFIER(banc_presente(CIBLE_TOUCHE, 8) && !banc_presente(CIBLE_TOUCHE, 6), "la page de la neuvième");
    banc_touche(KEY_UP);
    for (int k = 0; k < 8; k++)
        banc_touche(KEY_UP);
    VERIFIER(jeu_talk_suivante() == 15 && banc_presente(CIBLE_TOUCHE, 15), "la dernière : %d", jeu_talk_suivante() + 1);

    banc_titre("play_talk : Run ; RECORD de YOURS");
    ouvrir(true);
    son_regler(R_TALK_ADVANCE, PAROLE_RUN);
    talk_tenir(blanche(3), 140, 41);
    VERIFIER(jeu_talk_dite() >= 1 && !strcmp(ui_essai_lecture(3), "The phrase keeps going"), "Run : la %d, « %s »", jeu_talk_dite() + 1, ui_essai_lecture(3));
    banc_lever();
    son_regler(R_TALK_ADVANCE, PAROLE_STEP);
    son_regler(R_PLAY_PHRASE, PHRASE_YOURS);
    banc_attendre(4);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_RECORD) && banc_presente(CIBLE_TOUCHE, 4), "RECORD, à côté des cinq");
    banc_toucher(CIBLE_BOUTON, B_RECORD);
    VERIFIER(yours_etat() == YOURS_ARMEE, "RECORD n'arme pas la phrase");
    banc_attendre(2);
    banc_capture("Talk-Keys-record");
    banc_stylet(blanche(0), 140);
    VERIFIER(yours_etat() == YOURS_PRISE, "la première touche ne la commence pas");
    banc_toucher(CIBLE_BOUTON, B_RECORD);
    VERIFIER(yours_etat() != YOURS_PRISE && yours_etat() != YOURS_ARMEE, "STOP");
    phrase_arreter();

    banc_titre("play_talk : partie le stylet posé, aucune note ne reste");
    talk_tenir(blanche(5), 140, 4);
    banc_ouvrir("play_phrase");
    banc_attendre(40);
    VERIFIER(!labo_voix(), "%d voix", labo_voix());
    banc_lever();

    banc_titre("play_talk : sur la DS");
    ouvrir(false);
    VERIFIER(!banc_presente(CIBLE_TOUCHE, 0) && !strcmp(ui_essai_lecture(3), "On the DS a key plays"), "« %s »", ui_essai_lecture(3));
    talk_tenir(blanche(0), 140, 7);
    VERIFIER(labo_voix() == 1, "une touche joue la prise");
    banc_capture("Talk-Keys-DS");
    banc_lever();
    banc_attendre(40);
}
ESSAI_PAGE("play_talk", essai)
