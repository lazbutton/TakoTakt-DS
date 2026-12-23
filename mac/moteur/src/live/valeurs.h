// TakoTakt Atelier : les réglages d'un effet du live. Ses effets sont hors des emplacements du projet : leurs réglages ne
// viennent ni du registre des pistes ni de la table d'une tranche, mais de la seule dose du geste. Tous partent de leur
// valeur par défaut ; ceux que la dose mène vont d'un lot à l'autre en ligne droite.
#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <memory>

#include "noyau/bloc.h"
#include "noyau/ports.h"
#include "registre_gen.h"

namespace atelier::live {

class Valeurs {
public:
    // « sorte » : le code du module de l'effet. Hors du fil du son.
    explicit Valeurs(std::uint8_t sorte) : v_(std::make_unique<double[]>(static_cast<std::size_t>(ports::PAR_EMPLACEMENT) * LOT_MAX)) {
        for (int n = 0; n < ports::PAR_EMPLACEMENT; n++) {
            const reg::Reglage* r = n < ports::PAR_EFFET ? reg::trouver(static_cast<std::uint16_t>(sorte * 256 + n)) : nullptr;
            vue_[n] = place(n);
            fixer(n, r != nullptr ? r->defaut : 0);
        }
        fixer(ports::ACTIF, 1);
    }

    // Un choix, une bascule, ou un réglage qui ne bouge pas.
    void fixer(int n, double v) noexcept [[clang::nonblocking]] {
        la_[n] = v;
        std::fill_n(place(n), LOT_MAX, v);
    }
    // Le réglage va à « v » pendant les trames de ce lot. « saut » : il y est déjà (le geste vient d'être pris).
    void mener(int n, double v, int trames, bool saut) noexcept [[clang::nonblocking]] {
        const double de = saut ? v : la_[n];
        double* p = place(n);
        for (int i = 0; i < trames; i++) p[i] = de + (v - de) * (i + 1) / trames;
        std::fill_n(p + trames, LOT_MAX - trames, v);       // un lot plus long peut venir sans qu'on y revienne
        la_[n] = v;
    }
    // Ce que l'effet lit : lot.r.
    const double* const* vue() const noexcept [[clang::nonblocking]] { return vue_; }

private:
    double* place(int n) const noexcept [[clang::nonblocking]] { return v_.get() + static_cast<std::ptrdiff_t>(n) * LOT_MAX; }

    std::unique_ptr<double[]> v_;
    const double* vue_[ports::PAR_EMPLACEMENT] = {};
    double la_[ports::PAR_EMPLACEMENT] = {};
};

}  // namespace atelier::live
