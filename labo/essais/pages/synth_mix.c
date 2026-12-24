// TakoTakt Lab : l'essai de la page synth_mix (fiche L10), sur la fausse DS.
//
// Planches : Synth-Mix, Synth-Mix-Take. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L10 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_mix");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_mix"), "la page ne s'ouvre pas");
    banc_capture("Synth-Mix");
}
ESSAI_PAGE("synth_mix", essai)
