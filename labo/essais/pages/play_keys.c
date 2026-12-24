// TakoTakt Lab : l'essai de la page play_keys (fiche L16), sur la fausse DS.
//
// Planche : Play-Keys. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L16 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("play_keys");
    banc_demarrer();
    VERIFIER(banc_ouvrir("play_keys"), "la page ne s'ouvre pas");
    banc_capture("Play-Keys");
}
ESSAI_PAGE("play_keys", essai)
