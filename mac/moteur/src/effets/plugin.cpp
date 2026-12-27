// TakoTakt Atelier : l'effet « plugin » (voir plugin.h).
#include "effets/plugin.h"

#include <cstring>

#include "registre_gen.h"

namespace atelier::effets {

void EffetPlugin::preparer(const Contexte& ctx) {
    loge_->preparer(ctx);
    place_ = 0;
    std::memset(entree_, 0, sizeof entree_);
    std::memset(sortie_, 0, sizeof sortie_);
}

void EffetPlugin::vider() noexcept [[clang::nonblocking]] {
    place_ = 0;
    std::memset(entree_, 0, sizeof entree_);
    std::memset(sortie_, 0, sizeof sortie_);
    loge_->vider();
}

void EffetPlugin::traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < lot.n; i++) {
        if (place_ == 0) {
            debut_ = *lot.ctx;
            debut_.trame += static_cast<std::uint64_t>(i);
            if (debut_.lecture) debut_.noires += i * debut_.tempo / (60 * debut_.frequence);
        }
        entree_[0][place_] = gauche[i];
        entree_[1][place_] = droite[i];
        gauche[i] = sortie_[0][place_];
        droite[i] = sortie_[1][place_];
        if (++place_ == plugins::TRAMES) {
            place_ = 0;
            loge_->bloc(debut_, entree_, sortie_);
        }
    }
}

namespace {
const fabrique::Inscription inscription(reg::code_module::plugin, +[]() -> std::unique_ptr<Effet> { return std::make_unique<EffetPlugin>(); });
}

}  // namespace atelier::effets
