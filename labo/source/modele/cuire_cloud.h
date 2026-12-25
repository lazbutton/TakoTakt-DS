// TakoTakt Lab : CLOUD, la prise devenue un nuage de grains (fiche T19 de
// PLAN-TYPES.md). Sans libnds : compilé aussi sur le Mac.
//
// La prise ne change pas (le lecteur d'un trait la joue telle quelle sur la DS) ;
// le nuage (source/coeur/grain.h) est le bloc que son_nuage fait des réglages
// R_CLOUD_… du sampler, que nuage_cloud retouche :
//
//  - PLACE (R_CLOUD_POSITION) : le milieu du nuage, dans la part de la prise que
//    WIN FROM et WIN TO de REC › GRAIN laissent (toute la prise à leur départ) ;
//  - WINDOW (R_CLOUD_WINDOW) : la largeur de la fenêtre autour de PLACE, en
//    pour cent de la prise ; la fenêtre ne sort pas de cette part ;
//  - DRIFT (R_CLOUD_DRIFT) : ce que la tête garde de la vitesse de SPEED : rien,
//    10 %, 40 %, ou toute. SPEED à son départ, DRIFT dit donc 0, +10, +40 ou
//    +100 % ;
//  - PRESET (R_CLOUD_PRESET) : le changer pose les réglages d'un des cinq
//    nuages tout faits du cœur (et DRIFT), pas la place ni la fenêtre.
//
// Un son d'avant les types, dont le type se déduit et dont aucune case de CLOUD
// n'a bougé, garde son nuage tel que REC › GRAIN l'a réglé (cloud_traduit).

#ifndef MODELE_CUIRE_CLOUD_H
#define MODELE_CUIRE_CLOUD_H

#include "modele/type.h"

// Les réglages de CLOUD se traduisent dans le bloc du nuage de ce son : on a
// choisi CLOUD, ou une de ses cases a bougé.
bool cloud_traduit(const son_t *s);

#endif
