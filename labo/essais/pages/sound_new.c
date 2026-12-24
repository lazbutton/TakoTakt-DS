// TakoTakt Lab : l'essai de la page sound_new (fiche L14), sur la fausse DS.
//
// Planche : Sound-New. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L14 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_new");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_new"), "la page ne s'ouvre pas");
    banc_capture("Sound-New");
}
ESSAI_PAGE("sound_new", essai)
