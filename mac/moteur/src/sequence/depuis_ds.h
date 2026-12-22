// TakoTakt Atelier : le morceau d'un projet de la DS, d'après les règles de l'import
// (contrats/PROJET.md). Les mêmes réglages que ceux qu'écrit l'app (app/src/modele/importer.ts) : un
// essai compare les deux.
#pragma once

#include <cstdint>
#include <functional>

extern "C" {
#include "projet.h"
}

#include "sequence/morceau.h"

namespace atelier::sequence {

// Dit chaque réglage de ce que joue ce projet : (tranche, rang, code, valeur), comme des messages.
// Hors du fil du son.
void dire_projet_ds(const projet_t& p,
                    const std::function<void(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur)>& dire);

// Les pose dans un morceau neuf.
void remplir_depuis_ds(const projet_t& p, Morceau& m);

}  // namespace atelier::sequence
