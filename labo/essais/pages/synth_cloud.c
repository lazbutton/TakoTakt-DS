// TakoTakt Lab : l'essai de la page synth_cloud (fiche T19), sur la fausse DS.
// Planche : Cloud-Page.
//
// Le stylet sur la prise pose la place ; les carrés de la fenêtre la tirent des
// deux côtés, celui de la place la déplace ; les cases aux touches ; la DS dit
// qu'elle joue la prise d'un trait.

#include <string.h>

#include "banc.h"
#include "cloud_essai.h"

enum { C_DE, C_A, C_PLACE };
enum { CASE_PLACE = 2, CASE_WINDOW = 3 };

static void essai(void)
{
    banc_titre("synth_cloud : la fenêtre, la place, les grains");
    banc_demarrer();
    labo_puissance(true);
    cloud_essai_prise();
    son_regler(R_CLOUD_POSITION, 57);
    son_regler(R_CLOUD_DRIFT, 1);
    son_regler(R_CLOUD_SIZE, 90);
    son_regler(R_CLOUD_DENSITY, 96);
    son_regler(R_CLOUD_SPRAY_POS, 32);          // les grains s'étalent, comme sur la planche
    VERIFIER(banc_ouvrir("synth_cloud"), "la page ne s'ouvre pas (%s)", ui_essai_page());
    page_focus_poser(CASE_PLACE);
    banc_attendre(8);
    VERIFIER(!strcmp(ui_essai_lecture(0), "PLACE") && !strncmp(ui_essai_lecture(1), "45", 2), "en haut : %s %s",
             ui_essai_lecture(0), ui_essai_lecture(1));
    VERIFIER(!strcmp(ui_essai_lecture(3), "Where the grains come"), "les lignes : « %s »", ui_essai_lecture(3));
    banc_capture("Cloud-Page");

    banc_titre("synth_cloud : le stylet sur la prise pose la place");
    banc_stylet(GRAPHE_X + 120, 60);
    VERIFIER(son_valeur(R_CLOUD_POSITION) == 64, "au milieu : %d", son_valeur(R_CLOUD_POSITION));
    VERIFIER(page_focus() == CASE_PLACE, "la case : %d", page_focus());

    banc_titre("synth_cloud : les carrés");
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, C_A, &x, &y), "pas de carré à droite");
    banc_glisser(x, y, x + 24, y);
    VERIFIER(son_valeur(R_CLOUD_WINDOW) == 50, "à droite, plus large : %d", son_valeur(R_CLOUD_WINDOW));
    VERIFIER(page_focus() == CASE_WINDOW, "la case : %d", page_focus());
    VERIFIER(kit_centre(CIBLE_POIGNEE, C_DE, &x, &y), "pas de carré à gauche");
    banc_glisser(x, y, x + 12, y);
    VERIFIER(son_valeur(R_CLOUD_WINDOW) == 40, "le gauche vers le dedans, plus étroit : %d", son_valeur(R_CLOUD_WINDOW));
    VERIFIER(kit_centre(CIBLE_POIGNEE, C_PLACE, &x, &y), "pas de carré de la place");
    const int place = son_valeur(R_CLOUD_POSITION);
    banc_glisser(x, y, x + 24, y);
    VERIFIER(son_valeur(R_CLOUD_POSITION) == place + 12, "la place tirée : %d depuis %d", son_valeur(R_CLOUD_POSITION), place);

    banc_titre("synth_cloud : aux touches");
    page_focus_poser(CASE_PLACE);
    banc_attendre(2);
    const int avant = son_valeur(R_CLOUD_POSITION);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_RIGHT, false, 0, 0);
    banc_image(KEY_A, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_CLOUD_POSITION) > avant, "A et la croix : %d", son_valeur(R_CLOUD_POSITION));
    banc_attendre(2);

    banc_titre("synth_cloud : la DS joue la prise d'un trait, et le dit");
    banc_demarrer();
    cloud_essai_prise();
    VERIFIER(banc_ouvrir("synth_cloud"), "la page ne s'ouvre pas");
    banc_attendre(8);
    VERIFIER(kit_centre(CIBLE_POIGNEE, C_A, &x, &y) && y >= PAGE_Y, "les carrés sous le mot");
    banc_capture("Cloud-Page-DS");
}
ESSAI_PAGE("synth_cloud", essai)
