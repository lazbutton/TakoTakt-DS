// TakoTakt Atelier : ce qui mène le mouvement. L'horloge d'un effet (en Hz, ou calée sur le tempo), les
// formes qu'elle parcourt, et de quoi changer d'avis sans clic.
#pragma once

#include <algorithm>
#include <cmath>
#include <iterator>
#include <numbers>

#include "effets/couleur/filtres.h"
#include "noyau/bloc.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::mouvement {

// Un cycle de chaque division, en noires : les mêmes que celles des LFO d'une voix.
inline constexpr double CYCLES[] = {32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 4.0 / 3, 2.0 / 3, 1.0 / 3, 1.0 / 6, 1.5, 0.75, 0.375, 64, 1.25, 1.75};

inline double fraction(double x) noexcept [[clang::nonblocking]] { return x - std::floor(x); }

// Où en est le mouvement, en cycles, tours entiers compris. Calée pendant la lecture, elle relit la place
// du morceau à chaque lot et ne compte rien elle-même : elle ne peut pas dériver.
class Horloge {
public:
    void preparer(double frequence) noexcept {
        inv_ = 1 / frequence;
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] {
        phase_ = 0;
        neuve_ = true;
    }
    // Écrit la place de chaque trame du lot. Vrai : elle a sauté en arrivant (la lecture part ou se déplace, une
    // autre division, la bascule) ; ce qui en dépend doit alors rejoindre sa nouvelle valeur.
    bool avancer(const Lot& lot, int n_vitesse, int n_synchro, int n_division, double* x) noexcept [[clang::nonblocking]] {
        const Contexte& c = *lot.ctx;
        const int n = lot.n;
        bool saute = false;
        if (lot.r[n_synchro][0] >= 0.5) {
            const double cycle = CYCLES[std::clamp(static_cast<int>(lot.r[n_division][0]), 0, static_cast<int>(std::size(CYCLES)) - 1)];
            const double pas = c.tempo * inv_ / (60 * cycle);
            const double debut = c.lecture ? c.noires / cycle : phase_;
            const double ecart = debut - phase_;
            saute = !neuve_ && std::fabs(ecart - std::round(ecart)) > 1e-3;
            for (int i = 0; i < n; i++) {
                x[i] = debut + i * pas;
                pas_[i] = pas;
            }
            phase_ = debut + n * pas;
        } else {
            for (int i = 0; i < n; i++) {
                x[i] = phase_;
                pas_[i] = lot.r[n_vitesse][i] * inv_;
                phase_ += pas_[i];
            }
        }
        neuve_ = false;
        return saute;
    }
    // Ce qu'elle fait de chemin par trame, en cycles, à cette trame du dernier lot.
    double pas(int i) const noexcept [[clang::nonblocking]] { return pas_[i]; }

private:
    double inv_ = 1.0 / 48000, phase_ = 0;
    double pas_[LOT_MAX] = {};
    bool neuve_ = true;
};

// Un réglage qui ne va pas plus vite que « pas » par trame. Deux emplois :
//   - un retard : tourner le bouton fait glisser la hauteur, comme une bande qu'on freine, au lieu de la faire
//     sauter ;
//   - un volume, une part : la table les mène déjà en 10 ms, mais un pas qui verrouille un réglage le fait sauter.
//     À une course en 4 ms (pas_de), le glissement de la table passe intact, et le saut ne claque pas.
class Pente {
public:
    void vider() noexcept [[clang::nonblocking]] { neuve_ = true; }
    double vers(double cible, double pas) noexcept [[clang::nonblocking]] {
        v_ = neuve_ ? cible : v_ + std::clamp(cible - v_, -pas, pas);
        neuve_ = false;
        return v_;
    }

private:
    double v_ = 0;
    bool neuve_ = true;
};

inline double pas_de(double frequence, double course_entiere = 1) noexcept { return course_entiere / (0.004 * frequence); }

// Une valeur qui saute sans que sa forme l'ait voulu : elle part d'où elle était et rejoint la nouvelle.
class Rattrapage {
public:
    void preparer(double trames) noexcept { duree_ = std::max(1, static_cast<int>(trames)); }
    void vider() noexcept [[clang::nonblocking]] {
        neuf_ = true;
        reste_ = 0;
    }
    double passer(double v, bool saute) noexcept [[clang::nonblocking]] {
        if (saute && !neuf_) {
            ecart_ = derniere_ - v;
            reste_ = duree_;
        }
        neuf_ = false;
        if (reste_ > 0) v += ecart_ * modulation::doux(static_cast<double>(reste_--) / duree_);
        derniere_ = v;
        return v;
    }

private:
    int duree_ = 1, reste_ = 0;
    double ecart_ = 0, derniere_ = 0;
    bool neuf_ = true;
};

// La montée : de rien à toute la profondeur, chaque fois que le son revient après un silence.
class Montee {
public:
    void preparer(double frequence) noexcept {
        frequence_ = frequence;
        attend_ = static_cast<int>(SILENCE_S * frequence);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] {
        calme_ = attend_;
        t_ = 0;
    }
    // « niveau » : la valeur absolue du son à cette trame.
    double avancer(double niveau, double montee_ms) noexcept [[clang::nonblocking]] {
        if (niveau > SEUIL) {
            if (calme_ >= attend_) t_ = 0;
            calme_ = 0;
        } else if (calme_ < attend_) {
            calme_++;
        }
        if (montee_ms < 1) {
            // Sans montée, toute la profondeur, tout de suite ; un réglage qu'on y ramène la rejoint en 5 ms.
            t_ = calme_ >= attend_ || t_ <= 0 ? 1 : std::min(1.0, t_ + 1 / (0.005 * frequence_));
        } else if (t_ < 1 && calme_ < attend_) {
            t_ = std::min(1.0, t_ + 1000 / (std::max(5.0, montee_ms) * frequence_));
        }
        return t_ >= 1 ? 1 : modulation::doux(t_);
    }

private:
    static constexpr double SEUIL = 3e-4;           // −70 dB
    static constexpr double SILENCE_S = 0.05;
    double frequence_ = 48000, t_ = 0;
    int attend_ = 2400, calme_ = 2400;
};

// ---- Les formes du Trémolo et du Vibrato, de −1 à 1. Elles partent comme celles des LFO d'une voix.
enum Forme { SINUS, TRIANGLE, CARRE, SCIE, DESCENTE, FORMES };

// La scie 2p − 1 et ses primitives de moyenne nulle (les polynômes de Bernoulli) : ordre 0 à 4.
inline double scie(int ordre, double x) noexcept [[clang::nonblocking]] {
    const double p = fraction(x);
    switch (ordre) {
        case 0: return 2 * p - 1;
        case 1: return p * (p - 1) + 1.0 / 6;
        case 2: return p * (p * (2 * p - 3) + 1) * (1.0 / 6);
        case 3: return (p * p * (p * (p - 2) + 1) - 1.0 / 30) * (1.0 / 12);
        default: return p * (p * p * (p * (p - 2.5) + 5.0 / 3) - 1.0 / 6) * (1.0 / 60);
    }
}
// Une forme (ordre 0) ou une de ses primitives. Toutes sont faites de la scie : le carré est la différence de
// deux scies, le triangle la primitive d'un carré.
inline double primitive(int forme, int ordre, double x) noexcept [[clang::nonblocking]] {
    switch (forme) {
        case TRIANGLE: return 4 * (scie(ordre + 1, x + 0.75) - scie(ordre + 1, x + 0.25));
        case CARRE: return scie(ordre, x + 0.5) - scie(ordre, x);
        case SCIE: return scie(ordre, x);
        default: return -scie(ordre, x);
    }
}

// Une forme arrondie : sa moyenne sous un triangle de « w » cycles de chaque côté, écrite exactement avec sa
// seconde primitive. Ses sauts deviennent des S, ses angles des courbes, et elle va toujours de −1 à 1.
inline constexpr double ARRONDI_MIN = 1e-3, ARRONDI_MAX = 0.25;
inline double arrondi_de(double lissage) noexcept [[clang::nonblocking]] { return ARRONDI_MIN + (ARRONDI_MAX - ARRONDI_MIN) * 0.01 * lissage; }
// Ce qui lui rend toute sa course.
inline double plein(int forme, double w) noexcept [[clang::nonblocking]] {
    return forme == TRIANGLE ? 1 / (1 - 4.0 / 3 * w) : (forme == SCIE || forme == DESCENTE ? 1 / ((1 - w) * (1 - w)) : 1);
}
// « ordre » 0 : la forme ; 1 : sa primitive (le retard dont elle est la hauteur).
inline double onde(int forme, int ordre, double x, double w) noexcept [[clang::nonblocking]] {
    if (forme == SINUS) return ordre == 0 ? modulation::sinus_tour(fraction(x)) : -modulation::sinus_tour(fraction(x + 0.25)) * (0.5 / std::numbers::pi);
    const int k = ordre + 2;
    return plein(forme, w) * (primitive(forme, k, x + w) - 2 * primitive(forme, k, x) + primitive(forme, k, x - w)) / (w * w);
}
// Le plus loin que va la primitive.
inline double course(int forme, double w) noexcept [[clang::nonblocking]] {
    constexpr double AU_PLUS[FORMES] = {0.5 / std::numbers::pi, 0.125, 0.25, 1.0 / 6, 1.0 / 6};
    return AU_PLUS[forme] * plein(forme, w);
}
inline int forme_de(double v) noexcept [[clang::nonblocking]] { return std::clamp(static_cast<int>(v), 0, FORMES - 1); }

}  // namespace atelier::effets::mouvement
