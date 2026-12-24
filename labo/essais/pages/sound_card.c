// TakoTakt Lab : l'essai de la page sound_card (fiche L18), sur la fausse DS.
//
// Planches : Sound-Card, Sound-Delete, Sound-No-Card. Posé par le socle : la page s'ouvre, sa
// première planche est capturée. L18 y ajoute un essai par geste et une
// capture par planche (labo/LISEZMOI.md, « Essayer une page »).

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_card");
    banc_demarrer();
    VERIFIER(banc_ouvrir("sound_card"), "la page ne s'ouvre pas");
    banc_capture("Sound-Card");
}
ESSAI_PAGE("sound_card", essai)
