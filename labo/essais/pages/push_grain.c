// TakoTakt Lab : l'essai de la page push_grain (fiche E15), sur la fausse DS.
//
// Sur la DS (labo_est_forte faux) : la page marche, dit que le nuage est à
// l'iPhone, n'a pas de micro, et l'interrupteur ne change pas un octet du son.
// Sur une machine forte : le nuage, le carré, FREEZE, le micro au stylet et aux
// touches, son plafond sans casque, ce qui le ferme.

#include "push_essai.h"
#include "ds/micro.h"
#include "faux_micro.h"
#include "faux_pince.h"
#include "moteur/nuage.h"

#define GRAIN (MODULE_GRAIN - MODULE_STACK)
enum { C_SIZE, C_DENSITY, C_SPRAY, C_INTERVAL, C_WIDTH, C_FREEZE, C_FEEDBACK, C_MIX };

// Les points d'une couleur dans le nuage, à gauche de NOW.
static int points(couleur_t c)
{
    int n = 0;
    for (int y = 44; y < 88; y++)
        for (int x = 8; x < 196; x++)
            n += point(x, y) == c;
    return n;
}

// La légende : une empreinte de sa ligne. Elle tient avant l'interrupteur.
static uint32_t legende(void)
{
    uint32_t h = 1;
    int au_bord = 0;
    for (int y = 28; y < 42; y++)
        for (int x = 208; x < 210; x++)
            au_bord += point(x, y) != NOIR_;
    VERIFIER(!au_bord, "la légende est coupée");
    for (int y = 28; y < 42; y++)
        for (int x = 8; x < 210; x++)
            h = h * 31 + point(x, y);
    return h;
}

static void sur_la_ds(void)
{
    banc_titre("push_grain sur la DS : la page dit que le nuage est à l'iPhone");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_grain"), "la page ne s'ouvre pas");
    VERIFIER(page() && page()->module == MODULE_GRAIN && page()->nb_cases == 8, "le sixième module, huit cases");
    VERIFIER(!point_du_rail(GRAIN) && son_forme(son()) == FORME_PATCH, "éteinte : pas de point dans le rail, un patch");
    pastille_libre(GRAIN, "éteinte");
    banc_toucher(CIBLE_INTER, GRAIN);
    banc_attendre(2);
    VERIFIER(son_valeur(R_GRAIN_ON) == 1 && son_pousse(son(), GRAIN), "l'interrupteur au stylet");
    VERIFIER(point_du_rail(GRAIN) && son_forme(son()) == FORME_SAMPLE, "allumée : le point du rail, un sample");
    VERIFIER(!banc_presente(CIBLE_BOUTON, 0), "un bouton MIC sur la DS");
    VERIFIER(points(SECOND_) == 0 && points(MARQUE_) > 100, "allumé, le nuage reste gris : %d, %d", points(SECOND_), points(MARQUE_));
    uint32_t ici = legende();
    labo_puissance(true);
    banc_attendre(2);
    VERIFIER(legende() != ici, "la page ne dit pas que le nuage est à l'iPhone");
    labo_puissance(false);
    banc_attendre(2);
    // Pas de micro ici : B revient, comme partout, et de nouveau.
    banc_touche(KEY_B);
    VERIFIER(!micro_ouvert() && !strcmp(page()->nom, "sound_library"), "B sur la DS : %s", ui_essai_page());
    banc_touche(KEY_B);
    VERIFIER(!strcmp(page()->nom, "push_grain"), "B de nouveau : %s", ui_essai_page());
    pastille_libre(GRAIN, "allumée");
    banc_capture("Push-Grain-DS");
    // A seul sur une case à course : l'interrupteur.
    page_focus_poser(C_SIZE);
    banc_touche(KEY_A);
    VERIFIER(!son_pousse(son(), GRAIN), "A sur SIZE bascule");
    // A + → règle la case.
    int taille = son_valeur(R_GRAIN_SIZE);
    banc_tenir(KEY_A, 2);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(R_GRAIN_SIZE) == taille + 1 && !son_pousse(son(), GRAIN), "A + → sur SIZE : %d", son_valeur(R_GRAIN_SIZE));
}

static void ouvrir_forte(void)
{
    banc_demarrer();
    labo_puissance(true);
    faux_casque(false);
    banc_ouvrir("push_grain");
}

static void le_nuage(void)
{
    banc_titre("push_grain : le nuage, sa légende, ses grains");
    ouvrir_forte();
    VERIFIER(points(SECOND_) == 0, "éteint, le nuage est gris");
    VERIFIER(!banc_presente(CIBLE_BOUTON, 0), "éteint, MIC se touche");
    banc_toucher(CIBLE_INTER, GRAIN);
    banc_attendre(2);
    int a = points(SECOND_);
    VERIFIER(a > 100 && points(BLANC_) < 60, "allumé, ses grains : %d, et %d blancs (le carré)", a, points(BLANC_));
    pastille_libre(GRAIN, "forte");
    page_focus_poser(C_SPRAY);
    banc_capture("Push-Grain");
    son_regler(R_GRAIN_DENSITY, 127);
    banc_attendre(2);
    int b = points(SECOND_);
    VERIFIER(b > a, "DENSITY : %d puis %d", a, b);
    son_regler(R_GRAIN_SIZE, 127);
    banc_attendre(2);
    VERIFIER(points(SECOND_) > b, "SIZE : %d puis %d", b, points(SECOND_));
    son_regler(R_GRAIN_INTERVAL, 1);
    banc_attendre(2);
    VERIFIER(points(BLANC_) > 300, "INTERVAL : la moitié des grains en blanc, %d", points(BLANC_));
    static const int BOUTS[4][2] = { { 0, 0 }, { 127, 0 }, { 0, 100 }, { 127, 100 } };
    for (int k = 0; k < 4; k++)
    {
        son_regler(R_GRAIN_SPRAY, BOUTS[k][0]);
        son_regler(R_GRAIN_WIDTH, BOUTS[k][1]);
        banc_attendre(2);
        pastille_libre(GRAIN, "aux bouts");
    }
    banc_capture("Push-Grain-Wide");

    banc_titre("push_grain : le carré, SPRAY et WIDTH");
    son_regler(R_GRAIN_SPRAY, 64);
    son_regler(R_GRAIN_WIDTH, 50);
    banc_attendre(2);
    int x, y;
    if (!carre(0, &x, &y))
        return;
    page_focus_poser(C_MIX);
    banc_poser(x, y);
    banc_poser(x, y);
    VERIFIER(son_valeur(R_GRAIN_SPRAY) == 64 && son_valeur(R_GRAIN_WIDTH) == 50 && page_focus() == C_SPRAY,
             "posé : %d, %d, croix %d", son_valeur(R_GRAIN_SPRAY), son_valeur(R_GRAIN_WIDTH), page_focus());
    banc_poser(x - 24, y - 4);
    banc_poser(x - 24, y - 4);
    VERIFIER(abs(son_valeur(R_GRAIN_SPRAY) - 84) <= 1 && abs(son_valeur(R_GRAIN_WIDTH) - 75) <= 3, "tiré : %d, %d",
             son_valeur(R_GRAIN_SPRAY), son_valeur(R_GRAIN_WIDTH));
    banc_lever();
    carre(0, &x, &y);
    banc_glisser(x, y, 0, 24);
    VERIFIER(son_valeur(R_GRAIN_SPRAY) == 127 && son_valeur(R_GRAIN_WIDTH) == 100, "au plus loin : %d, %d",
             son_valeur(R_GRAIN_SPRAY), son_valeur(R_GRAIN_WIDTH));
    carre(0, &x, &y);
    banc_glisser(x, y, 255, 160);
    VERIFIER(son_valeur(R_GRAIN_SPRAY) == 0 && son_valeur(R_GRAIN_WIDTH) == 0, "au plus près : %d, %d",
             son_valeur(R_GRAIN_SPRAY), son_valeur(R_GRAIN_WIDTH));

    banc_titre("push_grain : FREEZE attend un son, puis le tient");
    son_regler(R_GRAIN_SPRAY, 20);
    labo_silence();
    labo_muet(true);
    labo_muet(false);
    page_focus_poser(C_FREEZE);
    banc_attendre(2);
    uint32_t libre = legende();
    banc_touche(KEY_A);
    banc_attendre(2);
    uint32_t attend = legende();
    VERIFIER(son_valeur(R_GRAIN_FREEZE) == 1 && nuage_etat().attend && attend != libre, "A sur FREEZE : il attend");
    labo_note_on(57, 100);
    banc_attendre(60);
    VERIFIER(nuage_etat().gele && legende() != attend && legende() != libre, "un son : il le tient, et la page le dit");
    banc_capture("Push-Grain-Frozen");
    labo_relacher();
}

static void le_micro(void)
{
    banc_titre("push_grain : le micro dans le nuage, sous son plafond sans casque");
    ouvrir_forte();
    faux_micro_son(FAUX_VOIX);
    son_regler(R_GRAIN_ON, 1);
    son_regler(R_GRAIN_MIX, 80);
    banc_attendre(2);
    uint32_t sans = legende();
    VERIFIER(banc_toucher(CIBLE_BOUTON, 0), "pas de bouton MIC");
    banc_attendre(2);
    VERIFIER(micro_ouvert() && !labo_est_muet(), "MIC ouvre le micro, le Lab ne se tait pas");
    VERIFIER(nuage_etat().melange == NUAGE_PLAFOND && son_valeur(R_GRAIN_MIX) == 80, "sans casque : MIX %d, le réglage %d",
             nuage_etat().melange, son_valeur(R_GRAIN_MIX));
    uint32_t haut_parleur = legende();
    VERIFIER(haut_parleur != sans, "sans casque, rien ne le dit");
    banc_capture("Push-Grain-Mic");
    faux_casque(true);
    banc_attendre(2);
    VERIFIER(nuage_etat().melange == 80 && legende() != haut_parleur, "un casque : MIX %d", nuage_etat().melange);
    banc_capture("Push-Grain-Mic-Headphones");
    faux_casque(false);
    banc_attendre(1);
    VERIFIER(nuage_etat().melange == NUAGE_PLAFOND, "débranché : MIX %d", nuage_etat().melange);
    son_regler(R_GRAIN_MIX, 10);
    VERIFIER(nuage_etat().melange == 10, "sous le plafond, MIX est le sien : %d", nuage_etat().melange);
    son_regler(R_GRAIN_MIX, 80);
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(!micro_ouvert() && nuage_etat().melange == 80, "MIC de nouveau le ferme : MIX %d", nuage_etat().melange);

    // Aux touches, et tout ce qui le ferme.
    banc_touche(KEY_B);
    VERIFIER(micro_ouvert() && !strcmp(page()->nom, "push_grain"), "B l'ouvre");
    banc_touche(KEY_B);
    VERIFIER(!micro_ouvert(), "B le ferme");
    banc_touche(KEY_B);
    son_regler(R_GRAIN_ON, 0);
    banc_attendre(2);
    VERIFIER(!micro_ouvert(), "GRAIN éteint laisse le micro ouvert");
    banc_touche(KEY_B);
    VERIFIER(!micro_ouvert(), "GRAIN éteint, B ouvre le micro");
    son_regler(R_GRAIN_ON, 1);
    banc_attendre(1);
    banc_touche(KEY_B);
    VERIFIER(micro_ouvert(), "rallumé, il se rouvre");
    banc_ouvrir("push_tone");
    VERIFIER(!micro_ouvert() && nuage_etat().melange == 80, "quitter la page laisse le micro ouvert");
    banc_ouvrir("push_grain");
    VERIFIER(!micro_ouvert(), "y revenir l'ouvre");
    // Record, juste après : elle le trouve libre.
    banc_touche(KEY_B);
    banc_ouvrir("record");
    VERIFIER(micro_ouvert() && labo_est_muet(), "Record reprend le micro");
    banc_ouvrir("push_grain");
    VERIFIER(!micro_ouvert() && !labo_est_muet(), "et le rend");
    banc_demarrer();
}

static void essai(void)
{
    sur_la_ds();
    le_nuage();
    le_micro();
}
ESSAI_PAGE("push_grain", essai)
