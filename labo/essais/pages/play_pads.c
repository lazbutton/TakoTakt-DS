// TakoTakt Lab : l'essai de la page play_pads (fiche T13), sur la fausse DS.
//
// Planche : Kit-Pads. Les pads au stylet et aux touches, plus forts en haut ;
// RECORD et le motif YOURS ; un pad vide, le micro, et les coups ajoutés au kit.

#include "banc.h"
#include "coeur/synthe.h"
#include "modele/historique.h"
#include "modele/motif.h"
#include "modele/phrase.h"
#include "../coups_essai.h"

#define ENREG 0                                 // le bouton RECORD
#define PAD_X(i) (8 + (i) % 4 * 60 + 29)
#define PAD_HAUT(i) (28 + (i) / 4 * 54 + 1)     // à huit pads
#define PAD_BAS(i) (28 + (i) / 4 * 54 + 48)

static int frappes[128], derniere_vel[128];

static void espion(int quoi, int piste, int note, int velocite)
{
    (void)piste;
    if (quoi == ESPION_ON)
    {
        frappes[note]++;
        derniere_vel[note] = velocite;
    }
}

static void repartir(int coups)
{
    clavier_tout_lacher();
    banc_demarrer();
    essai_kit(coups);
    memset(frappes, 0, sizeof(frappes));
    memset(derniere_vel, 0, sizeof(derniere_vel));
    VERIFIER(banc_ouvrir("play_pads"), "la page ne s'ouvre pas");
}

static beat_yours_t *yours(void)
{
    return (beat_yours_t *)type_detail_ecrire()->motif;
}

static bool joue(int coup)
{
    for (int p = 0; p < BEAT_PAS_MAX; p++)
        if (beat_force(BEAT_YOURS, yours(), coup, p) != FORCE_RIEN)
            return true;
    return false;
}

static void essai_frapper(void)
{
    banc_titre("play_pads : un pad par coup, plus fort en haut");
    repartir(6);
    for (int i = 0; i < 8; i++)
        VERIFIER(banc_presente(CIBLE_TOUCHE, i), "le pad %d manque", i + 1);
    VERIFIER(banc_presente(CIBLE_BOUTON, ENREG), "RECORD manque");
    VERIFIER(!strcmp(ui_essai_lecture(0), "PAD 1") && !strcmp(ui_essai_lecture(1), "C1"), "en haut : %s %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    banc_stylet(PAD_X(2), PAD_HAUT(2));
    const int fort = derniere_vel[38];
    banc_stylet(PAD_X(2), PAD_BAS(2));
    VERIFIER(frappes[38] == 2 && fort >= 120 && derniere_vel[38] <= 40, "le pad 3 : %d coups, %d en haut, %d en bas",
             frappes[38], fort, derniere_vel[38]);
    VERIFIER(!strcmp(ui_essai_lecture(0), "PAD 3") && !strcmp(ui_essai_lecture(1), "D1"), "en haut : %s %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(!joue(2), "sans RECORD, rien ne se garde");
    // Le pad frappé devient HIT, en quittant la page.
    banc_stylet(PAD_X(3), PAD_HAUT(3));
    banc_ouvrir("play_beat");
    VERIFIER(son_valeur(R_KIT_HIT) == 3, "HIT : %d", son_valeur(R_KIT_HIT));
}

static void essai_enregistrer(void)
{
    banc_titre("play_pads : RECORD, quatre coups tapés se retrouvent dans YOURS");
    repartir(6);
    son_regler(R_PLAY_BEAT, BEAT_TEK);
    beat_poser(yours(), 2, 5, FORCE_FORT);
    // RECORD puis STOP sans rien taper : YOURS reste.
    banc_toucher(CIBLE_BOUTON, ENREG);
    banc_toucher(CIBLE_BOUTON, ENREG);
    VERIFIER(joue(2) && son_valeur(R_PLAY_BEAT) == BEAT_TEK && !phrase_joue(), "RECORD seul efface ou lance");
    banc_toucher(CIBLE_BOUTON, ENREG);
    static const int TAPES[4] = { 0, 1, 3, 5 };
    for (int k = 0; k < 4; k++)
    {
        banc_stylet(PAD_X(TAPES[k]), PAD_HAUT(TAPES[k]));
        banc_attendre(12);
    }
    VERIFIER(phrase_joue() && son_valeur(R_PLAY_BEAT) == BEAT_YOURS && son_modifie(), "la lecture, et BEAT à YOURS : %d",
             son_valeur(R_PLAY_BEAT));
    for (int c = 0; c < 6; c++)
    {
        const bool tape = c == 0 || c == 1 || c == 3 || c == 5;
        VERIFIER(joue(c) == tape, "le coup %d %s", c + 1, tape ? "manque dans YOURS" : "y est sans avoir été tapé");
    }
    banc_toucher(CIBLE_BOUTON, ENREG);
    banc_stylet(PAD_X(4), PAD_HAUT(4));
    VERIFIER(!joue(4), "après STOP, rien ne se garde");

    banc_titre("play_pads : à 240, le coup qui lance le motif est au premier pas");
    phrase_arreter();
    son_regler(R_PLAY_TEMPO, 240);
    banc_toucher(CIBLE_BOUTON, ENREG);
    banc_stylet(PAD_X(1), PAD_HAUT(1));
    int pas = 0;
    for (int p = 1; p < BEAT_PAS_MAX; p++)
        pas += beat_force(BEAT_YOURS, yours(), 1, p) != FORCE_RIEN;
    VERIFIER(phrase_joue() && beat_force(BEAT_YOURS, yours(), 1, 0) == FORCE_FORT && pas == 0, "au premier pas : %d, ailleurs : %d",
             beat_force(BEAT_YOURS, yours(), 1, 0), pas);
    banc_toucher(CIBLE_BOUTON, ENREG);
    son_regler(R_PLAY_TEMPO, 120);

    banc_titre("play_pads : la lecture arrêtée finit l'enregistrement");
    banc_toucher(CIBLE_BOUTON, ENREG);
    banc_stylet(PAD_X(4), PAD_HAUT(4));
    VERIFIER(joue(4) && !joue(0), "le premier coup d'un nouvel enregistrement vide YOURS");
    phrase_arreter();
    banc_attendre(2);
    banc_stylet(PAD_X(0), PAD_HAUT(0));
    VERIFIER(!joue(0) && !phrase_joue(), "le coup se garde encore");
}

static void essai_touches(void)
{
    banc_titre("play_pads : aux touches");
    repartir(6);
    banc_touche(KEY_RIGHT);
    VERIFIER(!strcmp(ui_essai_lecture(0), "PAD 2"), "à droite : %s", ui_essai_lecture(0));
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(0), "PAD 6"), "en bas : %s", ui_essai_lecture(0));
    banc_touche(KEY_A);
    VERIFIER(frappes[41] == 1 && derniere_vel[41] == son_valeur(R_PLAY_VELOCITY), "A frappe le pad 6 : %d, %d", frappes[41],
             derniere_vel[41]);
    banc_touche(KEY_DOWN);                  // sur RECORD
    banc_touche(KEY_A);
    banc_touche(KEY_UP);
    banc_touche(KEY_A);
    VERIFIER(phrase_joue() && joue(5) && son_valeur(R_PLAY_BEAT) == BEAT_YOURS, "A sur RECORD puis sur le pad");
    banc_touche(KEY_DOWN);
    banc_touche(KEY_A);                     // STOP
    banc_touche(KEY_UP);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(!joue(4), "après STOP aux touches, rien ne se garde");
    banc_touche(KEY_UP);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_LEFT);
    VERIFIER(!strcmp(ui_essai_lecture(0), "PAD 7") || !strcmp(ui_essai_lecture(0), "PAD 8"), "tour complet : %s",
             ui_essai_lecture(0));
}

// Le micro posé, le coup entendu : la page est prête à l'arrêter.
static void prendre(void)
{
    banc_attendre(60);
    banc_attendre(70);
}

static void essai_micro(void)
{
    banc_titre("play_pads : un pad vide ouvre le micro ; B abandonne ; le silence n'ajoute rien");
    repartir(6);
    uint32_t avant[TRANCHES_MAX + 1], nb_avant = 0, nb = 0;
    prise_tranches(avant);
    prise_gardee(&nb_avant);
    faux_micro_son(FAUX_FRAPPE);
    banc_stylet(PAD_X(6), PAD_HAUT(6));
    VERIFIER(micro_ouvert() && labo_est_muet(), "le micro ne s'ouvre pas");
    prendre();
    banc_touche(KEY_B);
    banc_attendre(3);
    prise_gardee(&nb);
    VERIFIER(!micro_ouvert() && !labo_est_muet() && nb == nb_avant && !strcmp(ui_essai_page(), "play_pads"), "B n'abandonne pas");
    faux_micro_son(FAUX_SILENCE);
    banc_stylet(PAD_X(6), PAD_HAUT(6));
    prendre();
    banc_toucher(CIBLE_BOUTON, ENREG);
    banc_attendre(10);
    prise_gardee(&nb);
    VERIFIER(!micro_ouvert() && !labo_est_muet() && nb == nb_avant && prise_cuite()->nb_zones == 6, "du silence ajoute un coup");

    banc_titre("play_pads : la prise ajoute son coup, les autres gardent leurs bords");
    faux_micro_son(FAUX_FRAPPE);
    banc_stylet(PAD_X(6), PAD_HAUT(6));
    prendre();
    banc_toucher(CIBLE_BOUTON, ENREG);
    banc_attendre(60);
    uint32_t apres[TRANCHES_MAX + 1];
    const int n = prise_tranches(apres);
    prise_gardee(&nb);
    VERIFIER(!micro_ouvert() && !labo_est_muet() && n == 7 && prise_cuite()->nb_zones == 7 && nb > nb_avant,
             "%d coups, %u trames contre %u", n, (unsigned)nb, (unsigned)nb_avant);
    bool memes = n == 7;
    for (int k = 0; memes && k < 6; k++)
        memes = apres[k] == avant[k];
    VERIFIER(memes && apres[6] == nb_avant, "les bords : %u %u %u… et %u pour %u", (unsigned)apres[1], (unsigned)apres[2],
             (unsigned)apres[3], (unsigned)apres[6], (unsigned)nb_avant);
    VERIFIER(son_valeur(R_KIT_CUTS) == 2 && son_valeur(R_REC_ROOT) == 36 && !strcmp(ui_essai_lecture(0), "PAD 7"),
             "CUTS %d, ROOT %d, %s", son_valeur(R_KIT_CUTS), son_valeur(R_REC_ROOT), ui_essai_lecture(0));
    memset(frappes, 0, sizeof(frappes));
    banc_touche(KEY_A);
    VERIFIER(frappes[42] == 1, "le septième pad joue F#1 : %d", frappes[42]);
    VERIFIER(historique_revenir(1), "l'historique ne revient pas");
    banc_attendre(3);
    prise_gardee(&nb);
    VERIFIER(prise_cuite()->nb_zones == 6 && nb == nb_avant, "défait : %d coups", prise_cuite()->nb_zones);

    banc_titre("play_pads : quitter la page pendant la prise ferme le micro");
    banc_stylet(PAD_X(6), PAD_HAUT(6));
    banc_attendre(20);
    banc_ouvrir("play_beat");
    VERIFIER(!micro_ouvert() && !labo_est_muet(), "le micro reste ouvert");
}

static void essai_seize(void)
{
    banc_titre("play_pads : plus de huit coups, seize pads");
    repartir(10);
    for (int i = 0; i < 16; i++)
        VERIFIER(banc_presente(CIBLE_TOUCHE, i), "le pad %d manque", i + 1);
    banc_toucher(CIBLE_TOUCHE, 9);
    VERIFIER(frappes[45] == 1 && !strcmp(ui_essai_lecture(0), "PAD 10"), "le pad 10 : %d, %s", frappes[45], ui_essai_lecture(0));
    banc_capture("Kit-Pads-seize");
}

static void essai_planche(void)
{
    banc_titre("play_pads : la planche");
    repartir(6);
    banc_stylet(PAD_X(2), PAD_HAUT(2));
    banc_attendre(12);
    banc_capture("Kit-Pads");
}

static void essai(void)
{
    banc_titre("play_pads");
    synthe_espion = espion;
    essai_frapper();
    essai_enregistrer();
    essai_touches();
    essai_micro();
    essai_seize();
    essai_planche();
    synthe_espion = NULL;
    clavier_tout_lacher();
}
ESSAI_PAGE("play_pads", essai)
