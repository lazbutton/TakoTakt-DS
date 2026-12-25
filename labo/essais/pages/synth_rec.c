// TakoTakt Lab : l'essai de la page synth_rec (fiche L20), sur la fausse DS.
//
// Planche : Synth-Rec. La prise vient du faux micro (prise_essai.h). Chaque
// carré au stylet, chaque case aux touches, le crochet qui suit la boucle, la
// prise telle qu'elle est dessinée.

#include <stdlib.h>

#include "banc.h"
#include "faux_pince.h"
#include "prise_essai.h"

enum { C_START, C_END, C_LOOP };

static bool centre(int carre, int *x, int *y)
{
    bool la = kit_centre(CIBLE_POIGNEE, carre, x, y);
    VERIFIER(la, "le carré %d n'est pas là", carre);
    return la;
}

// La couleur d'un point de l'écran du bas.
static couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

static void essai_carre(int carre, int id, int place, int dx)
{
    int x, y, x2, y2, avant = son_valeur(id);
    if (!centre(carre, &x, &y))
        return;
    // Le toucher à côté de son centre ne le déplace pas.
    banc_poser(x + 5, y + 4);
    banc_poser(x + 5, y + 4);
    VERIFIER(son_valeur(id) == avant && page_focus() == place, "%s touché : %d, était %d ; la croix sur %d", REGLAGES[id].nom,
             son_valeur(id), avant, page_focus());
    VERIFIER(k_tenu(CIBLE_POIGNEE, carre), "%s tenu", REGLAGES[id].nom);
    for (int k = 1; k <= 8; k++)
        banc_poser(x + 5 + dx * k / 8, y + 4);
    int cs = (int)(son()->prise_trames * 100 / PRISE_FREQ), voulu = avant + dx * cs / 240;
    VERIFIER(abs(son_valeur(id) - voulu) <= 1, "%s tiré de %d pixels : %d, attendu %d", REGLAGES[id].nom, dx,
             son_valeur(id), voulu);
    VERIFIER(!strncmp(ui_essai_lecture(3), "Was ", 4), "en haut, la valeur d'avant : %s", ui_essai_lecture(3));
    banc_lever();
    banc_attendre(1);
    VERIFIER(centre(carre, &x2, &y2) && abs(x2 - x - dx) <= 1, "%s : le carré à %d, attendu %d", REGLAGES[id].nom, x2, x + dx);
    // Revenir : à la même place, la même valeur à un pixel près.
    banc_glisser(x2, y2, x2 - dx, y2);
    VERIFIER(abs(son_valeur(id) - avant) <= 1, "%s revenu : %d, était %d", REGLAGES[id].nom, son_valeur(id), avant);
    // Et hors de l'écran : borné.
    banc_glisser(x, y, dx < 0 ? 0 : 255, y);
    VERIFIER(son_valeur(id) >= son_min(son(), id) && son_valeur(id) <= son_max(son(), id), "%s hors de ses bornes", REGLAGES[id].nom);
    son_regler(id, avant);
    banc_attendre(1);
}

// Deux doigts posés en (x0, 60), portés en (x1, 60) à l'écart « echelle », levés.
static void pincement(int x0, int x1, int echelle)
{
    faux_pince(true, x0, 60, 256);
    banc_attendre(1);
    faux_pince(true, x1, 60, echelle);
    banc_attendre(2);
    faux_pince(false, x1, 60, echelle);
    banc_attendre(10);      // la vue suit à sa cadence
}

// La colonne d'un carré (au centre de sa cible), −1 : pas à l'écran.
static int colonne_de(int carre)
{
    int x, y;
    return kit_centre(CIBLE_POIGNEE, carre, &x, &y) ? x : -1;
}

// Le trait du zoom sous l'onde de l'écran du haut : combien de colonnes blanches.
static int trait_du_haut(void)
{
    int n = 0;
    for (int x = 0; x < 240; x++)
        n += (dessin_image(HAUT)[(VUE_DESSIN_Y + VUE_DESSIN_H - 2) * LARGEUR + VUE_X + x] | 0x8000) == (K_BLANC | 0x8000);
    return n;
}

static void essai_zoom(void)
{
    banc_titre("synth_rec : deux doigts agrandissent l'onde, les carrés s'y posent");
    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)) && banc_ouvrir("synth_rec"), "une prise, et la page");
    son_regler(R_REC_START, 60);
    banc_attendre(10);
    const int total = (int)son()->prise_trames, reprise = son_valeur(R_REC_LOOP_AT);
    const int plein_start = colonne_de(C_START), plein_end = colonne_de(C_END), plein_loop = colonne_de(C_LOOP);
    VERIFIER(plein_start > 30 && plein_end > plein_start + 100, "START %d, END %d", plein_start, plein_end);
    VERIFIER(trait_du_haut() == 0, "un trait de zoom sans zoom");

    // Quatre fois, autour de START : il reste sous les doigts, END est parti.
    pincement(plein_start, plein_start, 1024);
    // (Le carré est au demi-pixel près, le doigt aussi : deux pixels, quatre fois plus près.)
    VERIFIER(abs(colonne_de(C_START) - plein_start) <= 2, "START à %d, sous les doigts en %d", colonne_de(C_START),
             plein_start);
    VERIFIER(colonne_de(C_END) < 0, "END encore à l'écran, à %d", colonne_de(C_END));
    VERIFIER(abs(trait_du_haut() - 60) <= 2, "en haut, le trait du zoom : %d colonnes pour 60", trait_du_haut());
    banc_capture("Synth-Rec-Zoom");

    // Un carré tiré de près : les pixels à la nouvelle échelle, un quart de la prise à l'écran.
    int x, y, avant = son_valeur(R_REC_START);
    centre(C_START, &x, &y);
    banc_glisser(x, y, x + 100, y);
    const int voulu = avant + (100 * (total / 4) * 100 + PRISE_FREQ * 120) / (PRISE_FREQ * 240);
    VERIFIER(abs(son_valeur(R_REC_START) - voulu) <= 1, "START tiré de près : %d, attendu %d", son_valeur(R_REC_START), voulu);
    const int bouge = (son_valeur(R_REC_START) - avant) * PRISE_FREQ / 100 * 240 / (total / 4);
    VERIFIER(abs(colonne_de(C_START) - x - bouge) <= 1, "START à %d, attendu %d", colonne_de(C_START), x + bouge);

    // Deux doigts qui glissent emmènent l'onde.
    int p = colonne_de(C_START);
    pincement(160, 120, 256);
    VERIFIER(abs(colonne_de(C_START) - (p - 40)) <= 1, "glissée de 40 : START de %d à %d", p, colonne_de(C_START));

    // Au plus près : une trame par pixel, et pas plus près. Un centième de
    // seconde (163 trames) fait alors 163 pixels.
    son_regler(R_REC_START, 60);
    banc_attendre(2);
    pincement(160, 160, 256);
    pincement(colonne_de(C_START), colonne_de(C_START), 32767);
    p = colonne_de(C_START);
    VERIFIER(p > 0 && p < 90, "START au plus près : %d", p);
    son_regler(R_REC_START, 61);
    banc_attendre(3);
    VERIFIER(abs(colonne_de(C_START) - p - 163) <= 2, "un centième : de %d à %d", p, colonne_de(C_START));
    banc_capture("Synth-Rec-Zoom-Trame");

    // Tiré de 48 pixels : trois pas, et la vue suit le carré sous le stylet.
    son_regler(R_REC_START, 60);
    banc_attendre(3);
    centre(C_START, &x, &y);
    banc_glisser(x, y, x + 48, y);
    VERIFIER(son_valeur(R_REC_START) == 63, "trois pas de 16 pixels : %d", son_valeur(R_REC_START));
    VERIFIER(abs(colonne_de(C_START) - (x + 48)) <= 2, "la vue ne suit pas : START à %d, le stylet en %d",
             colonne_de(C_START), x + 48);

    // Resserrés : toute la prise revient, les carrés à leurs places.
    // (START a poussé LOOP AT devant lui.)
    son_regler(R_REC_START, 60);
    son_regler(R_REC_LOOP_AT, reprise);
    pincement(120, 120, 1);
    VERIFIER(colonne_de(C_START) == plein_start && colonne_de(C_END) == plein_end && colonne_de(C_LOOP) == plein_loop,
             "resserrés : %d %d %d", colonne_de(C_START), colonne_de(C_END), colonne_de(C_LOOP));
    VERIFIER(trait_du_haut() == 0, "le trait du zoom reste");

    // Aux touches, la vue va chercher le réglage qui change.
    pincement(plein_start, plein_start, 2048);
    VERIFIER(colonne_de(C_END) < 0, "END à l'écran");
    page_focus_poser(1);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    banc_attendre(3);
    VERIFIER(abs(colonne_de(C_END) - (VUE_X + 120)) <= 2, "END aux touches : %d", colonne_de(C_END));

    // La page quittée puis reprise : le zoom tient. Une autre prise : toute, de nouveau.
    pincement(120, 120, 1);
    pincement(plein_start, plein_start, 1024);
    banc_ouvrir("synth_filter");
    banc_ouvrir("synth_rec");
    VERIFIER(colonne_de(C_END) < 0, "le zoom n'a pas tenu");
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "une autre prise");
    banc_attendre(12);
    VERIFIER(colonne_de(C_START) >= 0 && colonne_de(C_END) >= 0 && trait_du_haut() == 0, "une autre prise : %d %d",
             colonne_de(C_START), colonne_de(C_END));
}

static void essai(void)
{
    essai_zoom();
    banc_titre("synth_rec : la prise dessinée, ses trois carrés");
    banc_demarrer();
    // Une prise dont les échantillons ne sont pas là : la page tient, sans onde.
    prise_place();
    prise_posee(0);
    banc_prise(210);
    VERIFIER(banc_ouvrir("synth_rec"), "la page ne s'ouvre pas");
    VERIFIER(prise_cuite() == NULL, "un sample sans prise");

    banc_demarrer();
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)) && banc_ouvrir("synth_rec"), "une prise, et la page");
    // La planche : LOOP AT sous la croix, la phrase qui joue.
    page_focus_poser(6);
    banc_touche(KEY_START);
    banc_attendre(20);
    banc_capture("Synth-Rec");
    banc_touche(KEY_START);

    // L'onde : claire entre START et END, grise dehors ; le silence n'a pas de trait.
    int xs, xe, xl, y;
    centre(C_START, &xs, &y);
    centre(C_END, &xe, &y);
    centre(C_LOOP, &xl, &y);
    VERIFIER(xs < xl && xl < xe, "les carrés dans l'ordre : %d, %d, %d", xs, xl, xe);
    int clairs = 0, gris = 0;
    for (int x = 8; x < 248; x += 2)
        for (int k = 3; k <= 3; k++)
        {
            couleur_t c = point(x, 58 - k);
            clairs += c == (K_TEXTE | 0x8000) && x >= xs && x <= xe;
            gris += c == (K_TEXTE | 0x8000) && (x < xs || x > xe);
        }
    VERIFIER(clairs > 40 && gris == 0, "%d traits clairs entre START et END, %d dehors", clairs, gris);

    essai_carre(C_START, R_REC_START, 0, 30);
    essai_carre(C_END, R_REC_END, 1, -40);
    essai_carre(C_LOOP, R_REC_LOOP_AT, 6, 36);

    banc_titre("synth_rec : les cases aux touches, le crochet de la boucle");
    page_focus_poser(0);
    int v = son_valeur(R_REC_START);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_RIGHT, false, 0, 0);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_UP, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_REC_START) == v + 11, "A tenu, à droite puis en haut : START %d, était %d", son_valeur(R_REC_START), v);
    // REVERSE, puis LOOP, par A seul.
    page_focus_poser(4);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_REC_REVERSE) == 1, "REVERSE par A");
    page_focus_poser(6);
    banc_attendre(2);
    banc_capture("Synth-Rec-Reverse");
    centre(C_START, &xs, &y);
    centre(C_END, &xe, &y);
    centre(C_LOOP, &xl, &y);
    VERIFIER(point((xs + xl) / 2, 90) == (K_BLANC | 0x8000) && point((xe + xl) / 2 + 20, 90) != (K_BLANC | 0x8000),
             "à l'envers, le crochet va de START à LOOP AT");
    banc_toucher(CIBLE_CASE, 4);
    VERIFIER(son_valeur(R_REC_REVERSE) == 0, "REVERSE au stylet");
    VERIFIER(point((xe + xl) / 2, 90) == (K_BLANC | 0x8000), "à l'endroit, de LOOP AT à END");
    page_focus_poser(5);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_PING, "LOOP Ping par A");
    banc_capture("Synth-Rec-Ping");
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF && !banc_presente(CIBLE_POIGNEE, C_LOOP), "sans boucle, plus de carré LOOP AT");
    VERIFIER(son_sans_objet(son(), R_REC_LOOP_AT), "LOOP AT sans objet");
    banc_attendre(2);
    banc_capture("Synth-Rec-Off");
    banc_toucher(CIBLE_CASE, 5);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_ON && banc_presente(CIBLE_POIGNEE, C_LOOP), "LOOP au stylet");
    // Les carrés les uns sur les autres : chacun se reprend.
    son_regler(R_REC_START, 0);
    son_regler(R_REC_LOOP_AT, 0);
    son_regler(R_REC_END, 12);
    banc_attendre(2);
    banc_capture("Synth-Rec-Serre");
    int serre = son_valeur(R_REC_END);
    centre(C_END, &xe, &y);
    banc_glisser(xe + 6, y, xe + 66, y);
    VERIFIER(son_valeur(R_REC_END) > serre + 30, "END repris : %d", son_valeur(R_REC_END));

    banc_titre("synth_rec : une autre prise se redessine");
    essai_garder(essai_prendre(FAUX_FRAPPE, DEPART_SON));
    banc_attendre(3);
    VERIFIER(son_valeur(R_REC_LOOP) == REC_LOOP_OFF, "une frappe : LOOP Off");
    banc_capture("Synth-Rec-Hit");
}
ESSAI_PAGE("synth_rec", essai)
