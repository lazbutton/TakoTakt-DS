// TakoTakt Atelier : l'anneau du son, entre le fil qui calcule et le rappel de la carte.
//
// Un seul fil écrit, un seul lit, et aucun n'attend l'autre : chacun n'avance que son propre compte,
// en trames depuis le départ. Du stéréo, en 64 bits.
#pragma once

#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace atelier::materiel {

class Anneau {
public:
    // « trames » : sa place, une puissance de 2.
    explicit Anneau(std::size_t trames) : masque_(trames - 1), son_(trames * 2) {}

    std::size_t place() const noexcept [[clang::nonblocking]] { return masque_ + 1; }
    std::uint64_t ecrites() const noexcept [[clang::nonblocking]] { return ecrites_.load(std::memory_order_acquire); }
    std::uint64_t lues() const noexcept [[clang::nonblocking]] { return lues_.load(std::memory_order_acquire); }
    // Les trames qui attendent d'être lues.
    std::size_t attente() const noexcept [[clang::nonblocking]] {
        std::uint64_t l = lues();       // d'abord : l'écriture a pu avancer depuis, jamais reculer
        return static_cast<std::size_t>(ecrites() - l);
    }

    // Celui qui écrit. Rend les trames prises : moins que n si l'anneau est plein.
    std::size_t ecrire(const double* gauche, const double* droite, std::size_t n) noexcept [[clang::nonblocking]] {
        const std::uint64_t e = ecrites_.load(std::memory_order_relaxed);
        const std::size_t libres = place() - static_cast<std::size_t>(e - lues_.load(std::memory_order_acquire));
        n = std::min(n, libres);
        for (std::size_t i = 0; i < n; i++) {
            double* t = &son_[((static_cast<std::size_t>(e) + i) & masque_) * 2];
            t[0] = gauche[i];
            t[1] = droite[i];
        }
        ecrites_.store(e + n, std::memory_order_release);
        return n;
    }

    // Celui qui lit : des trames entrelacées. Rend celles qu'il a trouvées.
    std::size_t lire(double* sortie, std::size_t n) noexcept [[clang::nonblocking]] {
        const std::uint64_t l = lues_.load(std::memory_order_relaxed);
        n = std::min(n, static_cast<std::size_t>(ecrites_.load(std::memory_order_acquire) - l));
        for (std::size_t i = 0; i < n; i++) {
            const double* t = &son_[((static_cast<std::size_t>(l) + i) & masque_) * 2];
            sortie[2 * i] = t[0];
            sortie[2 * i + 1] = t[1];
        }
        lues_.store(l + n, std::memory_order_release);
        return n;
    }

private:
    std::size_t masque_;
    std::vector<double> son_;
    // Chacun sur sa ligne de cache : les deux fils ne se gênent pas.
    alignas(128) std::atomic<std::uint64_t> ecrites_{0};
    alignas(128) std::atomic<std::uint64_t> lues_{0};
};

}  // namespace atelier::materiel
