// TakoTakt Lab : l'essai de la page record (fiche L19), sur la fausse DS.
//
// Planches : Record-Ready, Record-Recording, Record-Take, Record-Too-Loud. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L19 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("record");
    banc_demarrer();
    VERIFIER(banc_ouvrir("record"), "la page ne s'ouvre pas");
    banc_capture("Record-Ready");
}
ESSAI_PAGE("record", essai)
