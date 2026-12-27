// TakoTakt Atelier : les outils des essais du mouvement (voir outils_mouvement.h).
#include "effets/mouvement/outils_mouvement.h"

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <numbers>
#include <vector>

namespace atelier::banc::mouvement {

namespace {

// La transformée de Fourier d'un signal complexe de N_EXACT échantillons.
std::vector<std::complex<double>> fourier(const Signal& reel, const Signal& imaginaire) {
    constexpr std::size_t n = couleur::N_EXACT;
    std::vector<std::complex<double>> x(n);
    for (std::size_t i = 0, j = 0; i < n; i++) {
        x[j] = {reel[reel.size() - n + i], imaginaire[imaginaire.size() - n + i]};
        std::size_t bit = n >> 1;
        for (; bit != 0 && (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
    }
    for (std::size_t pas = 2; pas <= n; pas <<= 1)
        for (std::size_t k = 0; k < pas / 2; k++) {
            const std::complex<double> w = std::polar(1.0, -2 * std::numbers::pi * static_cast<double>(k) / static_cast<double>(pas));
            for (std::size_t i = k; i < n; i += pas) {
                const std::complex<double> a = x[i], b = x[i + pas / 2] * w;
                x[i] = a + b;
                x[i + pas / 2] = a - b;
            }
        }
    return x;
}

}  // namespace

double souffle_db(const std::string& module, const Reglages& reglages, double hz) {
    // Un cosinus et un sinus, passés l'un après l'autre : à eux deux, un son qui n'a qu'un côté du spectre. Les raies
    // du mouvement gardent leur rang en passant sous zéro ; un sinus seul les y replierait parmi les autres.
    const int raie = 3 * static_cast<int>(hz * couleur::N_EXACT / 48000 / 3) + 2;
    Son sorties[2];
    for (int q = 0; q < 2; q++) {
        Signal s(4 * couleur::N_EXACT);
        for (std::size_t i = 0; i < s.size(); i++) {
            const double a = 2 * std::numbers::pi * static_cast<double>((static_cast<std::size_t>(raie) * i) % couleur::N_EXACT) / couleur::N_EXACT;
            s[i] = 0.5 * (q == 0 ? std::cos(a) : std::sin(a));
        }
        sorties[q] = EffetNu(module, reglages).passer(des_deux(s));
    }
    double pire = SILENCE_DB;
    for (const Signal Son::*cote : {&Son::g, &Son::d}) {
        const auto x = fourier(sorties[0].*cote, sorties[1].*cote);
        double son = 0, reste = 0;
        constexpr int jusqu_a = static_cast<int>(20000.0 * couleur::N_EXACT / 48000);
        for (int k = -jusqu_a; k <= jusqu_a; k++) {
            const double e = std::norm(x[static_cast<std::size_t>((k + couleur::N_EXACT) % couleur::N_EXACT)]);
            ((k - raie) % 3 == 0 ? son : reste) += e;
        }
        pire = std::max(pire, 10 * std::log10(reste / son));
    }
    return pire;
}

Son volume(EffetNu& e, std::size_t trames, int lot) { return e.passer(des_deux(Signal(trames, 1.0)), lot); }

}  // namespace atelier::banc::mouvement
