// TakoTakt Lab : l'essai de la page push_motion (fiche L17), sur la fausse DS.
//
// Planche : Push-Motion. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L17 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("push_motion");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_motion"), "la page ne s'ouvre pas");
    banc_capture("Push-Motion");
}
ESSAI_PAGE("push_motion", essai)
