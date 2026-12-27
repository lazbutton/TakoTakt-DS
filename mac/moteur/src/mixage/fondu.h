// TakoTakt Atelier : la forme d'un fondu court. En ligne droite, un fondu de 5 ms fait un angle à chaque bout :
// sous un son grave tenu, il s'entend au-dessus de 3,5 kHz, à −70 ou −85 dB. En S, sans angle, sous −95.
#pragma once

#include <algorithm>

namespace atelier::mixage {

// De 0 à 1, pour une avance de 0 à 1 ; plat aux deux bouts, et juste au bit près à 0 et à 1.
constexpr double doux(double avance) noexcept { return avance * avance * (3 - 2 * avance); }

// Un son qu'on laisse passer ou qu'on tait, en 5 ms. Ouverte, elle n'y touche pas : il passe au bit près. La première
// fois qu'on lui dit où aller, elle y est déjà : un projet qui s'ouvre avec un retour coupé n'en laisse rien passer.
class Porte {
public:
    void preparer(double frequence) noexcept {
        pas_ = 1.0 / (0.005 * frequence);
        neuve_ = true;
    }
    void viser(bool ouverte) noexcept [[clang::nonblocking]] {
        vise_ = ouverte;
        if (neuve_) avance_ = ouverte ? 1 : 0;
        neuve_ = false;
    }
    // Grande ouverte : rien à faire. Sinon, le gain de la trame qui vient.
    bool ouverte() const noexcept [[clang::nonblocking]] { return vise_ && avance_ >= 1; }
    double suivant() noexcept [[clang::nonblocking]] {
        avance_ = vise_ ? std::min(1.0, avance_ + pas_) : std::max(0.0, avance_ - pas_);
        return doux(avance_);
    }
    void passer(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] {
        if (ouverte()) return;
        for (int i = 0; i < n; i++) {
            const double k = suivant();
            gauche[i] *= k;
            droite[i] *= k;
        }
    }

private:
    double avance_ = 1, pas_ = 1;
    bool vise_ = true, neuve_ = true;
};

}  // namespace atelier::mixage
