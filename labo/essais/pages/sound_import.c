// TakoTakt Lab : l'essai de la page sound_import, posé vide par la fiche E02 de
// PLAN-SAMPLER.md : la page s'ouvre par son nom. À remplir par la fiche E25 : un
// essai par geste (au stylet et aux touches), une capture par écran.

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_import : posée vide");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_import"), "la page ne s'ouvre pas");
    VERIFIER(!strcmp(ui_essai_page(), "sound_import"), "page %s", ui_essai_page());
    banc_capture("Sound-Import-socle");
}
ESSAI_PAGE("sound_import", essai)
