// TakoTakt Lab : l'essai de la page synth_rec_outils, posé vide par la fiche E02 de
// PLAN-SAMPLER.md : la page s'ouvre par son nom. À remplir par la fiche E17 : un
// essai par geste (au stylet et aux touches), une capture par écran.

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_rec_outils : posée vide");
    banc_demarrer();
    banc_prise(210);
    VERIFIER(banc_ouvrir("synth_rec_outils"), "la page ne s'ouvre pas");
    VERIFIER(!strcmp(ui_essai_page(), "synth_rec_outils"), "page %s", ui_essai_page());
    banc_capture("Synth-Rec-Tools-socle");
}
ESSAI_PAGE("synth_rec_outils", essai)
