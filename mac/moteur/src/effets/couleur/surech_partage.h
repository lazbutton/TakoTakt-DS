// TakoTakt Atelier : un suréchantillonneur neuf, sans recalculer ses filtres. Les concevoir prend 5 à 10 ms, et
// une saturation en a six : un projet de quarante effets s'ouvrirait une seconde plus tard. Chaque sorte est
// conçue une fois, puis copiée.
#pragma once

#include <memory>

#include "noyau/surech.h"

namespace atelier::effets::couleur {

// Hors du fil du son (preparer) ; pour des lots de LOT_MAX trames.
std::unique_ptr<Surech> faire_surech(double frequence, int facteur);

}  // namespace atelier::effets::couleur
