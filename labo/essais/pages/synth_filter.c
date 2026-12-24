// TakoTakt Lab : l'essai de la page synth_filter (fiche L11), sur la fausse DS.
//
// Planches : Synth-Filter, Synth-Filter-Held, Synth-Compare. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L11 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_filter");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_filter"), "la page ne s'ouvre pas");
    banc_capture("Synth-Filter");
}
ESSAI_PAGE("synth_filter", essai)
