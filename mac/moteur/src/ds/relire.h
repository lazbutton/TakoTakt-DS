// TakoTakt Atelier : relire un projet de la DS, de tout fil, et l'écrire. Pour qui touche au cœur.
#pragma once

#include <cstdint>
#include <span>
#include <vector>

extern "C" {
#include "projet.h"
}

namespace atelier::ds {

// projet_relire, un fil à la fois : pour un projet d'une ancienne version, le cœur travaille dans une mémoire à lui
// (projet.c), la même pour tout le programme. Dans l'app d'un téléphone, l'import, l'export et la console y viennent de fils
// différents. Faux : illisible.
bool relire_projet(std::span<const std::uint8_t> sds, projet_t& p);

// Les octets d'un .sds, tels que la DS les écrit (projet_a_ecrire). Un projet où tout joue la progression A s'écrit en version 10, qui n'en avait qu'une : une DS, un iPhone
// ou un iPad d'avant la 11 le lisent encore, et il n'y manque rien. Sinon, à la version d'aujourd'hui.
std::vector<std::uint8_t> octets_du_projet(const projet_t& p);

}  // namespace atelier::ds
