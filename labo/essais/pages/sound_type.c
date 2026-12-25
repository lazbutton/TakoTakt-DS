// TakoTakt Lab : l'essai de la page sound_type (fiche T10 ; posé par le socle des
// types, fiche T00), sur la fausse DS. Planches : Types-Choose, Types-Heard.
//
// La page est posée vide : elle est inscrite, et rien ne la montre. Sa fiche y
// ajoute un essai par geste (au stylet et aux touches) et une capture par
// planche (banc_capture, au nom de la planche).

#include "banc.h"

static void essai(void)
{
    banc_titre("sound_type : posée, pas encore livrée");
    banc_demarrer();
    const page_t *p = page_nommee("sound_type");
    VERIFIER(p != NULL, "la page n'est pas inscrite");
    VERIFIER(!p || !p->dessiner, "elle a un dessin : à sa fiche d'écrire son essai");
}
ESSAI_PAGE("sound_type", essai)
