// TakoTakt Atelier : le temps que prend chaque appel de la carte, en part de la durée du son qu'elle demande. Au-dessus de
// 100 %, le son manque. Pour le banc d'un téléphone (embarque/banc.h) ; sans lui, le rappel ne regarde pas l'heure.
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

namespace atelier::materiel {

class Chrono {
public:
    // D'un autre fil que celui du son, qui peut tourner : tout repart de zéro. « tops_par_trame » : l'horloge de Mach.
    void commencer(double tops_par_trame) noexcept {
        for (auto& c : cases_) c.store(0, std::memory_order_relaxed);
        tops_.store(0, std::memory_order_relaxed);
        trames_.store(0, std::memory_order_relaxed);
        pire_.store(0, std::memory_order_relaxed);
        par_trame_.store(tops_par_trame, std::memory_order_release);
    }
    // Le fil du son : cet appel de n trames a pris tant de tops.
    void noter(std::uint64_t tops, std::size_t n) noexcept [[clang::nonblocking]] {
        const double par_trame = par_trame_.load(std::memory_order_acquire);
        if (par_trame <= 0 || n == 0) return;
        const double part = static_cast<double>(tops) / (static_cast<double>(n) * par_trame);
        cases_[static_cast<std::size_t>(std::min(100 * part, static_cast<double>(CASES)))].fetch_add(1, std::memory_order_relaxed);
        tops_.fetch_add(tops, std::memory_order_relaxed);
        trames_.fetch_add(n, std::memory_order_relaxed);
        if (part > pire_.load(std::memory_order_relaxed)) pire_.store(part, std::memory_order_relaxed);
    }

    struct Bilan {
        std::uint64_t appels = 0, trop_longs = 0;       // tous, et ceux qui ont dépassé leur durée
        double part = 0, centieme = 0, pire = 0;        // la moyenne ; ce que 99 sur 100 ne dépassent pas (au centième près) ; le pire
    };
    Bilan bilan() const noexcept {
        Bilan b;
        for (std::size_t k = 0; k < cases_.size(); k++) {
            const std::uint32_t n = cases_[k].load(std::memory_order_relaxed);
            b.appels += n;
            if (k >= 100) b.trop_longs += n;
        }
        const double duree = static_cast<double>(trames_.load(std::memory_order_relaxed)) * par_trame_.load(std::memory_order_relaxed);
        if (b.appels == 0 || duree <= 0) return {};
        b.part = static_cast<double>(tops_.load(std::memory_order_relaxed)) / duree;
        b.pire = pire_.load(std::memory_order_relaxed);
        std::uint64_t vus = 0;
        for (std::size_t k = 0; k < cases_.size(); k++) {
            vus += cases_[k].load(std::memory_order_relaxed);
            if (100 * vus < 99 * b.appels) continue;
            b.centieme = std::min(static_cast<double>(k + 1) / 100, b.pire);
            break;
        }
        return b;
    }

private:
    static constexpr std::size_t CASES = 400;       // une par centième ; la dernière, tout ce qui est au-delà
    std::array<std::atomic<std::uint32_t>, CASES + 1> cases_{};
    std::atomic<std::uint64_t> tops_{0}, trames_{0};
    std::atomic<double> par_trame_{0}, pire_{0};
};

}  // namespace atelier::materiel
