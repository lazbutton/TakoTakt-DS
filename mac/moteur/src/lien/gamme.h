// TakoTakt Atelier : la gamme du morceau, et la note qu'elle a de plus proche. Les sept modes sont ceux de la DS
// (source/coeur/accords.c), dans l'ordre de morceau.mode.
#pragma once

#include <cstdint>

namespace atelier::lien {

struct Gamme {
    std::uint8_t tonique = 0;       // morceau.tonique : 0 (C) à 11 (B)
    std::uint8_t mode = 0;          // morceau.mode

    // La note de la gamme la plus proche ; à égale distance de deux, la plus basse : une touche noire joue alors
    // la blanche qu'elle borde à gauche, et deux touches qui se suivent ne se croisent jamais.
    std::uint8_t ramener(std::uint8_t note) const;
};

}  // namespace atelier::lien
