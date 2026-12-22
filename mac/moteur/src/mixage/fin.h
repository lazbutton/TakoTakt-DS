// TakoTakt Atelier : pour l'export, un effet qui sature calculé deux fois plus fin.
//
// Les effets de couleur montent au plus à huit fois la fréquence. Hors ligne rien ne presse : on les fait
// tourner tels quels à deux fois celle du fichier, entre une montée et une descente. À 44,1 et 48 kHz, ce qui
// sature est donc calculé à seize fois ; à 88,2 et 96 kHz, huit fois suffisent (la même fréquence).
//
// La montée a son propre filtre, plus raide que celui de noyau/surech.h. Entre 20 kHz et la moitié de la
// fréquence, celui-là descend en pente douce : au retour des voix il y replie des harmoniques, à la montée il
// laisse passer leurs images. Seules, elles ne s'entendent pas ; mais une saturation les mêle au reste et ramène
// leurs différences dans ce qu'on entend (−68 dB sur une scie des voix à C5, en jouant). Ici, ce qui dépasse
// 20 kHz s'arrête avant elle.
#pragma once

#include <cstdint>
#include <memory>

#include "noyau/modules.h"

namespace atelier::mixage {

// Un effet de cette sorte crée des harmoniques qu'une fréquence plus haute aide à ne pas replier.
bool gagne_a_etre_fin(std::uint8_t sorte);
// Le même effet, à deux fois la fréquence. Rien d'autre ne change pour qui s'en sert, sauf son retard.
std::unique_ptr<Effet> plus_fin(std::unique_ptr<Effet> effet, std::uint8_t sorte);

}  // namespace atelier::mixage
