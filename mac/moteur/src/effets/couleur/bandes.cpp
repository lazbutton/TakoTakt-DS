// TakoTakt Atelier : le calcul d'une bande d'égaliseur (voir bandes.h).
#include "effets/couleur/bandes.h"

#include <algorithm>
#include <cmath>

namespace atelier::effets::couleur {

namespace {

// Le numérateur et le dénominateur analogiques, a2 s² + a1 s + a0.
struct Analogique {
    double n2, n1, n0, d2, d1, d0;
    double carre(double f) const noexcept [[clang::nonblocking]] {
        const double w = f * f, nr = n0 - n2 * w, dr = d0 - d2 * w;
        return (nr * nr + n1 * n1 * w) / (dr * dr + d1 * d1 * w);
    }
};

Analogique analogique(SorteBande sorte, double gain_db, double largeur) noexcept [[clang::nonblocking]] {
    const double a = std::pow(10.0, gain_db / 40), iq = std::sqrt(2 * largeur);
    switch (sorte) {
        case SorteBande::cloche: {
            const double q = 2 * std::sinh(0.34657359027997264 * largeur);
            return {1, a * q, 1, 1, q / a, 1};
        }
        case SorteBande::plateau_bas: return {a, a * std::sqrt(a) * iq, a * a, a, std::sqrt(a) * iq, 1};
        case SorteBande::plateau_haut: return {a * a, a * std::sqrt(a) * iq, a, 1, std::sqrt(a) * iq, a};
        case SorteBande::coupe_bas: return {1, 0, 0, 1, iq, 1};
        default: return {0, 0, 1, 1, iq, 1};
    }
}

double carre(double x) noexcept [[clang::nonblocking]] { return x * x; }

}  // namespace

double gain_theorique(SorteBande sorte, double hz, double gain_db, double largeur, double f) noexcept [[clang::nonblocking]] {
    return std::sqrt(analogique(sorte, gain_db, largeur).carre(f / hz));
}

FiltreBande concevoir(SorteBande sorte, double hz, double gain_db, double largeur, double frequence) noexcept [[clang::nonblocking]] {
    const Analogique h = analogique(sorte, gain_db, largeur);
    // Les pôles : leur pulsation et leur amortissement, portés tels quels (z = e^(s T)).
    const double hz_pole = hz * std::sqrt(h.d0 / h.d2), zeta = 0.5 * h.d1 / std::sqrt(h.d0 * h.d2);
    const double w = 2 * PI * hz_pole / frequence;
    double un_moins;        // 1 + a1 + a2, écrit sans soustraire deux nombres voisins
    double a1, a2;
    if (zeta < 1) {
        const double r = std::exp(-zeta * w), angle = std::sqrt(1 - zeta * zeta) * w;
        un_moins = carre(std::expm1(-zeta * w)) + 4 * r * carre(std::sin(0.5 * angle));
        a1 = -2 * r * std::cos(angle);
        a2 = r * r;
    } else {
        const double e = std::sqrt(zeta * zeta - 1), p = std::exp(-(zeta - e) * w), q = std::exp(-(zeta + e) * w);
        un_moins = std::expm1(-(zeta - e) * w) * std::expm1(-(zeta + e) * w);
        a1 = -(p + q);
        a2 = p * q;
    }
    const double un_plus = 1 - a1 + a2;
    // |D|² = A0 (1 − x) + A1 x + A2 × 4 x (1 − x), x = sin²(π f / fréquence) ; le numérateur s'écrit pareil,
    // et ses trois coefficients se trouvent en imposant le gain à trois fréquences.
    const double A0 = un_moins * un_moins, A1 = un_plus * un_plus, A2 = -4 * a2;
    auto place = [&](double f) { return carre(std::sin(PI * f / frequence)); };
    auto vise = [&](double f, double x) { return h.carre(f / hz) * (A0 * (1 - x) + A1 * x + A2 * 4 * x * (1 - x)); };
    const double milieu = std::clamp(hz_pole, 20.0, 20000.0);
    double b0, b1, b2;
    if (sorte == SorteBande::coupe_bas) {
        // Deux zéros au continu, un seul gain à trouver.
        const double f = zeta < 0.7 ? milieu : 20000, x = place(f);
        b0 = std::sqrt(vise(f, x)) / (4 * x);
        b1 = -2 * b0;
        b2 = b0;
    } else {
        const double f1 = milieu, f2 = milieu < 13000 ? 20000 : 0.5 * milieu;
        const double x1 = place(f1), x2 = place(f2);
        const double B0 = h.carre(0) * A0;
        // B1 x + B2 × 4 x (1 − x) = ce qui reste.
        const double r1 = (vise(f1, x1) - B0 * (1 - x1)) / x1, r2 = (vise(f2, x2) - B0 * (1 - x2)) / x2;
        const double B2 = (r1 - r2) / (4 * (x2 - x1)), B1 = r1 - B2 * 4 * (1 - x1);
        const double c0 = std::sqrt(B0), c1 = std::sqrt(std::max(0.0, B1)), m = 0.5 * (c0 + c1);
        b0 = 0.5 * (m + std::sqrt(std::max(0.0, m * m + B2)));
        b1 = 0.5 * (c0 - c1);
        b2 = -B2 / (4 * b0);
    }
    FiltreBande f;
    f.g = std::sqrt(un_moins / un_plus);
    const double d0 = 4 / un_plus;
    f.k = (1 - a2) * d0 / (2 * f.g);
    f.bas = sorte == SorteBande::coupe_bas ? 0 : std::sqrt(h.carre(0));
    f.haut = 0.25 * d0 * (b0 - b1 + b2);
    f.bande = d0 * (b0 - b2) / (2 * f.g);
    return f;
}

}  // namespace atelier::effets::couleur
