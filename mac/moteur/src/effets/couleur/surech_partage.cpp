// TakoTakt Atelier : les suréchantillonneurs des effets de couleur (voir surech_partage.h).
#include "effets/couleur/surech_partage.h"

#include "noyau/bloc.h"

namespace atelier::effets::couleur {

// Les filtres ne sont conçus qu'une fois pour tout le moteur, dans noyau/surech.cpp (S41) : il ne reste ici
// qu'à en faire un, à la taille d'un lot.
std::unique_ptr<Surech> faire_surech(double frequence, int facteur) { return std::make_unique<Surech>(frequence, facteur, LOT_MAX); }

}  // namespace atelier::effets::couleur
