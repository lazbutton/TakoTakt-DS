// TakoTakt Atelier : le volet de la porte et de la pompe. Il s'ouvre quand on l'appelle, tient un peu
// quand on ne l'appelle plus, puis se referme : une ouverture de 0 à 1, sans angle.
//
//   - il s'ouvre en « attaque » et se ferme en « relâche » : tout le chemin, dans le temps réglé (à une
//     trame près) ;
//   - il part et arrive à plat (un demi-cosinus) : même en 0,1 ms, le volume ne saute pas ;
//   - rappelé en pleine fermeture, il repart d'où il est, en « attaque » ;
//   - « forme » penche la fermeture : à 1 elle est symétrique ; au-dessous, elle va vite puis s'attarde ;
//     au-dessus, elle attend puis se presse. La moitié du chemin est faite à forme / (1 + forme) du temps.
#pragma once

#include <cmath>
#include <numbers>

namespace atelier::effets::dynamique {

class Volet {
public:
    void vider() noexcept [[clang::nonblocking]] {
        ou_ = depart_ = 0;
        temps_ = 1;
        tenue_ = 0;
        monte_ = false;
    }

    // Une trame de plus. Les durées en trames. Rend l'ouverture, de 0 à 1.
    double avancer(bool appel, double attaque, double tient, double relache, double forme) noexcept [[clang::nonblocking]] {
        if (appel) {
            tenue_ = tient;
            if (!monte_) partir(true);
        } else if (monte_) {
            if (tenue_ >= 1) tenue_ -= 1;
            else partir(false);
        }
        if (temps_ >= 1) return ou_;
        temps_ += 1 / std::fmax(1.0, monte_ ? attaque : relache);
        if (temps_ >= 1 - 1e-9) {
            temps_ = 1;
            ou_ = monte_ ? 1 : 0;       // exactement : ouverte, la porte rend le son au bit près
            return ou_;
        }
        const double x = monte_ ? temps_ : temps_ / (temps_ + forme * (1 - temps_));
        const double s = 0.5 - 0.5 * std::cos(std::numbers::pi * x);
        ou_ = depart_ + s * ((monte_ ? 1 : 0) - depart_);
        return ou_;
    }

    // Ouvert, en train de s'ouvrir, ou tenu : pas encore reparti vers la fermeture. C'est lui, et non le
    // dernier niveau lu, qui dit lequel des deux seuils d'une hystérésis vaut : un creux pendant la tenue ne
    // ferme rien.
    bool ouvert() const noexcept [[clang::nonblocking]] { return monte_; }

private:
    void partir(bool monte) noexcept [[clang::nonblocking]] {
        monte_ = monte;
        depart_ = ou_;
        temps_ = 0;
    }

    double ou_ = 0, depart_ = 0;
    double temps_ = 1;          // de 0 à 1 dans le mouvement en cours ; 1 : arrivé
    double tenue_ = 0;          // trames
    bool monte_ = false;        // ouvert, ou en train de s'ouvrir
};

}  // namespace atelier::effets::dynamique
