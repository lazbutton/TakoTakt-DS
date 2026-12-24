// TakoTakt Lab : l'essai de la page push_accueil (fiche L17), sur la fausse DS.
//
// Planche : Push-Off. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L17 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("push_accueil");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_accueil"), "la page ne s'ouvre pas");
    banc_capture("Push-Off");
}
ESSAI_PAGE("push_accueil", essai)
