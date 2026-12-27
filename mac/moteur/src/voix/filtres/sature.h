// TakoTakt Atelier : la saturation des filtres, et son anti-repliement (ADAA du second ordre).
//
// La courbe : droite jusqu'à 1, un coude en parabole de 1 à 2, un plafond à 1,5. Tant que le signal
// reste sous 1, elle ne fait donc rien, au bit près : un filtre sans saturation est un filtre linéaire.
//
// L'anti-repliement : on ne calcule jamais la courbe en un point. On l'écrit s(v) = v − e(v), où e est
// ce qu'elle retire (nul sous 1), et on prend de e une moyenne exacte, pondérée en triangle, le long
// des deux segments qui vont de v[n − 2] à v[n − 1] puis à v[n], par ses deux primitives. C'est l'ADAA
// du second ordre, appliquée au seul excès : la part droite du signal passe sans retard ni perte dans
// les aigus, et ce que la courbe crée d'harmoniques au-delà de la fréquence de calcul est retiré avant
// d'être échantillonné (50 dB de moins à 20 kHz, davantage en dessous). L'excès ainsi lissé vaut pour
// l'instant n − 1 : il a un échantillon de retard, dont chaque noyau tient compte.
#pragma once

#include <cmath>

namespace atelier::voix::filtres {

// Une courbe, par ce qu'elle retire : e, sa pente, sa primitive (paire) et la primitive de celle-ci
// (impaire).
struct Courbe {
    static double e(double v) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(v);
        if (a <= 1) return 0;
        if (a < 2) return std::copysign(0.5 * (a - 1) * (a - 1), v);
        return std::copysign(a - 1.5, v);
    }
    static double pente(double v) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(v);
        return a <= 1 ? 0 : (a < 2 ? a - 1 : 1);
    }
    static double p1(double v) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(v);
        if (a <= 1) return 0;
        if (a < 2) return (a - 1) * (a - 1) * (a - 1) * (1.0 / 6);
        return 1.0 / 6 + 0.5 * (a - 2) * (a - 1);
    }
    static double p2(double v) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(v);
        if (a <= 1) return 0;
        const double b = a - 1;
        if (a < 2) return std::copysign(b * b * b * b * (1.0 / 24), v);
        const double c = a - 2;
        return std::copysign(1.0 / 24 + c * (1.0 / 6) + c * c * 0.25 + c * c * c * (1.0 / 6), v);
    }
    // Sous ce niveau, elle ne retire rien.
    static constexpr double DROIT = 1;
};

// La saturation de la DS (rendu.itcm.arm.c, « filtrer ») : y borné à ±1, puis 1,5 y − 0,5 y³. On
// l'écrit 1,5 y − e(y) : e vaut 0,5 y³ jusqu'à 1, puis 1,5 |y| − 1. Elle n'a pas de part droite.
struct CourbeDs {
    static double e(double y) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(y);
        return a <= 1 ? 0.5 * y * y * y : std::copysign(1.5 * a - 1, y);
    }
    static double pente(double y) noexcept [[clang::nonblocking]] { return std::fabs(y) <= 1 ? 1.5 * y * y : 1.5; }
    static double p1(double y) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(y);
        return a <= 1 ? 0.125 * y * y * y * y : 0.125 + 0.75 * (a * a - 1) - (a - 1);
    }
    static double p2(double y) noexcept [[clang::nonblocking]] {
        const double a = std::fabs(y);
        if (a <= 1) return 0.025 * y * y * y * y * y;
        const double b = a - 1;
        return std::copysign(0.025 + 0.125 * b + 0.25 * (a * a * a - 1) - 0.75 * b - 0.5 * b * b, y);
    }
    static constexpr double DROIT = 0;
};

// L'excès le long d'un segment, de a à b, pesé de deux façons : « debut » pèse le début du segment
// (de 1 à 0), « fin » pèse sa fin (de 0 à 1). Leur somme est la moyenne simple. « pente » : celle de
// « debut » par rapport à b, pour résoudre une boucle.
struct Segment {
    double debut, fin, pente;
};
template <class C>
inline Segment exces_segment(double a, double b) noexcept [[clang::nonblocking]] {
    const double d = b - a;
    // Deux points trop proches : les différences de primitives perdraient leurs chiffres. Le début de la
    // série suffit.
    if (std::fabs(d) < 1e-3 * (1 + std::fabs(a))) {
        const double e = C::e(a), p = C::pente(0.5 * (a + b));
        return {0.5 * e + p * d * (1.0 / 6), 0.5 * e + p * d * (1.0 / 3), p * (1.0 / 6)};
    }
    const double pa = C::p1(a);
    const double moyenne = (C::p1(b) - pa) / d;
    const double debut = (C::p2(b) - C::p2(a) - d * pa) / (d * d);
    return {debut, moyenne - debut, (moyenne - 2 * debut) / d};
}

// L'excès lissé en triangle autour de l'échantillon d'avant, pour un signal qui passe sans boucle :
// « v » est l'échantillon de maintenant, « avant » celui d'avant, « queue » ce que le segment précédent
// a laissé (à garder d'un appel à l'autre, nul au départ).
template <class C>
inline double exces_lisse(double& queue, double avant, double v) noexcept [[clang::nonblocking]] {
    if (queue == 0 && std::fabs(avant) <= C::DROIT && std::fabs(v) <= C::DROIT) return 0;
    const Segment s = exces_segment<C>(avant, v);
    const double e = queue + s.debut;
    queue = s.fin;
    return e;
}

}  // namespace atelier::voix::filtres
