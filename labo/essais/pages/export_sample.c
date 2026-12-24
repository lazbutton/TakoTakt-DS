// TakoTakt Lab : l'essai de la page export_sample (fiche L21), sur la fausse DS.
//
// Planches : Export-Settings, Export-Too-Big, Export-Render, Export-Listen. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L21 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("export_sample");
    banc_demarrer();
    VERIFIER(banc_ouvrir("export_sample"), "la page ne s'ouvre pas");
    banc_capture("Export-Settings");
}
ESSAI_PAGE("export_sample", essai)
