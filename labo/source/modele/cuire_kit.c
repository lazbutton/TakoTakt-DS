// TakoTakt Lab : KIT, ce qu'il cuit et son nuage (fiche T12 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle ».

#include "modele/type.h"

void cuire_kit(cuisson_t *c)
{
    // Le sample du socle, tel quel : la prise coupée à ses attaques, une zone par coup (type_tranches).
    (void)c;
}

void nuage_kit(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}
