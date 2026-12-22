// TakoTakt Atelier : ce que partagent les couches d'un fût. Un sinus rapide, un carré sans repliement,
// monter à la fréquence haute et en revenir d'un seul canal.
#pragma once

#include <array>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <vector>

#include "noyau/bloc.h"
#include "noyau/surech.h"

namespace atelier::batterie {

// sin(2π x), x en tours, quel qu'il soit : juste à 1e-9 près (−180 dB).
inline double sinus_tours(double x) noexcept {
    x -= std::floor(x + 0.5);                       // de −0,5 à 0,5
    if (x > 0.25) x = 0.5 - x;
    else if (x < -0.25) x = -0.5 - x;
    const double a = 6.283185307179586 * x, b = a * a;
    return a * (1 + b * (-1.0 / 6 + b * (1.0 / 120 + b * (-1.0 / 5040 + b * (1.0 / 362880 + b * (-1.0 / 39916800 + b * (1.0 / 6227020800.0)))))));
}

// Un carré de −1 à 1 ; « p » de 0 à 1, « pas » : ce dont elle avance. Ses deux bords sont arrondis sur un
// échantillon de chaque côté (PolyBLEP) : à la fréquence haute, rien d'audible ne se replie.
inline double carre(double p, double pas) noexcept {
    auto bord = [pas](double t) {
        if (t < pas) {
            const double u = t / pas;
            return u + u - u * u - 1;
        }
        if (t > 1 - pas) {
            const double u = (t - 1) / pas;
            return u * u + u + u + 1;
        }
        return 0.0;
    };
    const double q = p < 0.5 ? p + 0.5 : p - 0.5;
    return (p < 0.5 ? 1.0 : -1.0) + bord(p) - bord(q);
}

// Un triangle de −1 à 1, qui part de zéro en montant ; ses deux pointes sont arrondies de même (PolyBLAMP).
inline double triangle(double p, double pas) noexcept {
    auto pointe = [pas](double t) {
        if (t < pas) {
            const double u = 1 - t / pas;
            return u * u * u * pas * (4.0 / 3);
        }
        if (t > 1 - pas) {
            const double u = 1 + (t - 1) / pas;
            return u * u * u * pas * (4.0 / 3);
        }
        return 0.0;
    };
    const double t = p < 0.75 ? p : p - 1;          // de −0,25 à 0,75
    const double haut = p >= 0.25 ? p - 0.25 : p + 0.75, bas = p >= 0.75 ? p - 0.75 : p + 0.25;
    return (t < 0.25 ? 4 * t : 2 - 4 * t) - pointe(haut) + pointe(bas);
}

// Un canal, de la fréquence de la carte à la fréquence haute.
class Montee {
public:
    void preparer(const std::vector<DemiBande>& cascade, int trames_max) {
        etages_.clear();
        int n = trames_max, somme = 0, poids = 1;
        for (const DemiBande& f : cascade) {
            somme += poids * f.c;
            poids *= 2;
        }
        retard_ = somme / poids;
        for (std::size_t e = cascade.size(); e-- > 0;) {
            etages_.emplace_back().preparer(cascade[e], n);
            n *= 2;
        }
    }
    int retard() const noexcept [[clang::nonblocking]] { return retard_; }      // en trames de la carte
    void vider() noexcept [[clang::nonblocking]] {
        for (EtageHaut& e : etages_) e.vider();
    }
    void passer(const double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]] {
        double brouillon[HAUT_MAX];
        const double* de = entrees;
        const std::size_t nb = etages_.size();
        for (std::size_t e = 0; e < nb; e++) {
            // Un étage n'écrit pas là où il lit : tour à tour, pour finir dans la sortie.
            double* vers = (nb - 1 - e) % 2 == 0 ? sorties : brouillon;
            etages_[e].passer(de, n, vers);
            de = vers;
            n *= 2;
        }
    }

private:
    std::vector<EtageHaut> etages_;
    int retard_ = 0;
};

// Un canal, de la fréquence haute à celle de la carte. L'entrée est abîmée.
class Retour {
public:
    void preparer(const std::vector<DemiBande>& cascade, int trames_max) {
        etages_.clear();
        facteur_ = 1;
        for (std::size_t e = 0; e < cascade.size(); e++) facteur_ *= 2;
        int n = trames_max * facteur_;
        for (const DemiBande& f : cascade) {
            etages_.emplace_back().preparer(f, n);
            n /= 2;
        }
    }
    void vider() noexcept [[clang::nonblocking]] {
        for (EtageBas& e : etages_) e.vider();
    }
    void passer(double* entrees, int n, double* sorties) noexcept [[clang::nonblocking]] {
        int k = n * facteur_;
        const std::size_t nb = etages_.size();
        for (std::size_t e = 0; e < nb; e++) {
            etages_[e].passer(entrees, k, e + 1 == nb ? sorties : entrees);
            k /= 2;
        }
    }

private:
    std::vector<EtageBas> etages_;
    int facteur_ = 1;
};

}  // namespace atelier::batterie
