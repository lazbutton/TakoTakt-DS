// TakoTakt Lab : l'essai de la page sound_history (fiche L15), sur la fausse DS.
//
// Planches : Sound-History, Sound-Unsaved. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L15 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_history");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_history"), "la page ne s'ouvre pas");
    banc_capture("Sound-History");
}
ESSAI_PAGE("sound_history", essai)
