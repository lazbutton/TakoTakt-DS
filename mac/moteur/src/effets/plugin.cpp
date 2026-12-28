// TakoTakt Atelier : l'effet « plugin » (voir plugin.h).
#include "effets/plugin.h"

#include <algorithm>
#include <cstddef>
#include <cstring>

#include "noyau/ports.h"
#include "registre_gen.h"

namespace atelier::effets {

namespace {
constexpr int PREMIERE = ports::effet(reg::id::plugin_bouton1);
}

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
        for (std::size_t k = 0; k < PLACES; k++)
            if (menes_.boutons[k].tient) menes_.valeurs[k][place_] = lot.r[PREMIERE + static_cast<int>(k)][i];
        gauche[i] = sortie_[0][place_];
        droite[i] = sortie_[1][place_];
        if (++place_ == plugins::TRAMES) {
            place_ = 0;
            loge_->bloc(debut_, entree_, sortie_, menes_);
        }
    }
}

void EffetPlugin::tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]] {
    const auto tenu = [&p](std::uint32_t bouton) noexcept [[clang::nonblocking]] {
        return std::any_of(p.boutons.begin(), p.boutons.end(), [bouton](const BoutonTenu& b) noexcept [[clang::nonblocking]] { return b.tient && b.bouton == bouton; });
    };
    for (std::size_t k = 0; k < PLACES; k++) {
        const BoutonTenu& b = menes_.boutons[k];
        if (b.tient && !tenu(b.bouton)) menes_.laches[k] = {true, b.bouton, avant[k]};
    }
    menes_.boutons = p.boutons;
    loge_->reparler();
}

namespace {
const fabrique::Inscription inscription(reg::code_module::plugin, +[]() -> std::unique_ptr<Effet> { return std::make_unique<EffetPlugin>(); });
}

}  // namespace atelier::effets
