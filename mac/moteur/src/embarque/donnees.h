// TakoTakt Atelier : ce que le banc joue, dans le programme lui-même : la démo de la DS, et les sons de mac/sons/ que posent
// ses morceaux. Fabriqué par donnees.py à la compilation.
#pragma once

#include <cstdint>
#include <span>

namespace atelier::embarque {

struct Donnee {
    const char* nom;                        // « demo.sds », « nappes/super_scie_pousse »
    std::span<const std::uint8_t> octets;
};
extern const std::span<const Donnee> DONNEES;

}  // namespace atelier::embarque
