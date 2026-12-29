// TakoTakt Atelier : une boucle imprimée (voir boucle.h).
#include "impression/boucle.h"

#include <algorithm>
#include <cmath>

#include "impression/aac.h"
#include "mixage/fondu.h"

namespace atelier::impression {

void raccorder(std::span<float> son, std::span<const float> suite, double frequence) {
    const auto n = std::min({static_cast<std::size_t>(FONDU_S * frequence), son.size() / 2, suite.size() / 2});
    for (std::size_t i = 0; i < n; i++) {
        const auto k = static_cast<float>(mixage::doux(static_cast<double>(i) / static_cast<double>(n)));
        for (std::size_t c = 0; c < 2; c++) son[2 * i + c] = k * son[2 * i + c] + (1 - k) * suite[2 * i + c];
    }
}

std::shared_ptr<const Boucle> boucle_de(std::span<const std::uint8_t> aac, std::uint32_t impulsions, std::uint32_t trames, std::uint32_t tete, double gain_db) {
    // (Bornées avant tout calcul : elles viennent d'un fichier.)
    constexpr std::uint32_t TRAMES_MAX = static_cast<std::uint32_t>(SECONDES_MAX * 96000), TETE_MAX = 1 << 16;
    if (impulsions == 0 || impulsions > 1u << 20 || trames < 2 * Boucle::MARGE || trames > TRAMES_MAX || tete > TETE_MAX) return nullptr;
    if (!std::isfinite(gain_db) || std::fabs(gain_db) > 96) return nullptr;
    Decode d = decoder_aac(aac, static_cast<std::size_t>(tete) + trames + TETE_MAX);
    const std::size_t t = tete, n = trames, la = d.son.size() / 2;
    if (d.son.empty() || la < t + n || static_cast<double>(n) > SECONDES_MAX * d.frequence) return nullptr;
    const std::span<float> son(d.son.data() + 2 * t, 2 * n);
    raccorder(son, std::span<const float>(d.son.data() + 2 * (t + n), 2 * (la - t - n)), d.frequence);
    auto b = std::make_shared<Boucle>();
    b->trames = static_cast<int>(n);
    b->frequence = d.frequence;
    b->impulsions = impulsions;
    b->gain = std::pow(10, gain_db / 20) / 32767;
    constexpr std::size_t M = Boucle::MARGE;
    b->son.resize(2 * (n + 2 * M));
    for (std::size_t i = 0; i < n + 2 * M; i++) {
        const std::size_t j = (i + n - M % n) % n;
        for (std::size_t c = 0; c < 2; c++) b->son[2 * i + c] = static_cast<std::int16_t>(std::lrint(std::clamp(son[2 * j + c], -1.0f, 1.0f) * 32767));
    }
    return b;
}

}  // namespace atelier::impression
