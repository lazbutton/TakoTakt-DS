// TakoTakt Lab : l'essai de la page export_save (fiche L18), sur la fausse DS.
//
// Planches : Export-Name, Export-Replace, Export-Saved. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L18 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("export_save");
    banc_demarrer();
    VERIFIER(banc_ouvrir("export_save"), "la page ne s'ouvre pas");
    banc_capture("Export-Name");
}
ESSAI_PAGE("export_save", essai)
