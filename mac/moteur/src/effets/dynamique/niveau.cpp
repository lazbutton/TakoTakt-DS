// TakoTakt Atelier : le niveau d'un son (voir niveau.h).
#include "effets/dynamique/niveau.h"

#include <algorithm>
#include <cmath>
#include <numbers>

namespace atelier::effets::dynamique {

namespace {

constexpr double PI = std::numbers::pi;
// De combien l'image de l'autre signe est sous le son : 60 dB, soit une enveloppe droite à 0,01 dB près.
constexpr double REJET_DB = 60;
// La crête récente redescend de 63 % en deux secondes : elle ne bouge pas pendant une période d'un grave.
constexpr double CRETE_S = 2;

}  // namespace

void Niveau::preparer(double frequence) {
    frequence_ = frequence;
    chute_ = std::exp(-1 / (CRETE_S * frequence));
    // Les coefficients d'un demi-bande elliptique dont la bande perdue, de chaque côté, est GRAVE_HZ : par
    // les séries en q des fonctions elliptiques.
    const double t = std::tan((1 - 2 * GRAVE_HZ / frequence) * PI / 4), k = t * t;
    const double racine = std::pow(1 - k * k, 0.25);
    const double e = 0.5 * (1 - racine) / (1 + racine), e4 = e * e * e * e;
    const double q = e * (1 + e4 * (2 + e4 * (15 + 150 * e4)));
    const double p = std::pow(10.0, -REJET_DB / 10), a = p / (1 - p);
    int ordre = static_cast<int>(std::ceil(std::log(a * a / 16) / std::log(q)));
    ordre = std::clamp(ordre | 1, 3, 2 * ETAGES_MAX + 1);
    etages_ = (ordre - 1) / 2;
    for (int n = 1; n <= etages_; n++) {
        const double angle = n * PI / ordre;
        double haut = 0, bas = 0.5;
        for (int i = 0; i < 40; i++) {
            const double signe = i % 2 == 0 ? 1 : -1;
            haut += signe * std::pow(q, i * (i + 1)) * std::sin((2 * i + 1) * angle);
            if (i > 0) bas += signe * std::pow(q, i * i) * std::cos(2 * i * angle);
        }
        const double w = std::pow(haut * std::pow(q, 0.25) / bas, 2);
        const double x = std::sqrt((1 - w * k) * (1 - w / k)) / (1 + w);
        e_[n - 1].a = (1 - x) / (1 + x);
    }
    hz_ = -1;
    regler_ecoute(20);
    vider();
}

void Niveau::vider() noexcept [[clang::nonblocking]] {
    b1_ = b2_ = avant_ = Paire{0, 0};
    for (Etage& e : e_) e.x1 = e.x2 = e.y1 = e.y2 = Paire{0, 0};
    crete_[0] = crete_[1] = 0;
}

void Niveau::regler_ecoute(double hz) noexcept [[clang::nonblocking]] {
    hz_ = hz;
    g_ = std::tan(PI * std::min(hz, 0.45 * frequence_) / frequence_);
    norme_ = 1 / (1 + g_ * (g_ + K));
}

}  // namespace atelier::effets::dynamique
