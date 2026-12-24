// TakoTakt Lab : l'essai de la page synth_env (fiche L11), sur la fausse DS.
//
// Planche : Synth-Env. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L11 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_env");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_env"), "la page ne s'ouvre pas");
    banc_capture("Synth-Env");
}
ESSAI_PAGE("synth_env", essai)
