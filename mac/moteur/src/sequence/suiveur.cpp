// TakoTakt Atelier : suivre une horloge MIDI reçue (voir suiveur.h).
#include "sequence/suiveur.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdlib>

namespace atelier::sequence {

void Suiveur::supposer(double periode) noexcept [[clang::nonblocking]] {
    if (!sure()) periode_ = std::clamp(periode, PERIODE_MIN, PERIODE_MAX);
}

void Suiveur::impulsion(double s) noexcept [[clang::nonblocking]] {
    const bool trou = recues_ > 0 && !(s - brute_ < TROU_S && s >= brute_);
    const auto place = [this](std::int64_t i) noexcept [[clang::nonblocking]] { return static_cast<std::size_t>(i % static_cast<std::int64_t>(brutes_.size())); };
    brutes_[place(recues_)] = s;
    brute_ = s;
    recues_++;
    if (n_ == 0 || trou) {
        s_ = s;
        n_ = 1;
        cote_ = 0;
        tremblement_ = 0;
        return;
    }
    const double e = s - (s_ + periode_);
    // Les gains d'une droite des moindres carrés sur n intervalles, puis ceux d'une mémoire finie.
    const double n = std::min(n_, MEMOIRE);
    const double g = 2 * (2 * n + 1) / ((n + 1) * (n + 2)), h = 6 / ((n + 1) * (n + 2));
    double juste = e;
    if (n_ >= REPRISE) {
        const double borne = 0.001 + 4 * tremblement_;
        juste = std::clamp(e, -borne, borne);
        if (juste == e) cote_ = 0;
        else cote_ = e > 0 ? std::max(cote_, 0) + 1 : std::min(cote_, 0) - 1;
        // Si loin, elle est restée en route : elle ne dit rien.
        if (std::fabs(e) > 3 * borne) juste = 0;
        if (std::abs(cote_) >= SUITE) {
            periode_ = std::clamp((s - brutes_[place(recues_ - 1 - REPRISE)]) / REPRISE, PERIODE_MIN, PERIODE_MAX);
            s_ = s;
            n_ = REPRISE;
            cote_ = 0;
            return;
        }
    }
    s_ += periode_ + g * juste;
    periode_ = std::clamp(periode_ + h * juste, PERIODE_MIN, PERIODE_MAX);
    // Les deux premières disent la droite, pas ce qui l'entoure.
    if (n_ >= 3) tremblement_ += (std::fabs(juste) - tremblement_) / std::min(n_, 32);
    n_++;
}

}  // namespace atelier::sequence
