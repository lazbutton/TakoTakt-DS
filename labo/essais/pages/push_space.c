// TakoTakt Lab : l'essai de la page push_space (fiche L17), sur la fausse DS.
//
// Planche : Push-Space. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L17 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("push_space");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_space"), "la page ne s'ouvre pas");
    banc_capture("Push-Space");
}
ESSAI_PAGE("push_space", essai)
