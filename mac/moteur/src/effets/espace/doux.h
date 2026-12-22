// TakoTakt Atelier : les filtres doux des effets d'espace, ceux qui vivent dans une boucle.
//
// Un pôle (6 dB par octave), sans retard dans sa boucle : chaque tour d'un écho en perd un peu plus, comme une
// bande. Au bout de sa course (20 kHz pour un coupe-haut, 20 Hz pour un coupe-bas) le filtre se retire en
// 10 ms : la boucle redevient exacte, une répétition est la copie de ce qui est entré.
#pragma once

#include <algorithm>
#include <cmath>

#include "effets/couleur/filtres.h"

namespace atelier::effets::espace {

using couleur::Paire;
using couleur::paire;

class CoupeDouce {
public:
    enum class Sens { bas, haut };
    // « bout » : la valeur du réglage où il ne coupe plus rien.
    void preparer(double frequence, Sens sens, double bout) noexcept {
        coupure_.preparer(frequence);
        sens_ = sens;
        bout_ = bout;
        pas_ = 1 / (couleur::FONDU_CHOIX_S * frequence);
    }
    void vider() noexcept [[clang::nonblocking]] {
        p_ = {};
        present_ = 0;
        neuf_ = true;
    }
    Paire passer(Paire x, double hz) noexcept [[clang::nonblocking]] {
        const bool ouvert = sens_ == Sens::bas ? hz <= bout_ : hz >= bout_;
        if (neuf_) present_ = ouvert ? 0 : 1;
        neuf_ = false;
        if (ouvert && present_ <= 0) return x;
        // Il revient : il repart du son tel qu'il est, pas du silence.
        if (present_ <= 0) p_.s = sens_ == Sens::bas ? Paire{} : x;
        present_ = couleur::glisser(present_, ouvert ? 0 : 1, pas_);
        const Paire bas = p_.bas(x, coupure_(hz));
        return x + present_ * ((sens_ == Sens::bas ? x - bas : bas) - x);
    }
    // À la fin de chaque lot : une queue de filtre finit à zéro, pas en nombres dénormaux.
    void purger() noexcept [[clang::nonblocking]] { couleur::purger(p_.s); }

private:
    couleur::Coupure coupure_;
    couleur::UnPole p_;
    Sens sens_ = Sens::bas;
    double bout_ = 20, present_ = 0, pas_ = 0;
    bool neuf_ = true;
};

// Le garde-fou d'une boucle : rien jusqu'à ±4 (+12 dB), puis il s'arrondit vers ±8. Une boucle réglée à
// 100 % et nourrie sans fin s'y arrête, au lieu de monter sans borne ; en dessous, il ne touche à rien.
inline double garder(double x) noexcept [[clang::nonblocking]] {
    constexpr double SEUIL = 4;
    const double a = std::fabs(x);
    if (a <= SEUIL) return x;
    return std::copysign(SEUIL + SEUIL * std::tanh((a - SEUIL) / SEUIL), x);
}
inline Paire garder(Paire x) noexcept [[clang::nonblocking]] { return paire(garder(x[0]), garder(x[1])); }

// Un plateau dans une boucle : ce qui est au-dessus du pivot perd « aigus » (un gain, de 0 à 1) de plus que
// le reste, et le pivot en perd la moitié (en dB). Avec un gain par ligne proportionnel (en dB) à sa
// longueur, toutes les résonances d'un réseau s'éteignent ensemble, à chaque fréquence.
//
// Deux étages, chacun de la moitié de la perte : la forme d'un plateau change quand il devient profond (elle
// s'étale), et la perte d'une ligne longue ne serait plus, d'une fréquence à l'autre, celle d'une ligne courte
// en plus grand. À deux étages de 6 dB au plus, elle l'est à quelques centièmes près.
struct Absorbe {
    double s[2] = {};   // l'état de chaque passe-bas
    double a = 0;       // g / (1 + g), g : leur coefficient
    double aigus = 1;   // le gain d'un étage dans les aigus
    // « pivot » : tan(π f / fréquence) du pivot. « gain_aigus » : celui des deux étages ensemble.
    void regler(double pivot, double gain_aigus) noexcept [[clang::nonblocking]] {
        aigus = std::sqrt(gain_aigus);
        const double g = pivot * std::sqrt(aigus);
        a = g / (1 + g);
    }
    double passer(double x) noexcept [[clang::nonblocking]] {
        for (double& e : s) {
            const double v = (x - e) * a;
            const double bas = v + e;
            e = bas + v;
            x += (aigus - 1) * (x - bas);
        }
        return x;
    }
    void vider() noexcept [[clang::nonblocking]] { s[0] = s[1] = 0; }
    void purger() noexcept [[clang::nonblocking]] {
        s[0] = couleur::purger(s[0]);
        s[1] = couleur::purger(s[1]);
    }
};

// La part d'une perte de plus dans les aigus (de 0 dans les graves à 1 tout en haut) qu'un Absorbe fait à
// cette fréquence, tant que cette perte reste petite : u² / (1 + u²), u = tan(π f / F) / tan(π pivot / F).
inline double part_aigus(double hz, double pivot_hz, double frequence) noexcept {
    const double u = std::tan(couleur::PI * std::min(hz / frequence, 0.499)) / std::tan(couleur::PI * pivot_hz / frequence);
    return u * u / (1 + u * u);
}

}  // namespace atelier::effets::espace
