// TakoTakt Atelier : un gain, l'exemple d'effet de l'ossature.
//
// Il peut tenir la place de tout effet du registre qui a un réglage « sortie » (en dB) : il n'applique
// que lui. Il n'est inscrit pour aucun effet : les essais de l'ossature le posent à la place de la
// Saturation (fabrique::remplacer_effet), le temps de l'essai.
#pragma once

#include <memory>

#include "noyau/modules.h"

namespace atelier::effets {

// « n_sortie » : le « n » du réglage en dB dans le module dont il tient la place ; « retard » : des
// trames de retard, pour essayer ce qu'un emplacement fait d'un effet qui en a.
std::unique_ptr<Effet> gain_d_exemple(int n_sortie, int retard = 0);
// Celui qui tient la place de la Saturation (saturation.sortie).
std::unique_ptr<Effet> gain_pour_saturation();

}  // namespace atelier::effets
