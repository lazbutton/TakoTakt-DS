// TakoTakt Lab : l'essai de la page synth_wave (fiche T16 ; posé par le socle des
// types, fiche T00), sur la fausse DS. Planches : Wave-Page, Wave-Scan.
//
// La page est posée vide : elle est inscrite, et rien ne la montre. Sa fiche y
// ajoute un essai par geste (au stylet et aux touches) et une capture par
// planche (banc_capture, au nom de la planche).

#include "banc.h"

static void essai(void)
{
    banc_titre("synth_wave : posée, pas encore livrée");
    banc_demarrer();
    const page_t *p = page_nommee("synth_wave");
    VERIFIER(p != NULL, "la page n'est pas inscrite");
    VERIFIER(!p || !p->dessiner, "elle a un dessin : à sa fiche d'écrire son essai");
}
ESSAI_PAGE("synth_wave", essai)
