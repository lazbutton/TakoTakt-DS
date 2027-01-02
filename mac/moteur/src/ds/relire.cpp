// TakoTakt Atelier : relire un projet de la DS, de tout fil (voir relire.h).
#include "ds/relire.h"

#include <mutex>

namespace atelier::ds {

bool relire_projet(std::span<const std::uint8_t> sds, projet_t& p) {
    static std::mutex un_a_la_fois;
    const std::lock_guard l(un_a_la_fois);
    return projet_relire(sds.data(), sds.size(), &p) != 0;
}

std::vector<std::uint8_t> octets_du_projet(const projet_t& p) {
    const auto* octets = reinterpret_cast<const std::uint8_t*>(&p);
    std::vector<std::uint8_t> o(octets, octets + sizeof p);
    o.resize(projet_a_ecrire(o.data()));
    return o;
}

}  // namespace atelier::ds
