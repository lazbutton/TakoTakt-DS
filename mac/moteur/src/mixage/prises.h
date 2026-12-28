// TakoTakt Atelier : ce que le fil du son laisse prendre à l'écran, sans jamais l'attendre.
//
// Une prise est un tampon qui tourne : le fil du son y écrit, celui des messages y lit ce qui s'est joué il y a
// un instant (le retard de la carte). Le tampon est bien plus long que ce qu'on y lit : ce qui se lit ne
// s'écrit pas au même moment. Rien ne s'y écrit tant que l'écran ne l'a pas demandé.
#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>

#include "noyau/bloc.h"

namespace atelier::mixage {

template <int CANAUX>
class Prise {
public:
    static constexpr std::size_t TAILLE = 1 << 15;     // 0,34 s à 96 kHz

    Prise() : t_(std::make_unique<std::atomic<float>[]>(TAILLE * CANAUX)) {}

    // Le fil du son : n trames de chaque canal, à partir de cette trame. Un trou (personne n'écoutait) se vide.
    void ecrire(std::uint64_t trame, const double* const* canaux, int n) noexcept [[clang::nonblocking]] {
        const std::uint64_t fin = fin_.load(std::memory_order_relaxed);
        if (trame != fin) debut_.store(trame, std::memory_order_relaxed);
        for (int i = 0; i < n; i++) {
            const std::size_t p = ((static_cast<std::size_t>(trame) + static_cast<std::size_t>(i)) & (TAILLE - 1)) * CANAUX;
            for (int c = 0; c < CANAUX; c++) t_[p + static_cast<std::size_t>(c)].store(static_cast<float>(canaux[c][i]), std::memory_order_relaxed);
        }
        fin_.store(trame + static_cast<std::uint64_t>(n), std::memory_order_release);
    }

    // Un autre fil : les n trames (la moitié du tampon au plus) qui finissent à « fin », entrelacées. Faux :
    // elles n'y sont pas.
    bool lire(std::uint64_t fin, float* sortie, std::size_t n) const {
        const std::uint64_t ecrites = fin_.load(std::memory_order_acquire), debut = debut_.load(std::memory_order_relaxed);
        if (n > TAILLE / 2 || fin > ecrites || fin < debut + n || fin + TAILLE / 2 < ecrites + n) return false;
        for (std::size_t i = 0; i < n; i++) {
            const std::size_t p = ((static_cast<std::size_t>(fin) - n + i) & (TAILLE - 1)) * CANAUX;
            for (std::size_t c = 0; c < CANAUX; c++) sortie[i * CANAUX + c] = t_[p + c].load(std::memory_order_relaxed);
        }
        return true;
    }
    std::uint64_t fin() const { return fin_.load(std::memory_order_acquire); }

private:
    std::unique_ptr<std::atomic<float>[]> t_;
    std::atomic<std::uint64_t> debut_{0}, fin_{0};
};

// Les étages du fil d'une piste, dans l'ordre d'adresses.json, moins le premier : les oscillateurs s'ajoutent
// directement à leur mélange, leur son d'avant n'existe nulle part.
enum Etage : int { ETAGE_MELANGE, ETAGE_FILTRES, ETAGE_AMPLI, ETAGE_EFFETS, ETAGE_SORTIE, NB_ETAGES };

using PriseSpectre = Prise<2>;
using PriseSondes = Prise<NB_ETAGES>;
// Une tranche de chaque côté de ses effets, avant son fader : gauche et droite en y entrant, puis en en sortant (S640).
using PriseEffets = Prise<4>;

}  // namespace atelier::mixage
