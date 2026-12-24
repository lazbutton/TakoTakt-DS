// TakoTakt Lab : l'essai de la page synth_rec (fiche L20), sur la fausse DS.
//
// Planche : Synth-Rec. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L20 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_rec");
    banc_demarrer();
    banc_prise(210);        // REC n'est dans le rail que pour une prise
    VERIFIER(banc_ouvrir("synth_rec"), "la page ne s'ouvre pas");
    banc_capture("Synth-Rec");
}
ESSAI_PAGE("synth_rec", essai)
