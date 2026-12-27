// TakoTakt Atelier : un suréchantillonneur neuf pour un effet de couleur, à la taille d'un lot. Ses filtres ne
// sont conçus qu'une fois pour tout le moteur (noyau/surech.cpp, depuis S41) : une saturation en a six, et un
// projet de quarante effets s'ouvrirait sinon une seconde plus tard.
#pragma once

#include <memory>

#include "noyau/surech.h"

namespace atelier::effets::couleur {

// Hors du fil du son (preparer) ; pour des lots de LOT_MAX trames.
std::unique_ptr<Surech> faire_surech(double frequence, int facteur);

}  // namespace atelier::effets::couleur
