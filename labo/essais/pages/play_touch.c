// TakoTakt Lab : l'essai de la page play_touch (fiche T19 ; posé par le socle des
// types, fiche T00), sur la fausse DS. Planche : Cloud-Touch.
//
// La page est posée vide : elle est inscrite, et rien ne la montre. Sa fiche y
// ajoute un essai par geste (au stylet et aux touches) et une capture par
// planche (banc_capture, au nom de la planche).

#include "banc.h"

static void essai(void)
{
    banc_titre("play_touch : posée, pas encore livrée");
    banc_demarrer();
    const page_t *p = page_nommee("play_touch");
    VERIFIER(p != NULL, "la page n'est pas inscrite");
    VERIFIER(!p || !p->dessiner, "elle a un dessin : à sa fiche d'écrire son essai");
}
ESSAI_PAGE("play_touch", essai)
