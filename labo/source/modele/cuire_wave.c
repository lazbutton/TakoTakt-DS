// TakoTakt Lab : WAVE, ce qu'il cuit et son nuage (fiche T16 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : modele/type.h, « Les accroches
// du modèle ».

#include "modele/type.h"

void cuire_wave(cuisson_t *c)
{
    // Le sample du socle, tel quel : la note ; la table d'ondes est à faire ici (sample->cycle, nb_cycles).
    (void)c;
}

void nuage_wave(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Ce que le sampler sait déjà faire de plus proche : une prise que MODE lit d'un
    // trait se lit en table d'ondes, avec les réglages du nuage tels qu'ils sont.
    (void)s;
    if (bloc[0] == CLOUD_STRAIGHT)
        bloc[0] = CLOUD_TABLE;
}
