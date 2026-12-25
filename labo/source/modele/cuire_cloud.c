// TakoTakt Lab : CLOUD, ce qu'il cuit et son nuage (fiche T19 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle ».

#include "modele/type.h"

void cuire_cloud(cuisson_t *c)
{
    // Le sample du socle, tel quel : la note, que le nuage lit.
    (void)c;
}

void nuage_cloud(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Ce que le sampler sait déjà faire de plus proche : une prise que MODE lit d'un
    // trait se lit par grains, avec les réglages du nuage tels qu'ils sont.
    (void)s;
    if (bloc[0] == CLOUD_STRAIGHT)
        bloc[0] = CLOUD_GRAINS;
}
