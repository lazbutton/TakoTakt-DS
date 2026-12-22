// TakoTakt Atelier : les courbes de tout ce qui bouge le son. Une seule loi pour les enveloppes et pour
// les segments d'un LFO dessiné, le lissage des sauts, un sinus rapide.
#pragma once

#include <cmath>

namespace atelier::modulation {

// ln 1000 : une exponentielle de cette raideur a perdu 60 dB au bout de sa durée (celles de la DS).
inline constexpr double RAIDEUR = 6.907755278982137;
// En dessous, une courbe est droite (elle s'en écarte de moins d'un millionième).
inline constexpr double RAIDEUR_MIN = 1e-5;

// Le chemin d'un segment, de 0 à 1 quand u va de 0 à 1. raideur > 0 : il part vite et se pose ;
// < 0 : il part lentement ; 0 : droit. À RAIDEUR, c'est l'exponentielle de la DS.
inline double chemin(double u, double raideur) noexcept [[clang::nonblocking]] {
    if (std::fabs(raideur) < RAIDEUR_MIN) return u;
    return std::expm1(-raideur * u) / std::expm1(-raideur);
}
// Où en est un segment (u) quand son chemin vaut w.
inline double chemin_inverse(double w, double raideur) noexcept [[clang::nonblocking]] {
    if (std::fabs(raideur) < RAIDEUR_MIN) return w;
    return -std::log1p(w * std::expm1(-raideur)) / raideur;
}

// Un lissage : deux moyennes l'une derrière l'autre. Un saut part sans angle, et il en reste un
// centième au bout de la durée (99 % du chemin).
struct Lisseur {
    double a = 0, b = 0;

    // La part du chemin faite à chaque trame, pour une durée en trames. La seconde moyenne suit la
    // première : 1 − (1 + x)·e^(−x) = 0,99 à x = 6,638.
    static double part(double trames) noexcept [[clang::nonblocking]] { return trames > 1e-9 ? -std::expm1(-6.638352 / trames) : 1; }
    void poser(double v) noexcept [[clang::nonblocking]] { a = b = v; }
    double passer(double v, double p) noexcept [[clang::nonblocking]] {
        a += (v - a) * p;
        b += (a - b) * p;
        // Arrivé : la valeur même, pas une queue qui n'en finit pas.
        if (std::fabs(v - b) < 1e-10 && std::fabs(v - a) < 1e-10) a = b = v;
        return b;
    }
};

// Le sinus d'un tour (p de 0 à 1), sans appel de fonction : juste à 10⁻¹¹ près.
inline double sinus_tour(double p) noexcept [[clang::nonblocking]] {
    // Ramené entre −un quart et un quart de tour, où la série est courte.
    double q = p - 0.5;
    q = q < -0.25 ? -0.5 - q : (q > 0.25 ? 0.5 - q : q);
    const double x = -6.283185307179586 * q, y = x * x;
    return x * (1 + y * (-1.0 / 6 + y * (1.0 / 120 + y * (-1.0 / 5040 + y * (1.0 / 362880 + y * (-1.0 / 39916800 +
           y * (1.0 / 6227020800.0 + y * (-1.0 / 1307674368000.0))))))));
}

// D'une pente à l'autre sans angle, de 0 à 1.
inline double doux(double t) noexcept [[clang::nonblocking]] { return t * t * (3 - 2 * t); }

}  // namespace atelier::modulation
