// TakoTakt Atelier : le lecteur des boucles imprimées (voir lecteur.h).
#include "impression/lecteur.h"

#include <algorithm>
#include <cmath>
#include <cstddef>

#include "mixage/fondu.h"

namespace atelier::impression {

namespace {
constexpr double DOUBLE_CROCHE = 6;     // en impulsions
constexpr double MARGE_S = 0.001;       // au-delà de sa place, la boucle continue un peu : la suivante la croise
// En deçà, elle y est : une boucle n'a pas un nombre entier de trames, et finit au plus une demie à côté à chaque tour.
constexpr double A_SA_PLACE = 1.5;
}

void Lecteur::preparer(double frequence, int retard_max) {
    carte_ = frequence;
    fondu_ = std::clamp(static_cast<int>(FONDU_S * frequence), 1, FONDU_MAX);
    filtre_ = batterie::rangees_de_lecture();
    attente_.preparer(2, retard_max, frequence);
    b_ = nullptr;
    fin_reste_ = 0;
    calme_ = 1 << 20;
}

void Lecteur::vider() {
    for (const BoucleTenue*& b : boucles_) {
        delete b;
        b = nullptr;
    }
    b_ = nullptr;
}

const BoucleTenue* Lecteur::poser(int variation, const BoucleTenue* b) noexcept [[clang::nonblocking]] {
    if (variation < 0 || variation >= VARIATIONS) return b;
    const BoucleTenue* avant = boucles_[static_cast<std::size_t>(variation)];
    if (avant != nullptr && avant->boucle.get() == b_) couper();
    boucles_[static_cast<std::size_t>(variation)] = b;
    return avant;
}

// Une trame, et la suivante est devant.
Lecteur::Trame Lecteur::lire() noexcept [[clang::nonblocking]] {
    const std::int16_t* son = b_->son.data();
    const double entier = std::floor(ici_), p = ici_ - entier;
    const auto i = static_cast<std::ptrdiff_t>(entier) + Boucle::MARGE;
    Trame t;
    if (p == 0) {
        t = {static_cast<double>(son[2 * i]), static_cast<double>(son[2 * i + 1])};
    } else {
        const int moitie = filtre_.moitie, taps = 2 * moitie;
        const double place = p * filtre_.places, rang = std::floor(place), q = place - rang;
        const float* a = filtre_.coefficients + static_cast<std::ptrdiff_t>(rang) * taps;
        const float* b = a + taps;
        const std::int16_t* x = son + 2 * (i - (moitie - 1));
        for (int k = 0; k < taps; k++) {
            const double c = a[k] + q * (b[k] - a[k]);
            t.g += c * x[2 * k];
            t.d += c * x[2 * k + 1];
        }
    }
    ici_ += pas_;
    if (ici_ >= b_->trames) ici_ -= b_->trames;
    const double k = b_->gain * (monte_ < fondu_ ? mixage::doux(static_cast<double>(monte_) / fondu_) : 1);
    if (monte_ < fondu_) monte_++;
    return {k * t.g, k * t.d};
}

void Lecteur::couper() noexcept [[clang::nonblocking]] {
    if (b_ == nullptr) return;
    // Une autre finissait encore : ce qui en reste s'y ajoute.
    for (int i = 0; i < fondu_; i++) {
        const Trame t = lire(), autre = i < fin_reste_ ? fin_[static_cast<std::size_t>(fin_lu_ + i)] : Trame{};
        const double k = 1 - mixage::doux(static_cast<double>(i) / fondu_);
        fin_[static_cast<std::size_t>(i)] = {k * t.g + autre.g, k * t.d + autre.d};
    }
    fin_lu_ = 0;
    fin_reste_ = fondu_;
    b_ = nullptr;
}

void Lecteur::placer(int variation, double place) noexcept [[clang::nonblocking]] {
    const BoucleTenue* tenue = variation >= 0 && variation < VARIATIONS ? boucles_[static_cast<std::size_t>(variation)] : nullptr;
    if (tenue == nullptr) {
        couper();
        return;
    }
    const Boucle* b = tenue->boucle.get();
    const double pas = b->frequence / carte_, par_impulsion = b->trames / b->impulsions;
    double cible = std::fmod(place, b->impulsions) * par_impulsion;
    if (pas == 1) cible = std::round(cible);
    if (cible >= b->trames || cible < 0) cible = 0;
    double ecart = b_ == b ? std::fabs(cible - ici_) : b->trames;
    ecart = std::min(ecart, b->trames - ecart);
    if (b_ != b || ecart > A_SA_PLACE * pas) {
        couper();
        b_ = b;
        pas_ = pas;
        ici_ = cible;
        monte_ = 0;
    }
    // Dans une double croche de la boucle, qui a son propre tempo. Le morceau va moins vite : elle se tait le temps qu'il
    // arrive à la suivante, plutôt que de la jouer deux fois.
    reste_ = DOUBLE_CROCHE * par_impulsion / pas + MARGE_S * carte_;
}

void Lecteur::ajouter(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] {
    double g[LOT_MAX] = {}, d[LOT_MAX] = {};
    bool sonne = false;
    for (int i = 0; i < n; i++) {
        if (b_ != nullptr && reste_ <= 0) couper();
        if (b_ != nullptr) {
            const Trame t = lire();
            g[i] = t.g;
            d[i] = t.d;
            reste_ -= 1;
            sonne = true;
        }
        if (fin_reste_ > 0) {
            const Trame& t = fin_[static_cast<std::size_t>(fin_lu_++)];
            g[i] += t.g;
            d[i] += t.d;
            fin_reste_--;
            sonne = true;
        }
    }
    calme_ = sonne ? 0 : std::min(calme_ + n, 1 << 20);
    double* cotes[2] = {g, d};
    attente_.passer(cotes, n);
    for (int i = 0; i < n; i++) {
        gauche[i] += g[i];
        droite[i] += d[i];
    }
}

}  // namespace atelier::impression
