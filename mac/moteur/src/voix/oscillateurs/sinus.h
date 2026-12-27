// TakoTakt Atelier : le sinus d'un tour, vite. sin(2π·x) pour x quelconque, par un polynôme : juste à
// 6·10⁻¹² (−224 dB), trois à quatre fois plus vite que std::sin. Il sert à chaque échantillon haut.
#pragma once

#include <cmath>

namespace atelier::voix::osc {

inline double sin_tour(double x) noexcept [[clang::nonblocking]] {
    // Ramené à un quart de tour autour de zéro : x dans [−½, ½[, puis replié dans [−¼, ¼].
    x -= std::floor(x + 0.5);
    if (x > 0.25) x = 0.5 - x;
    else if (x < -0.25) x = -0.5 - x;
    const double z = 6.283185307179586476925 * x, z2 = z * z;
    // La série de Taylor jusqu'à z¹⁵ : le terme suivant vaut 6·10⁻¹² au bout (π/2).
    return z * (1 + z2 * (-1.0 / 6 + z2 * (1.0 / 120 + z2 * (-1.0 / 5040 + z2 * (1.0 / 362880 + z2 * (-1.0 / 39916800 + z2 * (1.0 / 6227020800.0 + z2 * (-1.0 / 1307674368000.0))))))));
}

inline double cos_tour(double x) noexcept [[clang::nonblocking]] { return sin_tour(x + 0.25); }

}  // namespace atelier::voix::osc
