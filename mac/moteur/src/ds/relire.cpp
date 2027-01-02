// TakoTakt Atelier : relire un projet de la DS, de tout fil (voir relire.h).
#include "ds/relire.h"

#include <algorithm>
#include <mutex>

namespace atelier::ds {

bool relire_projet(std::span<const std::uint8_t> sds, projet_t& p) {
    static std::mutex un_a_la_fois;
    const std::lock_guard l(un_a_la_fois);
    return projet_relire(sds.data(), sds.size(), &p) != 0;
}

std::vector<std::uint8_t> octets_du_projet(const projet_t& p) {
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    const bool seule = std::all_of(p.nb_progressions, p.nb_progressions + NB_PROGRESSIONS - 1, [](std::uint8_t n) { return n == 0; });
    if (!seule) return {o, o + sizeof p};
    std::vector<std::uint8_t> v10(o, o + TAILLE_V10);
    v10[4] = 10, v10[5] = 0;
    v10[6] = static_cast<std::uint8_t>(TAILLE_V10 & 0xFF), v10[7] = static_cast<std::uint8_t>(TAILLE_V10 >> 8);
    return v10;
}

}  // namespace atelier::ds
