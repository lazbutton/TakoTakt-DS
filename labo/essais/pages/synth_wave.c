// TakoTakt Lab : l'essai de la page synth_wave et de la vue « table » (fiche T16), sur la
// fausse DS. Planches : Wave-Page, Wave-Scan.
//
// Le stylet sur la prise et sur le cycle, les cases aux touches, la vue du haut qui suit la
// case, une note que SCAN promène, ce que la page dit de chaque SCAN, une prise trop courte.

#include <math.h>
#include <stdlib.h>

#include "../prise_essai.h"
#include "banc.h"
#include "modele/cuire_wave.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/jeu.h"

// La prise des planches : un La tenu, d'un « o » vers un « i ».
static void garder(double secondes, double hertz)
{
    const uint32_t nb = (uint32_t)(secondes * prise_freq());
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    for (uint32_t i = 0; i < nb; i++)
    {
        const double u = (double)i / nb, enveloppe = fmin(1, 12 * u) * (1 - 0.8 * u);
        double v = 0;
        for (int h = 1; h <= 10; h++)
            v += exp(-(h - 1) * (1.5 - 1.2 * u)) * sin(2 * M_PI * h * hertz * i / prise_freq() + 0.4 * h);
        pcm[i] = (int16_t)(11000 * enveloppe * v);
    }
    prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = hertz > 100 ? 57 : 36 };
    VERIFIER(essai_garder(&p), "pas gardée");
    son_nommer("Take 5");
    free(pcm);
    type_changer(TYPE_WAVE);
}

// Sur la DS, la table se coupe d'image en image, une fois les réglages au repos.
static void couper(void)
{
    for (int i = 0; i < 300 && wave_avance() >= 0; i++)
        banc_attendre(1);
    VERIFIER(wave_avance() < 0, "la table ne finit pas (%d)", wave_avance());
    banc_attendre(2);
}

static bool page_est(const char *nom) { return !strcmp(ui_essai_page(), nom); }

static void aller(int id)
{
    page_focus_poser(id);
    banc_attendre(8);
}

static void lit(int quoi, const char *attendu)
{
    VERIFIER(!strcmp(ui_essai_lecture(quoi), attendu), "l'écran du haut (%d) : « %s » au lieu de « %s »", quoi, ui_essai_lecture(quoi), attendu);
}

static void essai(void)
{
    banc_titre("synth_wave : WAVE est livré, sa page prend l'onglet ; Wave-Page");
    banc_demarrer();
    VERIFIER(type_livre(TYPE_WAVE), "WAVE n'est pas livré");
    garder(2, 220);
    VERIFIER(banc_ouvrir("synth_wave") && page_est("synth_wave") && !strcmp(page_mot(page()), "WAVE"), "la page : %s", ui_essai_page());
    VERIFIER(!wave_table() && !banc_presente(CIBLE_SURFACE, 0) && prise_cuite() && !prise_cuite()->cycle, "la prise joue d'un trait en attendant");
    banc_attendre(4);
    banc_capture("Wave-Page-Cutting");
    couper();
    VERIFIER(wave_table() && prise_cuite()->cycle, "pas de table");
    son_regler(R_WAVE_POSITION, 38);
    aller(1);
    VERIFIER(!strcmp(haut_vue_nom(), "wave_cycle"), "la vue : %s", haut_vue_nom());
    lit(1, "38");
    lit(3, "Which cycle of the take");
    son_regler(R_WAVE_DEPTH, 60);
    son_regler(R_WAVE_SCAN, WAVE_ENV);
    aller(1);
    banc_capture("Wave-Page");
    VERIFIER(strstr(ui_essai_lecture(6), "WAVE"), "la première ligne : %s", ui_essai_lecture(6));

    banc_titre("synth_wave : Wave-Scan, la table entière quand la croix tient SCAN");
    aller(2);
    VERIFIER(!strcmp(haut_vue_nom(), "table"), "la vue : %s", haut_vue_nom());
    lit(1, "Env");
    lit(3, "Each note travels the");
    lit(5, "opens: the vowel moves.");
    banc_capture("Wave-Scan");
    // Tenue : la note voyage, l'écran avec elle (le banc compare chaque image).
    labo_note_on(57, 100);
    int avant = jeu_wave_place(), monte = 0;
    for (int i = 0; i < 40; i++)
    {
        banc_attendre(1);
        monte += jeu_wave_place() > avant;
        avant = jeu_wave_place();
    }
    VERIFIER(monte > 30 && avant > 60000 * 8 / 10, "la note n'a pas voyagé (%d, %d)", monte, avant);
    banc_capture("Wave-Scan-Moving");
    aller(1);
    banc_attendre(8);
    banc_capture("Wave-Page-Moving");
    labo_note_off(57);
    labo_silence();
    static const char *const DITS[4][2] = { { "Off", "The cycle stays where" }, { "Env", "Each note travels the" }, { "LFO", "The LFO sweeps the table" },
                                            { "Loop", "The LFO, as a saw: from" } };
    for (int scan = 0; scan < 4; scan++)
    {
        son_regler(R_WAVE_SCAN, scan);
        aller(2);
        lit(1, DITS[scan][0]);
        lit(3, DITS[scan][1]);
        aller(4);
        lit(3, !scan ? "SCAN is Off: nothing" : scan == WAVE_ENV ? "How long the envelope" : "One turn of the LFO:");
        lit(1, scan ? "0.8" : "–");
        aller(3);
        lit(3, scan ? "0 to 100 %" : "SCAN is Off: nothing");
        VERIFIER(!strcmp(haut_vue_nom(), "table"), "DEPTH : la vue %s", haut_vue_nom());
    }
    son_regler(R_WAVE_SCAN, WAVE_OFF);

    banc_titre("synth_wave : POSITION au stylet, sur la prise et sur le cycle, puis aux touches");
    const wave_table_t *t = wave_table();
    VERIFIER(t != NULL, "pas de table");
    if (!t)
        return;
    const double bas = (double)t->de / son()->prise_trames, large = (double)(t->a - t->de) / son()->prise_trames;
    int lignes = historique_nb_lignes();
    for (int k = 0; k < 2; k++)
    {
        const double u = k ? 0.75 : 0.25;
        aller(0);
        banc_stylet(8 + (int)(240 * (bas + u * large)), k ? 80 : 36);
        VERIFIER(abs(son_valeur(R_WAVE_POSITION) - (int)(100 * u)) <= 2 && page_focus() == 1, "le stylet à %.2f : POSITION %d", u,
                 son_valeur(R_WAVE_POSITION));
        VERIFIER(historique_nb_lignes() == ++lignes, "un geste, une ligne");
    }
    banc_glisser(200, 70, 8, 70);
    VERIFIER(son_valeur(R_WAVE_POSITION) == 0, "glissé au début : %d", son_valeur(R_WAVE_POSITION));
    int x, y;
    banc_attendre(8);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "le carré n'est pas là");
    banc_stylet(x, y);
    VERIFIER(son_valeur(R_WAVE_POSITION) == 0, "toucher le carré le déplace : %d", son_valeur(R_WAVE_POSITION));
    banc_glisser(x, y, 255, y);
    VERIFIER(son_valeur(R_WAVE_POSITION) == 100, "le carré tiré au bout : %d", son_valeur(R_WAVE_POSITION));
    aller(1);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_LEFT, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(R_WAVE_POSITION) == 99, "A tenu et gauche : %d", son_valeur(R_WAVE_POSITION));
    aller(2);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_WAVE_SCAN) == WAVE_ENV, "A seul sur SCAN : %d", son_valeur(R_WAVE_SCAN));
    for (int c = 0; c < 8; c++)
    {
        aller(c);
        VERIFIER(!strcmp(haut_vue_nom(), c >= 2 && c <= 6 ? "table" : "wave_cycle"), "la case %d : la vue %s", c, haut_vue_nom());
    }

    banc_titre("synth_wave : d'autres cycles, REVERSE, X tenu, le tour, EXPORT");
    for (int c = 0; c < 4; c++)
    {
        son_regler(R_WAVE_CYCLES, c);
        son_regler(R_WAVE_SMOOTH, c & 1);
        const int16_t *avant = wave_table()->ech;
        banc_attendre(5);
        VERIFIER(wave_table() && wave_table()->ech == avant && prise_cuite()->zones[0].ech == avant, "CYCLES %d : la table d'avant joue en attendant", c);
        couper();
        VERIFIER(wave_table() && wave_table()->cycles == 16 << c, "CYCLES %d", c);
    }
    son_regler(R_WAVE_POSITION, 0);
    son_regler(R_WAVE_SCAN, WAVE_OFF);
    son_regler(R_REC_REVERSE, 1);
    couper();
    aller(1);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y) && x > 200, "REVERSE : le premier cycle vient de la fin (%d)", x);
    son_regler(R_REC_REVERSE, 0);
    banc_tenir(KEY_X, 12);
    banc_attendre(12);
    banc_touche(KEY_R);
    VERIFIER(!page_est("synth_wave"), "R n'a pas ouvert la suite");
    banc_ouvrir("export_form");
    banc_attendre(8);
    VERIFIER(!strcmp(haut_vue_nom(), "table"), "EXPORT : la vue %s", haut_vue_nom());
    banc_capture("Export-Wave-T16");

    banc_titre("synth_wave : trop court pour un cycle ; sans la prise en mémoire");
    banc_demarrer();
    garder(0.0205, 65);
    banc_ouvrir("synth_wave");
    banc_attendre(20);
    aller(2);
    VERIFIER(!wave_table() && !banc_presente(CIBLE_SURFACE, 0), "rien à toucher sans table");
    banc_capture("Wave-Page-Short");
    banc_demarrer();
    garder(2, 220);
    type_changer(TYPE_NOTE);
    son_regler(R_CLOUD_MODE, 2);
    VERIFIER(banc_ouvrir("synth_wave") && !wave_table(), "un son du sampler, MODE à Table : %s", ui_essai_page());
    banc_attendre(8);
    banc_capture("Wave-Page-Uncut");
    son_regler(R_WAVE_POSITION, 50);
    couper();
    VERIFIER(wave_table() && banc_presente(CIBLE_SURFACE, 0), "POSITION touchée : la table");
    banc_demarrer();
    banc_prise(210);
    type_changer(TYPE_WAVE);
    VERIFIER(banc_ouvrir("synth_wave"), "sans la prise : %s", ui_essai_page());
    banc_attendre(12);
    VERIFIER(!wave_table() && !banc_presente(CIBLE_SURFACE, 0), "sans la prise : une table");
}
ESSAI_PAGE("synth_wave", essai)
