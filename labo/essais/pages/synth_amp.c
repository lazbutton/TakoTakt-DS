// TakoTakt Lab : l'essai de la page synth_amp (fiche L12), sur la fausse DS.
//
// Planche : Synth-Amp. Le carré du volume et du pano, l'envoi à l'écho, au
// stylet ; les cases, aux touches.

#include "banc.h"
#include "faux_ds.h"

static int pixel(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] & 0x7FFF;
}

// Le stylet posé sur la poignée 0 (au centre de sa cible), glissé, levé.
static void tirer_carre(int x, int y)
{
    int cx = 0, cy = 0;
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &cx, &cy), "le carré");
    banc_glisser(cx, cy, x, y);
}

static void essai(void)
{
    banc_titre("synth_amp");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_amp"), "la page ne s'ouvre pas");
    page_focus_poser(0);                    // VOLUME, comme sur la planche
    banc_attendre(8);
    VERIFIER(son_valeur(P_VOLUME) == 90 && son_valeur(P_PAN) == 64, "Pad chaud : %d, %d", son_valeur(P_VOLUME),
             son_valeur(P_PAN));
    // Le carré : au milieu en travers, à 90 en hauteur.
    VERIFIER(pixel(83, 49) == (K_BLANC & 0x7FFF) && pixel(83, 61) == 0, "le carré au départ");
    banc_capture("Synth-Amp");

    // En travers : le pano ; en hauteur : le volume ; la croix sur VOLUME.
    tirer_carre(11, 33);
    VERIFIER(son_valeur(P_PAN) == 0 && son_valeur(P_VOLUME) == 127 && page_focus() == 0, "en haut à gauche : pan %d, volume %d",
             son_valeur(P_PAN), son_valeur(P_VOLUME));
    tirer_carre(155, 89);
    VERIFIER(son_valeur(P_PAN) == 127 && son_valeur(P_VOLUME) == 0, "en bas à droite : pan %d, volume %d",
             son_valeur(P_PAN), son_valeur(P_VOLUME));
    tirer_carre(83, 61);
    VERIFIER(son_valeur(P_PAN) == 64 && son_valeur(P_VOLUME) >= 62 && son_valeur(P_VOLUME) <= 65, "au milieu : pan %d, volume %d",
             son_valeur(P_PAN), son_valeur(P_VOLUME));
    // Au-delà du cadre : bornés.
    tirer_carre(2, 26);
    VERIFIER(son_valeur(P_PAN) == 0 && son_valeur(P_VOLUME) == 127, "au-delà : pan %d, volume %d", son_valeur(P_PAN),
             son_valeur(P_VOLUME));
    // Tenu : le haut dit la valeur d'avant.
    int cx = 0, cy = 0;
    kit_centre(CIBLE_POIGNEE, 0, &cx, &cy);
    banc_poser(cx, cy);
    banc_image(0, true, cx, cy + 20);
    VERIFIER(!strncmp(ui_essai_lecture(3), "Was 127", 7), "en haut : %s", ui_essai_lecture(3));
    banc_lever();

    // L'écho : la barre couchée.
    VERIFIER(banc_presente(CIBLE_POIGNEE, 1), "l'écho");
    banc_glisser(202, 86, 244, 86);
    VERIFIER(son_valeur(P_ECHO) == 127 && page_focus() == 2, "l'écho à fond : %d, case %d", son_valeur(P_ECHO), page_focus());
    VERIFIER(pixel(243, 86) == (K_BLANC & 0x7FFF), "la barre jusqu'au bout");
    banc_glisser(202, 86, 182, 86);
    VERIFIER(son_valeur(P_ECHO) == 0, "l'écho à rien : %d", son_valeur(P_ECHO));
    banc_stylet(213, 86);
    VERIFIER(son_valeur(P_ECHO) == 64, "à mi-course : %d", son_valeur(P_ECHO));

    // Aux touches : A tenu + haut sur VOLUME.
    son_regler(P_VOLUME, 50);
    page_focus_poser(0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_UP, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(P_VOLUME) == 60, "A + haut sur VOLUME : %d", son_valeur(P_VOLUME));
    // PAN aux touches : le carré le suit.
    son_regler(P_PAN, 64);
    page_focus_poser(1);
    banc_image(KEY_A, false, 0, 0);
    for (int i = 0; i < 4; i++)
    {
        banc_image(KEY_A | KEY_DOWN, false, 0, 0);
        banc_image(KEY_A, false, 0, 0);
    }
    banc_image(0, false, 0, 0);
    banc_attendre(1);
    int qx = 0, qy = 0;
    kit_centre(CIBLE_POIGNEE, 0, &qx, &qy);
    VERIFIER(son_valeur(P_PAN) == 24 && qx == 38, "A + bas sur PAN : %d, le carré à %d", son_valeur(P_PAN), qx);
    // Le carré au plus bas ne prend pas les cases du dessous.
    son_regler(P_VOLUME, 0);
    son_regler(P_PAN, 0);
    banc_attendre(1);
    VERIFIER(page_focus() == 1, "la croix sur PAN");
    banc_stylet(16, 103);                   // le haut de la case VOLUME
    VERIFIER(page_focus() == 0 && son_valeur(P_PAN) == 0 && son_valeur(P_VOLUME) == 0, "la case VOLUME : %d, pan %d, volume %d",
             page_focus(), son_valeur(P_PAN), son_valeur(P_VOLUME));
}
ESSAI_PAGE("synth_amp", essai)
