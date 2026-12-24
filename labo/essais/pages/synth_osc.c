// TakoTakt Lab : l'essai de la page synth_osc (fiche L10), sur la fausse DS.
//
// Planche : Synth-Osc. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L10 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_osc");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_osc"), "la page ne s'ouvre pas");
    banc_capture("Synth-Osc");
}
ESSAI_PAGE("synth_osc", essai)
