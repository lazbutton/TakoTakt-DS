// TakoTakt Lab : l'essai de la page sound_library (fiche L14), sur la fausse DS.
//
// Planche : Main. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L14 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_library");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_library"), "la page ne s'ouvre pas");
    banc_capture("Main");
}
ESSAI_PAGE("sound_library", essai)
