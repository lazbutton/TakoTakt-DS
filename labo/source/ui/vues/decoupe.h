// TakoTakt Lab : la vue « decoupe » de l'écran du haut (fiche T13), la prise d'un
// KIT et ses coups, et ce que les pages de PLAY d'un kit (BEAT, PADS) lisent des
// coups. Planche : Kit-Pads.

#ifndef VUE_DECOUPE_H
#define VUE_DECOUPE_H

#include "coeur/sample.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"

// Les coups du kit en cours : une zone par coup dans le sample cuit ; 0 sans.
static inline int kit_nb_coups(void)
{
    const sample_t *s = prise_de(son()) ? prise_cuite() : NULL;
    return s && type_de(son()) == TYPE_KIT ? s->nb_zones : 0;
}

// La note qui joue le coup k (de 0) : sa zone tient une touche, la sienne (la
// dernière les tient toutes jusqu'en haut). Lue des touches et non de la racine,
// qu'un accord du coup déplacerait.
static inline int kit_note(int k)
{
    const int n = kit_nb_coups();
    if (n <= 1)
        return prise_tranche_note(0);
    const sample_t *s = prise_cuite();
    k = borner(k, 0, n - 1);
    return k == 0 ? s->zones[0].derniere : s->zones[k - 1].derniere + 1;
}

// Le coup que la vue montre en blanc, −1 : aucun.
void vue_decoupe_choisir(int coup);

#endif
