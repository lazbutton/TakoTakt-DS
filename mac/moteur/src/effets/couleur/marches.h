// TakoTakt Atelier : des marches et des angles sans repliement. Une onde carrée, une scie, un son tenu d'un
// échantillon au suivant sautent à un instant qui tombe entre deux échantillons ; posé tel quel, le saut se
// replie. Ici il est passé, à la fréquence haute, sous une B-spline cubique de quatre échantillons : ce qui
// se replierait depuis k fois cette fréquence, à 20 kHz près, perd plus de 100 dB.
//
// L'onde sort avec deux échantillons de retard : l'appelant tient la sienne aussi longtemps, et y ajoute
// suivant() à chaque échantillon.
#pragma once

#include <cmath>

namespace atelier::effets::couleur {

class Marches {
public:
    void vider() noexcept [[clang::nonblocking]] { suite_[0] = suite_[1] = suite_[2] = suite_[3] = 0; }
    // L'onde vient de sauter de « hauteur », il y a « t » échantillon (0 à 1).
    void sauter(double t, double hauteur) noexcept [[clang::nonblocking]] {
        for (int k = 0; k < 4; k++) {
            const double u = t - 2 + k;
            suite_[k] += hauteur * (u < 0 ? marche(-u) : -marche(u));
        }
    }
    // Sa pente vient de changer de « pente » (par échantillon), il y a « t » échantillon.
    void pencher(double t, double pente) noexcept [[clang::nonblocking]] {
        for (int k = 0; k < 4; k++) suite_[k] += pente * rampe(std::fabs(t - 2 + k));
    }
    double suivant() noexcept [[clang::nonblocking]] {
        const double v = suite_[0];
        suite_[0] = suite_[1];
        suite_[1] = suite_[2];
        suite_[2] = suite_[3];
        suite_[3] = 0;
        return v;
    }

private:
    // L'intégrale de la B-spline, de l'infini jusqu'à −a (a de 0 à 2).
    static double marche(double a) noexcept [[clang::nonblocking]] {
        if (a >= 1) {
            const double v = 2 - a, w = v * v;
            return w * w * (1.0 / 24);
        }
        return 0.5 + a * (-2.0 / 3 + a * a * (1.0 / 3 - a * (1.0 / 8)));
    }
    // Et l'intégrale de celle-ci.
    static double rampe(double a) noexcept [[clang::nonblocking]] {
        if (a >= 2) return 0;
        if (a >= 1) {
            const double v = 2 - a, w = v * v;
            return w * w * v * (1.0 / 120);
        }
        return 7.0 / 30 + a * (-0.5 + a * (1.0 / 3 + a * a * (-1.0 / 12 + a * (1.0 / 40))));
    }
    double suite_[4] = {};
};

}  // namespace atelier::effets::couleur
