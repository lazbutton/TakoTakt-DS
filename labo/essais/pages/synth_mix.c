// TakoTakt Lab : l'essai de la page synth_mix (fiche L10), sur la fausse DS.
//
// Planches : Synth-Mix, Synth-Mix-Take. Chaque geste : la poignée du dosage, les
// deux tirettes, le champ d'UNISON, au stylet ; les cases, aux touches.

#include "banc.h"
#include "faux_ds.h"
#include "prise_essai.h"

static int pixel(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] & 0x7FFF;
}

static void essai(void)
{
    banc_titre("synth_mix");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_mix"), "la page ne s'ouvre pas");
    page_focus_poser(3);
    son_regler(P_UNISSON, 1);               // deux voix, comme sur la planche (« EDITED »)
    banc_attendre(8);
    banc_capture("Synth-Mix");

    // Le dosage : la poignée suit le stylet, de la 1 à la 2, et la croix passe à MIX.
    VERIFIER(banc_presente(CIBLE_POIGNEE, 0), "la poignée du dosage");
    VERIFIER(pixel(62, 52) != 0 && pixel(62, 49) != 0, "MIX à 64 : la poignée au milieu");
    banc_glisser(62, 52, 16, 52);
    VERIFIER(son_valeur(P_MIX) == 0 && page_focus() == 0, "à gauche : MIX %d, case %d", son_valeur(P_MIX), page_focus());
    banc_glisser(16, 52, 108, 52);
    VERIFIER(son_valeur(P_MIX) == 127, "à droite : MIX %d", son_valeur(P_MIX));
    banc_glisser(108, 52, 200, 52);
    VERIFIER(son_valeur(P_MIX) == 127, "au-delà du trait : MIX %d", son_valeur(P_MIX));
    banc_glisser(108, 52, 62, 52);
    VERIFIER(son_valeur(P_MIX) == 64, "au milieu : MIX %d", son_valeur(P_MIX));
    // La poignée tenue : son cadre en pointillés, et le haut dit la valeur d'avant.
    banc_poser(62, 52);
    banc_image(0, true, 90, 52);
    VERIFIER(!strcmp(ui_essai_lecture(0), "OSC MIX") && !strncmp(ui_essai_lecture(3), "Was 64", 6), "en haut : %s, %s",
             ui_essai_lecture(0), ui_essai_lecture(3));
    banc_lever();
    // Aux touches : la case MIX, A tenu + gauche.
    int avant = son_valeur(P_MIX);
    page_focus_poser(0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(P_MIX) == avant - 1, "A + gauche sur MIX : %d", son_valeur(P_MIX));

    // Les deux tirettes : en bas 0, en haut 127, chacune la sienne.
    static const struct
    {
        int x, id, poignee, place;
    } T[2] = { { 140, P_SUB, 1, 1 }, { 172, P_BRUIT, 2, 2 } };
    for (int k = 0; k < 2; k++)
    {
        VERIFIER(banc_presente(CIBLE_POIGNEE, T[k].poignee), "la tirette %d", k);
        int autre = son_valeur(T[1 - k].id);
        banc_glisser(T[k].x, 80, T[k].x, 30);
        VERIFIER(son_valeur(T[k].id) == 127 && page_focus() == T[k].place, "en haut : %d, case %d", son_valeur(T[k].id),
                 page_focus());
        VERIFIER(pixel(T[k].x, 35) != 0, "la barre en haut");
        banc_glisser(T[k].x, 30, T[k].x, 90);
        VERIFIER(son_valeur(T[k].id) == 0, "en bas : %d", son_valeur(T[k].id));
        banc_stylet(T[k].x + 10, 57);
        VERIFIER(son_valeur(T[k].id) > 55 && son_valeur(T[k].id) < 72, "à mi-course : %d", son_valeur(T[k].id));
        // La colonne d'à côté est à l'autre.
        VERIFIER(son_valeur(T[1 - k].id) == autre, "l'autre tirette a bougé : %d", son_valeur(T[1 - k].id));
    }
    // Aux touches : la case SUB.
    page_focus_poser(1);
    banc_image(KEY_A, false, 0, 0);
    int sub = son_valeur(P_SUB);
    banc_image(KEY_A | KEY_UP, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(P_SUB) == borner(sub + 10, 0, 127), "A + haut sur SUB : %d", son_valeur(P_SUB));

    // Le champ : un toucher passe au nombre de voix suivant, et revient à une.
    VERIFIER(banc_presente(CIBLE_BOUTON, 0), "le champ");
    son_regler(P_UNISSON, 1);
    static const int SUITE[4] = { 2, 3, 0, 1 };
    for (int k = 0; k < 4; k++)
    {
        banc_toucher(CIBLE_BOUTON, 0);
        VERIFIER(son_valeur(P_UNISSON) == SUITE[k] && page_focus() == 3, "toucher %d : unisson %d, case %d", k,
                 son_valeur(P_UNISSON), page_focus());
    }
    // Aux touches : A seul sur la case UNISON.
    banc_touche(KEY_A);
    VERIFIER(son_valeur(P_UNISSON) == 2, "A seul sur UNISON : %d", son_valeur(P_UNISSON));
    // Les points : une voix au milieu, deux voix de part et d'autre.
    son_regler(P_UNISSON, 0);
    banc_attendre(1);
    VERIFIER(pixel(226, 58) == (K_BLANC & 0x7FFF) && pixel(215, 55) == 0, "une voix : un point au milieu");
    son_regler(P_UNISSON, 1);
    banc_attendre(1);
    VERIFIER(pixel(215, 55) != 0 && pixel(237, 61) != 0, "deux voix : deux points");
    son_regler(P_STEREO, 127);
    son_regler(P_ECART, 127);
    banc_attendre(1);
    VERIFIER(pixel(210, 48) != 0 && pixel(242, 68) != 0, "tout étalé");
    // Le stylet posé puis parti : pas de choix.
    int u = son_valeur(P_UNISSON);
    banc_glisser(226, 58, 120, 58);
    VERIFIER(son_valeur(P_UNISSON) == u, "le stylet parti du champ : %d", son_valeur(P_UNISSON));

    // Sur une prise : plus de poignée de dosage, les tirettes restent.
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "la prise");
    banc_attendre(2);
    VERIFIER(son()->source == SOURCE_PRISE && banc_ouvrir("synth_mix"), "la page sur une prise");
    page_focus_poser(3);
    son_regler(P_UNISSON, 1);
    banc_attendre(8);
    VERIFIER(!banc_presente(CIBLE_POIGNEE, 0), "pas de poignée de dosage sur une prise");
    VERIFIER(banc_presente(CIBLE_POIGNEE, 1) && banc_presente(CIBLE_POIGNEE, 2), "les tirettes restent");
    banc_capture("Synth-Mix-Take");
    int mix = son_valeur(P_MIX);
    banc_glisser(62, 52, 100, 52);
    VERIFIER(son_valeur(P_MIX) == mix, "le trait ne règle rien : %d", son_valeur(P_MIX));
}
ESSAI_PAGE("synth_mix", essai)
