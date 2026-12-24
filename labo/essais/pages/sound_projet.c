// TakoTakt Lab : l'essai de la page sound_projet (fiche L14), sur la fausse DS.
//
// Planche : Sound-Project. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L14 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_projet");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_projet"), "la page ne s'ouvre pas");
    banc_capture("Sound-Project");
}
ESSAI_PAGE("sound_projet", essai)
