// TakoTakt Atelier : le son du métronome (S721). Il s'ajoute à ce qui sort, après le général : ni les niveaux, ni
// attraper, ni l'export ne le lisent. Tant qu'aucun clic ne sonne, rien ne s'ajoute.
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <numbers>
#include <vector>

#include "noyau/bloc.h"

namespace atelier {

class Clics {
public:
    // Hors du fil du son : les deux clics se calculent d'avance, leur crête à 1.
    void preparer(double frequence) {
        constexpr double HERTZ[2] = {1600, 1000}, MONTE_S = 0.0005, TOMBE_S = 0.008, DUREE_S = 0.05;
        for (std::size_t q = 0; q < 2; q++) {
            std::vector<double>& s = sons_[q];
            s.assign(static_cast<std::size_t>(DUREE_S * frequence), 0.0);
            double crete = 0;
            for (std::size_t i = 0; i < s.size(); i++) {
                // La première trame est déjà du son : le clic s'entend là où il est daté.
                const double t = static_cast<double>(i + 1) / frequence;
                s[i] = std::sin(2 * std::numbers::pi * HERTZ[q] * t) * std::exp(-t / TOMBE_S) * std::min(t / MONTE_S, 1.0) * std::min((DUREE_S - t) / MONTE_S, 1.0);
                crete = std::max(crete, std::fabs(s[i]));
            }
            for (double& x : s) x /= crete;
        }
        oublier();
    }

    void oublier() noexcept [[clang::nonblocking]] {
        lus_ = ecrits_;
        crete_ = 0;
    }

    // Un clic à cette trame de la sortie. Trop d'avance pour la file : le plus neuf se perd.
    void annoncer(std::uint64_t trame, bool premier, double crete) noexcept [[clang::nonblocking]] {
        if (crete > 0 && ecrits_ - lus_ < file_.size()) file_[ecrits_++ % file_.size()] = {trame, crete, premier};
    }

    // Ajoute au tour qui sort ce qui y sonne. Un clic qui part prend la place de celui d'avant.
    void tour(std::uint64_t trame, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < TOUR && (crete_ > 0 || lus_ != ecrits_); i++) {
            if (lus_ != ecrits_ && file_[lus_ % file_.size()].trame <= trame + static_cast<std::uint64_t>(i)) {
                const Un& u = file_[lus_++ % file_.size()];
                lequel_ = u.premier ? 0 : 1;
                crete_ = u.crete;
                ou_ = 0;
            }
            if (crete_ <= 0) continue;
            const std::vector<double>& s = sons_[lequel_];
            if (ou_ >= s.size()) {
                crete_ = 0;
                continue;
            }
            const double x = s[ou_++] * crete_;
            gauche[i] += x;
            droite[i] += x;
        }
    }

private:
    struct Un {
        std::uint64_t trame = 0;
        double crete = 0;
        bool premier = false;
    };
    std::array<std::vector<double>, 2> sons_;
    // Ceux qui attendent que le son du morceau arrive à la sortie.
    std::array<Un, 32> file_{};
    std::size_t lus_ = 0, ecrits_ = 0, ou_ = 0, lequel_ = 0;
    double crete_ = 0;
};

}  // namespace atelier
