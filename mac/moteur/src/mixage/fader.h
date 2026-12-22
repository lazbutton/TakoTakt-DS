// TakoTakt Atelier : le bout d'une tranche. Le volume, le pano, la largeur, le muet et l'écoute seule,
// les envois vers les deux retours, et ses niveaux. C'est le squelette du mixage : S19 l'achève (les
// lois définitives, la compensation des retards, l'intensité, le spectre).
//
// Tout y est sans clic : le volume et le pano arrivent lissés par la table, le muet et l'écoute seule
// montent et descendent en 5 ms.
#pragma once

#include <cstdint>

#include "noyau/bloc.h"

namespace atelier::mixage {

// Des niveaux qui s'accumulent, sur l'échelle de −1 à 1 : la crête et la somme des carrés de chaque côté.
struct Niveaux {
    double crete[2] = {0, 0};
    double energie[2] = {0, 0};
    std::uint64_t trames = 0;
};

// Où part ce que la tranche envoie : n valeurs de chaque côté, auxquelles elle ajoute. Nul : nulle part.
struct Envois {
    double* echo[2] = {nullptr, nullptr};
    double* reverbe[2] = {nullptr, nullptr};
};

class Fader {
public:
    Fader();
    void preparer(const Contexte& ctx);
    // Traite sur place lot.n trames. « entendue » : ni coupée, ni mise à l'écart par une écoute seule.
    void traiter(const Lot& lot, bool entendue, double* gauche, double* droite, const Envois& envois) noexcept [[clang::nonblocking]];
    // Ses niveaux depuis la dernière fois, remis à zéro.
    Niveaux relever() noexcept [[clang::nonblocking]];
    bool muette() const noexcept [[clang::nonblocking]] { return ouverte_ <= 0; }

private:
    int p_volume_, p_pano_, p_largeur_, p_echo_, p_reverbe_;
    double ouverte_ = 1, pas_ = 0;
    double db_ = 1e9, gain_ = 1;
    Niveaux niveaux_;
};

}  // namespace atelier::mixage
