// TakoTakt Lab : LOOP, ce qu'il cuit et son nuage (fiche T14 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle ».

#include "modele/type.h"

void cuire_loop(cuisson_t *c)
{
    // Le sample du socle, tel quel : la prise coupée en parts égales, une zone par tranche (type_tranches).
    (void)c;
}

void nuage_loop(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}
