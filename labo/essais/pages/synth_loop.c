// TakoTakt Lab : l'essai de la page synth_loop (fiche T14), sur la fausse DS.
// Planche : Loop-Page.
//
// La boucle se cale toute seule à l'arrivée ; ses deux carrés au stylet ; ses cases
// aux touches ; ce que la page dit de Stretch sur la DS.

#include <stdlib.h>

#include "../prise_essai.h"
#include "banc.h"
#include "modele/cuire_loop.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"

// La prise de la planche : deux mesures de croches à 124, de 0,16 à 4,03 s, sur 4,2 s.
static void garder_une_boucle(const char *nom)
{
    const uint32_t nb = (uint32_t)((uint64_t)prise_freq() * 42 / 10);
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    static const int FORCES[8] = { 21000, 7000, 12000, 7000, 18000, 7000, 12000, 9000 };
    faux_graine(4);
    for (uint32_t k = 0; k < 16; k++)
        faux_frappe(x, nb, prise_freq() * 16 / 100 + (uint32_t)((uint64_t)prise_freq() * 30 * k / 124), FORCES[k % 8], 45, k % 2 ? 0 : 80);
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 40 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .debut = prise_freq() * 16 / 100 + 1, .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    son_nommer(nom);
    free(x);
    free(pcm);
}

static void essai(void)
{
    banc_titre("synth_loop : LOOP est livré ; sans la prise en mémoire");
    banc_demarrer();
    VERIFIER(type_livre(TYPE_LOOP), "LOOP n'est pas livré");
    banc_prise(210);
    son_regler(R_TYPE, TYPE_LOOP);
    VERIFIER(son_valeur(R_TYPE) == TYPE_LOOP && banc_ouvrir("synth_loop"), "la page ne s'ouvre pas (%s)", ui_essai_page());
    banc_attendre(30);

    banc_titre("synth_loop : le tempo trouvé à l'arrivée, une seule fois");
    banc_demarrer();
    garder_une_boucle("Take 3");
    son_regler(R_TYPE, TYPE_LOOP);
    banc_ouvrir("synth_loop");
    for (int i = 0; i < 900 && loop_tempo_su(son()) == 0; i++)
        banc_attendre(1);
    banc_attendre(2);
    loop_t l;
    loop_lire(son(), &l);
    // (Au double quand la DS compte les croches : les mesures en tiennent compte.)
    const int temps_100 = l.mesures * 1240 * 100 / son_valeur(R_LOOP_TEMPO);
    VERIFIER(l.juste && abs(temps_100 - 200) <= 3 && abs(son_valeur(R_REC_START) - 16) <= 2, "trouvé : %d, %d mesure(s), de %d à %d",
             son_valeur(R_LOOP_TEMPO), l.mesures, son_valeur(R_REC_START), son_valeur(R_REC_END));
    const int trouve = son_valeur(R_REC_END);
    historique_revenir(1);
    banc_attendre(60);
    VERIFIER(son_valeur(R_REC_END) != trouve && son_valeur(R_LOOP_TEMPO) == 1200, "revenue en arrière, elle s'est recalée");

    banc_titre("synth_loop : le tempo du clic");
    banc_demarrer();
    garder_une_boucle("Take 3");
    prise_tempo_poser(124000, 8);
    son_regler(R_TYPE, TYPE_LOOP);
    banc_ouvrir("synth_loop");
    banc_attendre(5);
    VERIFIER(son_valeur(R_REC_END) == son_max(son(), R_REC_END), "calée sans attendre : la case TYPE ne faisait peut-être que passer");
    banc_attendre(30);
    VERIFIER(son_valeur(R_LOOP_TEMPO) == 1240 && son_valeur(R_LOOP_BARS) == 1 && son_valeur(R_REC_START) == 16 && son_valeur(R_REC_END) == 403,
             "TEMPO %d, %d à %d", son_valeur(R_LOOP_TEMPO), son_valeur(R_REC_START), son_valeur(R_REC_END));
    page_focus_poser(4);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_lecture(0), "FOLLOW") && !strcmp(ui_essai_lecture(1), "Slices")
             && !strcmp(ui_essai_lecture(3), "Each slice starts on its"), "en haut : %s, %s, « %s »", ui_essai_lecture(0),
             ui_essai_lecture(1), ui_essai_lecture(3));
    banc_capture("Loop-Page");

    banc_titre("synth_loop : les carrés au stylet");
    // Un pixel : 1,75 centième.
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, 1, &x, &y), "pas de carré de END");
    banc_stylet(x, y);
    VERIFIER(page_focus() == 6 && son_valeur(R_REC_END) == 403, "toucher END ne le déplace pas");
    banc_poser(x, y);
    banc_poser(x - 20, y);
    banc_capture("Loop-Page-end");
    banc_lever();
    VERIFIER(abs(son_valeur(R_REC_END) - 368) <= 1 && son_valeur(R_REC_START) == 16 && abs(son_valeur(R_LOOP_TEMPO) - 480000 / 352) <= 6,
             "END tiré : %d, TEMPO %d", son_valeur(R_REC_END), son_valeur(R_LOOP_TEMPO));
    const int longueur = son_valeur(R_REC_END) - son_valeur(R_REC_START), tempo = son_valeur(R_LOOP_TEMPO);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 0, &x, &y), "pas de carré de START");
    banc_glisser(x, y, x + 12, y);
    VERIFIER(page_focus() == 5 && abs(son_valeur(R_REC_START) - 37) <= 1 && abs(son_valeur(R_REC_END) - son_valeur(R_REC_START) - longueur) <= 1
             && son_valeur(R_LOOP_TEMPO) == tempo, "START tiré : %d à %d, TEMPO %d", son_valeur(R_REC_START), son_valeur(R_REC_END),
             son_valeur(R_LOOP_TEMPO));
    banc_glisser(x + 12, y, 250, y);
    VERIFIER(son_valeur(R_REC_END) == son_max(son(), R_REC_END)
             && abs(son_valeur(R_REC_END) - son_valeur(R_REC_START) - longueur) <= 1, "au bout de la prise : %d à %d",
             son_valeur(R_REC_START), son_valeur(R_REC_END));

    banc_titre("synth_loop : les cases aux touches, Stretch sur la DS");
    page_focus_poser(1);
    banc_tenir(KEY_A, 1);
    banc_tenir(KEY_A | KEY_UP, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(R_LOOP_TEMPO) == tempo + 10, "A + ↑ sur TEMPO : %d", son_valeur(R_LOOP_TEMPO));
    page_focus_poser(3);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_LOOP_CUTS) == 2 && prise_cuite()->nb_zones == 16, "A sur CUTS : %d zones", prise_cuite()->nb_zones);
    banc_attendre(4);
    banc_capture("Loop-Page-seize");
    banc_touche(KEY_A);
    banc_attendre(4);
    banc_capture("Loop-Page-hits");
    page_focus_poser(4);
    banc_touche(KEY_A);
    banc_attendre(4);
    VERIFIER(son_valeur(R_LOOP_FOLLOW) == LOOP_STRETCH && loop_suivi(son()) == LOOP_SLICES
             && !strcmp(ui_essai_lecture(3), "Only on the iPhone. The"), "Stretch sur la DS : « %s »", ui_essai_lecture(3));
    banc_capture("Loop-Page-stretch");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Speed"), "puis Speed : %s", ui_essai_lecture(1));
    page_focus_poser(1);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(0), "LOOP TEMPO"), "une autre case reprend l'écran du haut : %s", ui_essai_lecture(0));
    // Une tranche qui joue : la tête, en haut, dans la boucle.
    labo_note_on(prise_tranche_note(2), 100);
    banc_attendre(8);
    banc_capture("Loop-Page-joue");
    labo_silence();
    banc_attendre(8);

    banc_titre("synth_loop : Stretch sur l'iPhone, le tempo trouvé par ses outils");
    banc_demarrer();
    labo_puissance(true);
    garder_une_boucle("Take 3");
    son_regler(R_TYPE, TYPE_LOOP);
    son_regler(R_LOOP_FOLLOW, LOOP_STRETCH);
    banc_ouvrir("synth_loop");
    page_focus_poser(4);
    for (int i = 0; i < 900 && loop_tempo_su(son()) == 0; i++)
        banc_attendre(1);
    banc_attendre(2);
    loop_lire(son(), &l);
    VERIFIER(l.juste && abs(l.mesures * 1240 * 100 / son_valeur(R_LOOP_TEMPO) - 200) <= 3, "trouvé : %d, %d mesure(s)",
             son_valeur(R_LOOP_TEMPO), l.mesures);
    VERIFIER(!strcmp(ui_essai_lecture(3), "The beat follows, by"), "Stretch sur l'iPhone : « %s »", ui_essai_lecture(3));
    banc_capture("Loop-Page-iphone");
    labo_puissance(false);
}
ESSAI_PAGE("synth_loop", essai)
