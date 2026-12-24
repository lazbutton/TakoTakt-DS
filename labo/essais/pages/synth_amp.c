// TakoTakt Lab : l'essai de la page synth_amp (fiche L12), sur la fausse DS.
//
// Planche : Synth-Amp. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L12 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_amp");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_amp"), "la page ne s'ouvre pas");
    banc_capture("Synth-Amp");
}
ESSAI_PAGE("synth_amp", essai)
