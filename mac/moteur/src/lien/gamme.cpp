// TakoTakt Atelier : la gamme du morceau (voir gamme.h).
#include "lien/gamme.h"

#include <cstdint>
#include <initializer_list>

extern "C" {
#include "accords.h"
}

namespace atelier::lien {

std::uint8_t Gamme::ramener(std::uint8_t note) const {
    // Jamais plus de trois demi-tons entre deux notes d'une gamme : la boucle finit là.
    for (int d = 0; d < 12; d++)
        for (const int n : {note - d, note + d})
            if (n >= 0 && n <= 127 && gamme_contient(n, tonique, mode)) return static_cast<std::uint8_t>(n);
    return note;
}

}  // namespace atelier::lien
