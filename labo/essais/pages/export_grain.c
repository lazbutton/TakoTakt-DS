// TakoTakt Lab : l'essai de la page export_grain, posé vide par la fiche E02 de
// PLAN-SAMPLER.md : la page s'ouvre par son nom. À remplir par la fiche E24 : un
// essai par geste (au stylet et aux touches), une capture par écran.

#include "banc.h"

static void essai(void)
{
    banc_titre("export_grain : posée vide");
    banc_demarrer();
    VERIFIER(banc_ouvrir("export_grain"), "la page ne s'ouvre pas");
    VERIFIER(!strcmp(ui_essai_page(), "export_grain"), "page %s", ui_essai_page());
    banc_capture("Export-Cloud-socle");
}
ESSAI_PAGE("export_grain", essai)
