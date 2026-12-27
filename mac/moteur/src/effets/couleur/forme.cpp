// TakoTakt Atelier : une forme et son calcul sans repliement (voir forme.h).
#include "effets/couleur/forme.h"

#include <cmath>

namespace atelier::effets::couleur {

namespace {

// Gauss-Legendre à huit points, sur [−1, 1].
constexpr double PLACES[4] = {0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363};
constexpr double POIDS[4] = {0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763};

// En dessous de cet écart entre deux échantillons, le développement remplace la division.
constexpr double PETIT = 0.01;

}  // namespace

Forme::Forme(double (*f)(double, double, double), double a, double b, double bord, double pas) : inverse_(1 / pas) {
    const int moitie = static_cast<int>(std::ceil(bord / pas));
    const int n = 2 * moitie;
    debut_ = -moitie * pas;
    dernier_ = n;
    cellules_.resize(static_cast<std::size_t>(n) + 2);
    auto noeud = [&](int k) { return (k - moitie) * pas; };
    // Les deux primitives à chaque nœud, comptées depuis zéro où elles valent zéro. Les écarts d'un nœud
    // au suivant sont gardés à part, sans soustraction : c'est d'eux que sortent les coefficients.
    std::vector<double> i1(static_cast<std::size_t>(n)), i2(static_cast<std::size_t>(n));
    std::vector<double> p1(static_cast<std::size_t>(n) + 1, 0.0), p2(static_cast<std::size_t>(n) + 1, 0.0);
    for (int k = 0; k < n; k++) {
        double s1 = 0, s2 = 0;
        for (int j = 0; j < 4; j++)
            for (const double signe : {-1.0, 1.0}) {
                const double u = 0.5 * pas * (1 + signe * PLACES[j]);
                const double v = f(noeud(k) + u, a, b) * POIDS[j] * 0.5 * pas;
                s1 += v;
                s2 += (pas - u) * v;
            }
        i1[static_cast<std::size_t>(k)] = s1;
        i2[static_cast<std::size_t>(k)] = s2;
    }
    for (int k = moitie; k < n; k++) {
        const auto z = static_cast<std::size_t>(k);
        p1[z + 1] = p1[z] + i1[z];
        p2[z + 1] = p2[z] + pas * p1[z] + i2[z];
    }
    for (int k = moitie - 1; k >= 0; k--) {
        const auto z = static_cast<std::size_t>(k);
        p1[z] = p1[z + 1] - i1[z];
        p2[z] = p2[z + 1] - pas * p1[z] - i2[z];
    }
    for (int k = 0; k <= n + 1; k++) {
        Cellule& c = cellules_[static_cast<std::size_t>(k)];
        // Dehors : f est constante, sa seconde primitive une parabole.
        const int m = k == 0 ? 0 : k - 1;
        const auto z = static_cast<std::size_t>(m);
        const double fa = f(noeud(m), a, b);
        c.noeud = noeud(m);
        c.c[0] = p2[z];
        c.c[1] = p1[z];
        c.c[2] = fa / 2;
        if (k == 0 || k == n + 1) continue;
        const double d0 = i2[z] - fa * pas * pas / 2, d1 = i1[z] - fa * pas, d2 = f(noeud(m + 1), a, b) - fa;
        const double h1 = 1 / pas, h2 = h1 * h1, h3 = h2 * h1;
        c.c[3] = (10 * d0 * h1 - 4 * d1) * h2 + d2 * h1 / 2;
        c.c[4] = (-15 * d0 * h1 + 7 * d1) * h3 - d2 * h2;
        c.c[5] = ((6 * d0 * h1 - 3 * d1) * h1 + d2 / 2) * h3;
    }
}

const Forme::Cellule& Forme::cellule(double x) const noexcept [[clang::nonblocking]] {
    double u = (x - debut_) * inverse_;
    // Dans cet ordre, un nombre fou tombe dans la première cellule au lieu de sortir de la table.
    u = u > -1 ? u : -1;
    u = u < dernier_ ? u : dernier_;
    return cellules_[static_cast<std::size_t>(static_cast<int>(u + 1))];
}

double Forme::valeur(double x) const noexcept [[clang::nonblocking]] {
    const Cellule& c = cellule(x);
    const double t = x - c.noeud;
    return 2 * c.c[2] + t * (6 * c.c[3] + t * (12 * c.c[4] + t * 20 * c.c[5]));
}

inline Forme::Point Forme::en(double x) const noexcept [[clang::nonblocking]] {
    const Cellule& c = cellule(x);
    const double t = x - c.noeud;
    const double* k = c.c;
    return {k[0] + t * (k[1] + t * (k[2] + t * (k[3] + t * (k[4] + t * k[5])))),
            k[1] + t * (2 * k[2] + t * (3 * k[3] + t * (4 * k[4] + t * 5 * k[5]))),
            2 * k[2] + t * (6 * k[3] + t * (12 * k[4] + t * 20 * k[5])),
            6 * k[3] + t * (24 * k[4] + t * 60 * k[5]),
            24 * k[4] + t * 120 * k[5]};
}

// Entre deux échantillons a et b = a + d, la moitié du triangle qui descend de a vers b :
//   A = ∫ (1 − t) f(a + t d) dt = (P2(b) − P2(a) − d P1(a)) / d²        (elle va avec la sortie centrée sur a)
// et celle qui monte de a vers b : B = (P2(a) − P2(b) + d P1(b)) / d²   (celle centrée sur b).
void former(const Forme& f, const double* x, int n, double* y) noexcept [[clang::nonblocking]] {
    double p2[FIN_COULEUR + 2], p1[FIN_COULEUR + 2], v[FIN_COULEUR + 2], d1[FIN_COULEUR + 2], d2[FIN_COULEUR + 2];
    for (int i = 0; i < n + 2; i++) {
        const Forme::Point p = f.en(x[i]);
        p2[i] = p.p2;
        p1[i] = p.p1;
        v[i] = p.f;
        d1[i] = p.d1;
        d2[i] = p.d2;
    }
    double avant[FIN_COULEUR + 1], apres[FIN_COULEUR + 1];
    for (int i = 0; i < n + 1; i++) {
        const double d = x[i + 1] - x[i];
        const bool grand = std::fabs(d) >= PETIT;
        const double inv = 1 / (grand ? d : 1);
        const double pente = (p2[i + 1] - p2[i]) * inv;
        avant[i] = grand ? (pente - p1[i]) * inv : 0.5 * v[i] + d * (d1[i] * (1.0 / 6) + d * d2[i] * (1.0 / 24));
        apres[i] = grand ? (p1[i + 1] - pente) * inv : 0.5 * v[i + 1] - d * (d1[i + 1] * (1.0 / 6) - d * d2[i + 1] * (1.0 / 24));
    }
    for (int i = 0; i < n; i++) y[i] = apres[i] + avant[i + 1];
}

void redresser(const double* x, int n, double* y) noexcept [[clang::nonblocking]] {
    // Des deux côtés de zéro, |x| est droit : la moyenne est exacte sans diviser. À cheval sur zéro, la
    // division est sûre, si petit que soit l'écart : tous les termes sont de sa taille.
    double avant[FIN_COULEUR + 1], apres[FIN_COULEUR + 1];
    for (int i = 0; i < n + 1; i++) {
        const double a = x[i], b = x[i + 1], d = b - a, va = std::fabs(a), vb = std::fabs(b);
        const bool cheval = a * b < 0;
        const double inv = 1 / (cheval ? d : 1);
        const double pente = (vb * b * b - va * a * a) * (1.0 / 6) * inv;
        avant[i] = cheval ? (pente - 0.5 * a * va) * inv : va * (1.0 / 3) + vb * (1.0 / 6);
        apres[i] = cheval ? (0.5 * b * vb - pente) * inv : vb * (1.0 / 3) + va * (1.0 / 6);
    }
    for (int i = 0; i < n; i++) y[i] = apres[i] + avant[i + 1];
}

}  // namespace atelier::effets::couleur
