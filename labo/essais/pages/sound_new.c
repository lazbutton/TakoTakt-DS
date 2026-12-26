// TakoTakt Lab : l'essai de la page sound_new (fiche L14), sur la fausse DS.
//
// Planche : Sound-New. Les quatre départs, au stylet et aux touches.

#include <string.h>

#include "banc.h"
#include "modele/hasard.h"

static bool est_init(void)
{
    son_t s;
    son_init(&s);
    return !strcmp(son()->nom, "Init") && !memcmp(&son()->patch, &s.patch, sizeof(patch_t)) && !son_modifie();
}

// Toucher la ligne « choix » et regarder la page qui suit.
static void au_stylet(void)
{
    banc_demarrer();
    banc_ouvrir("sound_new");
    VERIFIER(banc_toucher(CIBLE_LIGNE, 0), "pas de ligne INIT");
    VERIFIER(est_init(), "INIT : %s", son()->nom);
    banc_attendre(2);
    VERIFIER(labo_voix() > 0, "INIT ne sonne pas");
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "INIT a changé de page : %s", ui_essai_page());

    // RANDOM : ce que tire hasard_tirer, ou rien.
    banc_demarrer();
    banc_ouvrir("sound_new");
    son_t avant = *son(), tire = avant;
    uint32_t g = 1234;
    bool tirable = hasard_tirer(&tire, &g);
    banc_toucher(CIBLE_LIGNE, 1);
    if (tirable)
        VERIFIER(memcmp(&son()->patch, &avant.patch, sizeof(patch_t)) || strcmp(son()->nom, avant.nom), "RANDOM n'a rien changé");
    else
    {
        VERIFIER(!memcmp(son(), &avant, sizeof(son_t)), "RANDOM sans tirage a changé le son");
        banc_attendre(2);
        VERIFIER(labo_voix() == 0, "RANDOM sans tirage fait sonner : %d voix", labo_voix());
    }

    banc_demarrer();
    banc_ouvrir("sound_new");
    banc_toucher(CIBLE_LIGNE, 2);
    VERIFIER(!strcmp(ui_essai_page(), "sound_projet"), "FROM A PROJECT : %s", ui_essai_page());
    banc_demarrer();
    banc_ouvrir("sound_new");
    banc_toucher(CIBLE_LIGNE, 3);
    VERIFIER(!strcmp(ui_essai_page(), "sound_type"), "RECORD : %s", ui_essai_page());
    // Sous le mot NEW du rail : B revient.
    banc_touche(KEY_B);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "B depuis la grille : %s", ui_essai_page());

    // Glisser hors d'une ligne : pas d'appui.
    banc_demarrer();
    banc_ouvrir("sound_new");
    int x, y;
    kit_centre(CIBLE_LIGNE, 0, &x, &y);
    banc_glisser(x, y, x, y + 60);
    VERIFIER(!strcmp(son()->nom, "Pad chaud"), "glisser a choisi : %s", son()->nom);
}

static void aux_touches(void)
{
    banc_demarrer();
    banc_ouvrir("sound_new");
    banc_touche(KEY_UP);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Init"), "haut au premier : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(est_init(), "A sur INIT : %s", son()->nom);
    banc_touche(KEY_DOWN);
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "From a project"), "deux fois bas : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_page(), "sound_projet"), "A sur FROM A PROJECT : %s", ui_essai_page());
    banc_demarrer();
    banc_ouvrir("sound_new");
    for (int i = 0; i < 6; i++)
        banc_touche(KEY_DOWN);
    banc_touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_page(), "sound_type"), "A sur RECORD : %s", ui_essai_page());
}

static void essai(void)
{
    banc_titre("sound_new : la planche");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_new"), "la page ne s'ouvre pas");
    for (int i = 0; i < 3; i++)
        banc_touche(KEY_DOWN);
    banc_attendre(2);
    banc_capture("Sound-New");
    banc_titre("sound_new : au stylet");
    au_stylet();
    banc_titre("sound_new : à la croix et A");
    aux_touches();
}
ESSAI_PAGE("sound_new", essai)
