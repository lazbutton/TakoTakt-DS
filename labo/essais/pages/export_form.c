// TakoTakt Lab : l'essai de la page export_form (fiche L21), sur la fausse DS.
//
// Planches : Export-Patch, Export-Sample, Export-Recording. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L21 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("export_form");
    banc_demarrer();
    VERIFIER(banc_ouvrir("export_form"), "la page ne s'ouvre pas");
    banc_capture("Export-Patch");
}
ESSAI_PAGE("export_form", essai)
