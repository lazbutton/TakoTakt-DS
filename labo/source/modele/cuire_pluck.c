// TakoTakt Lab : PLUCK, ce qu'il cuit et son nuage (fiche T17 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle ».

#include "modele/type.h"

void cuire_pluck(cuisson_t *c)
{
    // Le sample du socle, tel quel : la note.
    (void)c;
}

void nuage_pluck(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}
