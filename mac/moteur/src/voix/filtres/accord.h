// TakoTakt Atelier : accorder un filtre d'état numérique sur le filtre analogique qu'il imite.
//
// Un filtre d'état sans retard dans sa boucle (ZDF, intégrateurs trapézoïdaux) a la bonne fréquence de
// résonance, mais tout le reste de sa réponse est étiré vers le haut par la tangente : à 384 kHz, un
// passe-bas tombe 0,13 dB trop bas à 18 kHz, un Bas 24 le double. Deux retouches, faites une fois par
// trame, le ramènent à moins de 0,01 dB de l'analogique de 20 Hz à 20 kHz :
//
//   1. les pôles : on pose ceux du filtre analogique là où ils tombent vraiment (z = exp(s T)), et on
//      en tire le « g » et l'amortissement « k » du filtre d'état qui a ces pôles-là. Sans
//      amortissement, c'est la tangente habituelle : l'auto-oscillation reste juste.
//   2. la sortie : au lieu de prendre « bas », « bande » ou « haut » tels quels, on les mélange
//      (m0 haut + m1 bande + m2 bas) pour que la réponse passe par celle de l'analogique en trois
//      points : en bas, à la coupure, et tout en haut (la moitié de la fréquence de calcul).
//
// La méthode est celle des biquads « accordés » (pôles par invariance, zéros ajustés sur le module),
// reportée sur un filtre d'état pour garder ce qu'il a de bon : il reste stable quand on le module
// vite, et sa boucle a une place pour la saturation.
#pragma once

#include <algorithm>
#include <cmath>
#include <numbers>

namespace atelier::voix::filtres {

// Ce que donne chaque sorte, en analogique (s compté en multiples de la coupure) :
//   bas    1 / (s² + k s + 1)
//   haut   s² / (s² + k s + 1)
//   bande  s / (s² + k s + 1)          (sa crête vaut 1 / k)
//   coupe  (s² + 1) / (s² + k s + 1)
enum class Sortie { bas, haut, bande, coupe };

struct Section {
    double g = 0, k = 2;            // le filtre d'état : g = tan(…), k son amortissement
    double m0 = 0, m1 = 0, m2 = 1;  // la sortie : m0 haut + m1 bande + m2 bas
};

// Les pôles. « xc » : π × coupure / fréquence de calcul. « k » : l'amortissement analogique, de −2 à 2
// (négatif : le filtre s'entretient).
inline void accorder_poles(double xc, double k, double& g, double& kk) noexcept [[clang::nonblocking]] {
    // Le pôle analogique : s = −k/2 + j √(1 − k²/4), en multiples de la coupure. Celui du filtre d'état
    // qui tombe au même endroit : tanh(s xc).
    const double im = std::sqrt(std::max(0.0, 1 - 0.25 * k * k));
    const double a = -k * xc, b = 2 * xc * im;
    const double e = std::exp(a);
    const double den = 0.5 * (e + 1 / e) + std::cos(b);
    const double re = 0.5 * (e - 1 / e) / den, ima = std::sin(b) / den;
    g = std::sqrt(re * re + ima * ima);
    kk = -2 * re / g;
}

inline Section accorder(Sortie sortie, double xc, double k) noexcept [[clang::nonblocking]] {
    Section s;
    k = std::clamp(k, -2.0, 2.0);
    accorder_poles(xc, k, s.g, s.k);
    // La sortie se règle sur le module à la coupure, qui vaut 1 / k : tout près de zéro, ce calcul
    // perdrait ses chiffres. On la règle alors pour un amortissement à peine plus fort (elle n'en
    // dépend presque pas).
    double g = s.g, kk = s.k, ka = std::fabs(k);
    if (ka < 1e-4) {
        ka = 1e-4;
        accorder_poles(xc, ka, g, kk);
    }
    const double t = std::tan(xc);
    const double tc = t * t, g2 = g * g;
    // Le carré du module du dénominateur à la coupure, et ce que vaut 1 / k² fois lui.
    const double q = ((g2 - tc) * (g2 - tc) + kk * kk * g2 * tc) / (ka * ka);
    switch (sortie) {
        case Sortie::bas: {
            // En bas : 1. Tout en haut : ce que vaut l'analogique à la moitié de la fréquence de calcul.
            const double on = std::numbers::pi / (2 * xc), on2 = on * on;
            s.m2 = 1;
            s.m0 = -1 / std::sqrt((1 - on2) * (1 - on2) + ka * ka * on2);
            const double p1 = (q - s.m0 * s.m0 * tc * tc - g2 * g2) / tc;
            s.m1 = std::sqrt(std::max(0.0, p1 / g2 + 2 * s.m0));
            break;
        }
        case Sortie::haut:
            s.m2 = 0;
            s.m0 = std::sqrt(q) / tc;
            break;
        case Sortie::bande: {
            // Sa pente du bas : celle de l'analogique. Puis sa crête.
            s.m2 = 0;
            s.m1 = g / xc;
            s.m0 = std::sqrt(std::max(0.0, (q - s.m1 * s.m1 * g2 * tc) / (tc * tc)));
            break;
        }
        case Sortie::coupe:
            // Le creux exactement à la coupure, et 1 en bas.
            s.m2 = 1;
            s.m0 = g2 / tc;
            break;
    }
    return s;
}

// La réponse théorique (le module, en analogique) de chaque sorte, pour les essais et pour l'écran.
inline double module_analogique(Sortie sortie, double f, double fc, double k) noexcept {
    const double o = f / fc, o2 = o * o;
    const double den = std::sqrt((1 - o2) * (1 - o2) + k * k * o2);
    switch (sortie) {
        case Sortie::bas: return 1 / den;
        case Sortie::haut: return o2 / den;
        case Sortie::bande: return o / den;
        default: return std::fabs(1 - o2) / den;
    }
}

}  // namespace atelier::voix::filtres
