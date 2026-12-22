// TakoTakt Atelier : les poids de lecture d'une ligne à retard mobile (voir ligne.h).
#include "effets/mouvement/ligne.h"

#include <cmath>
#include <memory>
#include <numbers>

namespace atelier::effets::mouvement {

namespace {

// La fonction de Bessel I0, pour la fenêtre de Kaiser.
double bessel(double x) {
    double somme = 1, terme = 1;
    for (int k = 1; k < 60; k++) {
        terme *= (x / (2 * k)) * (x / (2 * k));
        somme += terme;
    }
    return somme;
}

std::unique_ptr<TablePoids> faire() {
    auto t = std::make_unique<TablePoids>();
    // De 20 kHz à la première image (88,2 − 20 kHz), la fenêtre a toute la place de descendre sous −130 dB.
    constexpr double RAIDE = 13.5, DEMI = POINTS / 2;
    const double fond = bessel(RAIDE);
    for (int r = 0; r <= PLACES; r++) {
        const double u = static_cast<double>(r) / PLACES;
        double h[POINTS], somme = 0;
        for (int j = 0; j < POINTS; j++) {
            const double x = j - (DEMI - 1) - u, y = x / DEMI, pix = std::numbers::pi * x;
            h[j] = std::fabs(y) >= 1 ? 0 : (std::fabs(x) < 1e-12 ? 1 : std::sin(pix) / pix) * bessel(RAIDE * std::sqrt(1 - y * y)) / fond;
            somme += h[j];
        }
        for (int j = 0; j < POINTS; j += 2) t->rangs[r][j / 2] = paire(h[j] / somme, h[j + 1] / somme);
    }
    return t;
}

}  // namespace

const TablePoids& table_poids() {
    static const std::unique_ptr<TablePoids> t = faire();
    return *t;
}

}  // namespace atelier::effets::mouvement
