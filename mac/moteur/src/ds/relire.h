// TakoTakt Atelier : relire un projet de la DS, de tout fil. Pour qui touche au cœur.
#pragma once

#include <cstdint>
#include <span>

extern "C" {
#include "projet.h"
}

namespace atelier::ds {

// projet_relire, un fil à la fois : pour un projet d'une ancienne version, le cœur travaille dans une mémoire à lui
// (projet.c), la même pour tout le programme. Dans l'app d'un téléphone, l'import, l'export et la console y viennent de fils
// différents. Faux : illisible.
bool relire_projet(std::span<const std::uint8_t> sds, projet_t& p);

}  // namespace atelier::ds
