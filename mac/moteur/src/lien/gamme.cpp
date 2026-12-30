// TakoTakt Atelier : la gamme du morceau (voir gamme.h).
#include "lien/gamme.h"

#include <cstdint>
#include <initializer_list>

extern "C" {
#include "accords.h"
}

namespace atelier::lien {

namespace {
// Le phrygien dominant n'est pas à la console. Ce sont les notes du mineur harmonique d'une quarte plus haut.
constexpr int MINEUR_HARMONIQUE = 6, PHRYGIEN_DOMINANT = 7, QUARTE = 5;
}  // namespace

std::uint8_t Gamme::ramener(std::uint8_t note) const {
    const bool dominant = mode == PHRYGIEN_DOMINANT;
    const int la_tonique = dominant ? (tonique + QUARTE) % 12 : tonique, le_mode = dominant ? MINEUR_HARMONIQUE : mode;
    // Jamais plus de trois demi-tons entre deux notes d'une gamme : la boucle finit là.
    for (int d = 0; d < 12; d++)
        for (const int n : {note - d, note + d})
            if (n >= 0 && n <= 127 && gamme_contient(n, la_tonique, le_mode)) return static_cast<std::uint8_t>(n);
    return note;
}

}  // namespace atelier::lien
