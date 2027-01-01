// TakoTakt Atelier : le ruban de ce qui entre (voir ruban.h).
#include "materiel/ruban.h"

#include <algorithm>
#include <bit>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "materiel/ancre.h"

namespace atelier::materiel {

namespace {

constexpr double NOTER_S = 0.01;
// Un tampon en retard de tant sur l'heure attendue : il en manque. L'heure d'une carte ne tremble que de quelques microsecondes.
constexpr double TROU_S = 0.0015;
// Au-delà, ce n'est plus un trou : la machine a dormi, ou l'entrée a été reprise.
constexpr double SUITE_S = 2;
constexpr int PENTE = 96;

}  // namespace

Ruban::Ruban(double frequence, int canaux)
    : frequence_(frequence),
      s_par_top_(secondes_par_top()),
      canaux_(std::clamp(canaux, 1, 2)),
      taille_(static_cast<std::size_t>(std::ceil(SECONDES * frequence))),
      son_(std::make_unique<std::atomic<float>[]>(taille_ * static_cast<std::size_t>(canaux_))) {}

void Ruban::poser(const float* gauche, const float* droite, std::size_t saut, std::size_t n) noexcept [[clang::nonblocking]] {
    const std::uint64_t e = ecrites_.load(std::memory_order_relaxed);
    const auto c = static_cast<std::size_t>(canaux_);
    auto p = static_cast<std::size_t>(e % taille_);
    for (std::size_t i = 0; i < n; i++) {
        float x[2];
        if (gauche == nullptr) {
            // Un trou : la dernière valeur, qui s'éteint.
            const float reste = i < PENTE ? 1 - static_cast<float>(i + 1) / PENTE : 0;
            for (std::size_t k = 0; k < 2; k++) x[k] = derniere_[k] * reste;
        } else {
            x[0] = gauche[i * saut];
            x[1] = droite[i * saut];
            // « Pas un nombre », ou l'infini d'une carte qui s'en va : du silence.
            for (float& v : x)
                if (!std::isfinite(v)) v = 0;
            if (monte_ > 0) {
                const float k = 1 - static_cast<float>(monte_--) / PENTE;
                for (float& v : x) v *= k;
            }
        }
        for (std::size_t k = 0; k < c; k++) son_[p * c + k].store(x[k], std::memory_order_relaxed);
        if (i + 1 == n && gauche != nullptr) std::copy(x, x + 2, derniere_);
        if (++p == taille_) p = 0;
    }
    ecrites_.store(e + n, std::memory_order_release);
}

void Ruban::ecrire(const float* gauche, const float* droite, std::size_t saut, std::size_t n, std::uint64_t heure) noexcept [[clang::nonblocking]] {
    if (n == 0) return;
    const double s = static_cast<double>(heure) * s_par_top_;
    if (attendue_ >= 0) {
        const double manque = s - attendue_;
        if (std::fabs(manque) > SUITE_S) {
            serie_.store(serie_.load(std::memory_order_relaxed) + 1, std::memory_order_release);
            notee_ = -1;
        } else if (manque > TROU_S) {
            trous_.fetch_add(1, std::memory_order_relaxed);
            poser(nullptr, nullptr, 1, static_cast<std::size_t>(std::lround(manque * frequence_)));
            monte_ = PENTE;
        }
    }
    attendue_ = s + static_cast<double>(n) / frequence_;
    if (notee_ < 0 || s - notee_ >= NOTER_S) {
        points_.noter({ecrites_.load(std::memory_order_relaxed), heure});
        notee_ = s;
    }
    poser(gauche, droite, saut, n);
}

std::uint64_t Ruban::premiere() const noexcept {
    const std::uint64_t e = ecrites(), garde = taille_ - static_cast<std::size_t>(frequence_ / 2);
    return e > garde ? e - garde : 0;
}

std::vector<PointDHorloge> Ruban::points() const {
    std::vector<PointDHorloge> v;
    for (const auto& l : points_.relire()) v.push_back({static_cast<double>(l[0]), static_cast<double>(l[1]) * s_par_top_});
    return v;
}

}  // namespace atelier::materiel
