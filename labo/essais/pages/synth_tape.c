// TakoTakt Lab : l'essai de la page synth_tape (fiche T21), sur la fausse DS.
// Planche : Tape-Page.
//
// Le type est livré ; WOW posé à l'arrivée, une fois ; START, END et SPIN tirés
// au stylet par leurs carrés ; ce que dit le haut de SPIN.

#include "banc.h"
#include "modele/type.h"
#include "tape_essai.h"

// Tirer un carré de tant de pixels.
static void tirer(int carre, int dx)
{
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, carre, &x, &y), "le carré %d n'est pas là", carre);
    banc_glisser(x, y, x + dx, y);
}

static void essai(void)
{
    banc_titre("synth_tape : TAPE est livré");
    banc_demarrer();
    VERIFIER(type_livre(TYPE_TAPE), "TAPE n'est pas livré");
    tape_essai_prise();
    VERIFIER(son_valeur(R_TYPE) == TYPE_TAPE && banc_ouvrir("synth_tape"), "la page ne s'ouvre pas (%s)", ui_essai_page());

    banc_titre("synth_tape : WOW posé à l'arrivée, une seule fois");
    banc_attendre(3);
    VERIFIER(son()->patch.p[P_LFO_HAUTEUR] == 0, "sans attendre : la case TYPE ne faisait peut-être que passer");
    banc_attendre(30);
    VERIFIER(son()->patch.p[P_LFO_HAUTEUR] > 0, "WOW 10 %% pas posé");
    son_regler(P_LFO_HAUTEUR, 0);
    banc_attendre(40);
    VERIFIER(son()->patch.p[P_LFO_HAUTEUR] == 0, "le mouvement ôté à la main est revenu");

    banc_titre("synth_tape : ses carrés, au stylet");
    // La prise fait 2,6 s sur 240 px : 24 px valent 0,26 s.
    tirer(0, 24);
    VERIFIER(tape_essai_pres(son_valeur(R_REC_START), 36, 2), "START : %d", son_valeur(R_REC_START));
    VERIFIER(page_focus() == 2, "le stylet n'a pas mis la case START en main : %d", page_focus());
    tirer(1, -24);
    VERIFIER(tape_essai_pres(son_valeur(R_REC_END), 226, 2), "END : %d", son_valeur(R_REC_END));
    tirer(2, 24);
    VERIFIER(tape_essai_pres(son_valeur(R_TAPE_SPIN), 11, 1), "SPIN : %d", son_valeur(R_TAPE_SPIN));
    VERIFIER(page_focus() == 5 && strstr(ui_essai_lecture(0), "SPIN"), "en haut : %s", ui_essai_lecture(0));

    banc_titre("synth_tape : SPEED négative, le carré de SPIN est sur END");
    son_regler(R_TAPE_SPIN, 6);
    son_regler(R_TAPE_SPEED, -100);
    banc_attendre(4);
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, 2, &x, &y) && x > 128, "le carré de SPIN : %d", x);
    tirer(2, -24);
    VERIFIER(tape_essai_pres(son_valeur(R_TAPE_SPIN), 11, 1), "SPIN, vers la gauche : %d", son_valeur(R_TAPE_SPIN));

    banc_titre("synth_tape : une borne d'au-delà de la prise part de son bout");
    son_regler(R_TAPE_SPEED, 100);
    son_regler(R_REC_END, son_max(son(), R_REC_END));
    banc_attendre(4);
    tirer(1, -24);
    VERIFIER(son_valeur(R_REC_END) < 250, "END : %d, la première glisse n'a rien fait", son_valeur(R_REC_END));

    // La capture de la planche : la bande joue, SPIN en main.
    son_regler(R_REC_START, 10);
    son_regler(R_REC_END, 252);
    son_regler(R_TAPE_SPIN, 6);
    son_regler(R_TAPE_WOW, 10);
    labo_note_on(prise_tranche_note(0), 100);
    banc_attendre(68);
    page_focus_poser(5);
    banc_attendre(3);
    VERIFIER(!strcmp(ui_essai_lecture(1), "0.6"), "SPIN en haut : %s", ui_essai_lecture(1));
    banc_capture("Tape-Page");
    labo_note_off(prise_tranche_note(0));
}
ESSAI_PAGE("synth_tape", essai)
