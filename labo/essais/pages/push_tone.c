// TakoTakt Lab : l'essai de la page push_tone (fiche L17), sur la fausse DS.
//
// Planche : Push-Tone. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L17 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("push_tone");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_tone"), "la page ne s'ouvre pas");
    banc_capture("Push-Tone");
}
ESSAI_PAGE("push_tone", essai)
