// TakoTakt Atelier : la vraie crête (voir crete.h).
#include "effets/dynamique/crete.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>

namespace atelier::effets::dynamique {

namespace {

constexpr double BETA = 5;      // la fenêtre de Kaiser

double bessel_i0(double x) {
    double somme = 1, terme = 1;
    for (int k = 1; k < 60; k++) {
        terme *= (x / (2 * k)) * (x / (2 * k));
        somme += terme;
    }
    return somme;
}

}  // namespace

CreteEntre::CreteEntre()
    : h_(static_cast<std::size_t>(TAILLE)), g_(static_cast<std::size_t>(2 * TAILLE), 0.0), d_(static_cast<std::size_t>(2 * TAILLE), 0.0) {
    // La fenêtre va de n − 127 à n ; le point j est à n − 64 + j/8.
    for (int k = 0; k < TAILLE; k++)
        for (int j = 0; j < POINTS; j++) {
            const double t = (k - (DEMI - 1)) - static_cast<double>(j) / POINTS;
            const double x = t / DEMI;
            const double sinc = t == 0 ? 1 : std::sin(std::numbers::pi * t) / (std::numbers::pi * t);
            h_[static_cast<std::size_t>(k)][j] = sinc * bessel_i0(BETA * std::sqrt(std::max(0.0, 1 - x * x))) / bessel_i0(BETA);
        }
}

void CreteEntre::vider() noexcept [[clang::nonblocking]] {
    std::fill(g_.begin(), g_.end(), 0.0);
    std::fill(d_.begin(), d_.end(), 0.0);
    ou_ = 0;
}

void CreteEntre::lire(double gauche, double droite, bool entre, double& crete_g, double& crete_d) noexcept [[clang::nonblocking]] {
    g_[static_cast<std::size_t>(ou_)] = g_[static_cast<std::size_t>(ou_ + TAILLE)] = gauche;
    d_[static_cast<std::size_t>(ou_)] = d_[static_cast<std::size_t>(ou_ + TAILLE)] = droite;
    ou_ = (ou_ + 1) % TAILLE;
    const double* g = &g_[static_cast<std::size_t>(ou_)];       // la plus ancienne des 128
    const double* d = &d_[static_cast<std::size_t>(ou_)];
    crete_g = std::fabs(g[DEMI - 1]);
    crete_d = std::fabs(d[DEMI - 1]);
    if (!entre) return;
    // Les huit points à la fois, trame par trame de la fenêtre ; deux moitiés, pour ne pas attendre chaque somme.
    Points g0 = {}, g1 = {}, d0 = {}, d1 = {};
    const Points* h = h_.data();
    for (int k = 0; k < TAILLE; k += 2) {
        g0 += h[k] * g[k];
        d0 += h[k] * d[k];
        g1 += h[k + 1] * g[k + 1];
        d1 += h[k + 1] * d[k + 1];
    }
    g0 += g1;
    d0 += d1;
    for (int j = 1; j < POINTS; j++) {
        crete_g = std::max(crete_g, std::fabs(g0[j]));
        crete_d = std::max(crete_d, std::fabs(d0[j]));
    }
}

}  // namespace atelier::effets::dynamique
