// TakoTakt Lab : PAD, ce qu'il cuit et son nuage (fiche T20 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle ».

#include "modele/type.h"

void cuire_pad(cuisson_t *c)
{
    // Le sample du socle, tel quel : la note ; la nappe faite se lit par prise_faite (prise_cuite.h).
    (void)c;
}

void nuage_pad(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}
