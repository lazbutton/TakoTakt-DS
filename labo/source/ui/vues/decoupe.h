// TakoTakt Lab : la vue « decoupe » de l'écran du haut (fiche T13), la prise d'un
// KIT et ses coups, et ce que les pages de PLAY d'un kit (BEAT, PADS) lisent des
// coups. Planche : Kit-Pads.

#ifndef VUE_DECOUPE_H
#define VUE_DECOUPE_H

#include "coeur/sample.h"
#include "modele/cuire_kit.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"

// Les coups du kit en cours : une zone par coup dans le sample cuit ; 0 sans. (La touche
// de chacun : kit_note, modele/cuire_kit.h.)
static inline int kit_nb_coups(void)
{
    const sample_t *s = prise_de(son()) ? prise_cuite() : NULL;
    return s && type_de(son()) == TYPE_KIT ? s->nb_zones : 0;
}

// Le coup que la vue montre en blanc, −1 : aucun.
void vue_decoupe_choisir(int coup);

#endif
