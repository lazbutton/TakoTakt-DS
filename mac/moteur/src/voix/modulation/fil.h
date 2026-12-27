// TakoTakt Atelier : ce qu'un fil fait de sa source, valeur par valeur : le sens, la courbe, le
// décalage, la quantité. Ce qui demande autre chose que cette valeur (le « via », les bornes, le lissage)
// est dans modulation/mener.h, qui mène les fils d'une voix.
#pragma once

#include <cmath>

#include "noyau/grille.h"

namespace atelier::modulation {

enum class CourbeFil : int { droite = 0, expo = 1, log = 2 };       // fil.courbe
enum class SensFil : int { haut = 0, autour = 1 };                  // fil.sens

// Expo : lente puis rapide (le cube) ; Log : rapide puis lente (son miroir). De −1 à 1, pareilles des deux
// côtés de zéro : un LFO « Autour » garde son milieu.
inline double courber(CourbeFil courbe, double x) noexcept [[clang::nonblocking]] {
    if (courbe == CourbeFil::expo) return x * x * x;
    if (courbe == CourbeFil::log) {
        const double y = 1 - std::fabs(x);
        return std::copysign(1 - y * y * y, x);
    }
    return x;
}

// La source telle que la prend le fil, avant sa quantité.
//   sens « Haut » : elle pousse le réglage dans un seul sens, de 0 à 1 ;
//   sens « Autour » : elle le fait aller de part et d'autre de sa valeur, de −1 à 1.
inline double prendre(CourbeFil courbe, SensFil sens, bool deux_signes, double valeur) noexcept [[clang::nonblocking]] {
    double s = valeur;
    if (sens == SensFil::haut && deux_signes) s = 0.5 * (valeur + 1);
    else if (sens == SensFil::autour && !deux_signes) s = 2 * valeur - 1;
    return courber(courbe, s);
}

// La part de la course du réglage (de −1 à 1, plus le décalage) que ce fil ajoute, pour cette valeur de sa source.
inline double doser(const ReglagesFil& fil, std::uint8_t source, double valeur) noexcept [[clang::nonblocking]] {
    return 0.01 * fil.quantite *
           (prendre(static_cast<CourbeFil>(fil.courbe), static_cast<SensFil>(fil.sens), bipolaire(source), valeur) + 0.01 * fil.decalage);
}

// La source que nomme fil.via, et qui multiplie la quantité ; reg::source::aucune : le fil n'en a pas.
constexpr std::uint8_t source_via(int via) noexcept [[clang::nonblocking]] {
    if (via >= 1 && via <= 8) return static_cast<std::uint8_t>(reg::source::macro1 + via - 1);
    if (via == 9) return reg::source::velocite;
    if (via == 10) return reg::source::molette;
    if (via == 11) return reg::source::toucher;
    return reg::source::aucune;
}

}  // namespace atelier::modulation
