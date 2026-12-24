// TakoTakt Lab : l'essai de la page push_chorus (fiche L17), sur la fausse DS.
//
// Planche : Push-Chorus. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L17 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("push_chorus");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_chorus"), "la page ne s'ouvre pas");
    banc_capture("Push-Chorus");
}
ESSAI_PAGE("push_chorus", essai)
