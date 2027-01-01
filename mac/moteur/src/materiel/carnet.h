// TakoTakt Atelier : un carnet, entre un fil du son qui y note et un autre fil qui relit les dernières lignes.
//
// Un seul écrit, et il n'attend personne : il tourne, les plus vieilles lignes se perdent. Qui relit en prend une copie ; celles
// que l'écriture a rattrapées pendant ce temps ne sont pas rendues. Une ligne est faite de mots de 64 bits.
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace atelier::materiel {

template <std::size_t MOTS, std::size_t LIGNES>
class Carnet {
public:
    using Ligne = std::array<std::uint64_t, MOTS>;

    // Hors du fil du son, quand personne n'y écrit.
    void vider() noexcept { notees_.store(0, std::memory_order_relaxed); }

    void noter(const Ligne& l) noexcept [[clang::nonblocking]] {
        const std::uint64_t n = notees_.load(std::memory_order_relaxed);
        // D'abord le compte de ce qui s'écrase : qui relit le verra s'il a lu un des mots neufs.
        entamees_.store(n + 1, std::memory_order_relaxed);
        std::atomic_thread_fence(std::memory_order_release);
        for (std::size_t m = 0; m < MOTS; m++) mots_[static_cast<std::size_t>(n % LIGNES)][m].store(l[m], std::memory_order_relaxed);
        notees_.store(n + 1, std::memory_order_release);
    }

    // Combien y ont été notées depuis le début.
    std::uint64_t notees() const noexcept [[clang::nonblocking]] { return notees_.load(std::memory_order_acquire); }

    // Les « combien » dernières, de la plus vieille à la plus jeune.
    std::vector<Ligne> relire(std::size_t combien = LIGNES) const {
        const std::uint64_t n = notees();
        const std::uint64_t de = n - std::min<std::uint64_t>({n, combien, LIGNES});
        std::vector<Ligne> v;
        v.reserve(static_cast<std::size_t>(n - de));
        for (std::uint64_t k = de; k < n; k++) {
            Ligne l;
            for (std::size_t m = 0; m < MOTS; m++) l[m] = mots_[static_cast<std::size_t>(k % LIGNES)][m].load(std::memory_order_relaxed);
            v.push_back(l);
        }
        std::atomic_thread_fence(std::memory_order_acquire);
        const std::uint64_t entamees = entamees_.load(std::memory_order_relaxed);
        const std::uint64_t premiere = entamees > LIGNES ? entamees - LIGNES : 0;
        if (premiere > de) v.erase(v.begin(), v.begin() + static_cast<std::ptrdiff_t>(std::min(premiere, n) - de));
        return v;
    }

private:
    std::array<std::array<std::atomic<std::uint64_t>, MOTS>, LIGNES> mots_{};
    std::atomic<std::uint64_t> notees_{0}, entamees_{0};
};

}  // namespace atelier::materiel
