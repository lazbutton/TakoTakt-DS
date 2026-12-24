// TakoTakt Lab : l'essai de la page push_stack (fiche L17), sur la fausse DS.
//
// Planche : Push-Stack. Les voix en points à leurs places, le carré de DETUNE
// au stylet et aux touches, l'interrupteur, la pastille.

#include "push_essai.h"

enum { C_VOIX, C_DETUNE, C_WIDTH };

// Les places de la planche, à l'écran (WIDTH 80, DETUNE 18).
static const int VOIX5[4][2] = { { 48, 80 }, { 88, 72 }, { 128, 64 }, { 168, 56 } };

static void essai(void)
{
    banc_titre("push_stack : la planche");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_stack"), "la page ne s'ouvre pas");
    VERIFIER(!point_du_rail(0), "éteinte : pas de point dans le rail");
    banc_toucher(CIBLE_INTER, 0);
    VERIFIER(son_valeur(R_STACK_ON) == 1, "l'interrupteur au stylet");
    son_regler(R_STACK_VOICES, 5);
    son_regler(R_STACK_HIGH_OCT, 20);
    page_focus_poser(C_VOIX);
    banc_attendre(30);
    VERIFIER(point_du_rail(0), "allumée : le point du rail");
    banc_capture("Push-Stack");
    for (int i = 0; i < 4; i++)
        VERIFIER(point(VOIX5[i][0], VOIX5[i][1]) == BLANC_, "la voix %d en (%d, %d)", i, VOIX5[i][0], VOIX5[i][1]);
    int x, y;
    if (!carre(0, &x, &y))
        return;
    VERIFIER(x == 208 && y == 48 && point(x, y) == BLANC_, "le carré de DETUNE en (%d, %d)", x, y);
    VERIFIER(point(128, 36) != BLANC_, "le trait du milieu est en pointillés");

    banc_titre("push_stack : d'autres voix");
    son_regler(R_STACK_VOICES, 3);
    banc_attendre(2);
    VERIFIER(point(48, 80) == BLANC_ && point(128, 64) == BLANC_ && point(88, 72) != BLANC_, "3 voix : les bords et le milieu");
    son_regler(R_STACK_VOICES, 1);
    banc_attendre(2);
    VERIFIER(point(128, 64) == BLANC_ && point(48, 80) != BLANC_, "1 voix : au milieu");
    son_regler(R_STACK_VOICES, 2);
    banc_attendre(2);
    VERIFIER(point(48, 80) == BLANC_ && point(128, 64) != BLANC_, "2 voix : les deux bords");
    son_regler(R_STACK_VOICES, 5);
    son_regler(R_STACK_WIDTH, 0);
    banc_attendre(2);
    VERIFIER(carre(0, &x, &y) && x == 128, "WIDTH 0 : la diagonale debout (%d)", x);
    son_regler(R_STACK_WIDTH, 80);

    banc_titre("push_stack : le carré au stylet");
    banc_demarrer();
    banc_ouvrir("push_stack");
    page_focus_poser(C_VOIX);
    carre(0, &x, &y);
    banc_poser(x, y);
    banc_poser(x, y);
    VERIFIER(son_valeur(R_STACK_DETUNE) == 18 && page_focus() == C_DETUNE, "posé : %d, la croix sur %d",
             son_valeur(R_STACK_DETUNE), page_focus());
    VERIFIER(k_tenu(CIBLE_POIGNEE, 0), "tenu");
    banc_poser(x + 30, y - 5);
    banc_poser(x + 30, y - 5);
    int haut = son_valeur(R_STACK_DETUNE);
    VERIFIER(haut > 25 && haut < 40, "5 lignes en haut : DETUNE %d", haut);
    VERIFIER(son_valeur(R_STACK_WIDTH) == 80, "en travers, rien ne bouge");
    banc_lever();
    banc_attendre(2);
    int x2, y2;
    VERIFIER(carre(0, &x2, &y2) && y2 == y - 5, "le carré suit : %d, attendu %d", y2, y - 5);
    banc_glisser(x2, y2, x2, BARRE_Y - 2);
    VERIFIER(son_valeur(R_STACK_DETUNE) == 0, "tiré en bas : %d", son_valeur(R_STACK_DETUNE));
    carre(0, &x, &y);
    banc_glisser(x, y, x, PAGE_Y);
    VERIFIER(son_valeur(R_STACK_DETUNE) == 50, "tiré en haut : %d", son_valeur(R_STACK_DETUNE));

    banc_titre("push_stack : aux touches, et la pastille");
    page_focus_poser(C_DETUNE);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_DOWN, false, 0, 0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_STACK_DETUNE) == 39, "A tenu, en bas puis à gauche : %d", son_valeur(R_STACK_DETUNE));
    page_focus_poser(C_VOIX);
    int voix = son_valeur(R_STACK_VOICES);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_STACK_VOICES) == voix + 1, "A sur VOICES : %d", son_valeur(R_STACK_VOICES));
    page_focus_poser(C_DETUNE);
    bool avant = son_pousse(son(), 0);
    banc_touche(KEY_A);
    VERIFIER(son_pousse(son(), 0) != avant, "A sur DETUNE bascule l'interrupteur");
    pastille_libre(0, "allumée ou non");
    banc_toucher(CIBLE_INTER, 0);
    son_regler(R_STACK_WIDTH, 100);
    son_regler(R_STACK_DETUNE, 50);
    son_regler(R_STACK_VOICES, 7);
    banc_attendre(2);
    pastille_libre(0, "au plus large");
    VERIFIER(carre(0, &x, &y) && x + 4 < 220, "au plus large, le carré à gauche de la pastille (%d)", x);
    son_regler(R_STACK_ON, 0);
    banc_attendre(2);
    VERIFIER(point(128, 64) == SECOND_, "éteinte : les voix en gris (%04x)", point(128, 64));
    VERIFIER(son_forme(son()) == FORME_PATCH && !point_du_rail(0), "éteinte : un patch, pas de point");
}
ESSAI_PAGE("push_stack", essai)
