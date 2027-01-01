// TakoTakt Atelier : les petits outils de l'ossature. Les nombres dénormaux coupés, le hasard semé,
// l'empreinte d'un rendu, une file sans attente entre deux fils.
#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <memory>

#include <mach/mach_time.h>

#if defined(__aarch64__)
#include <arm_acle.h>
#else
#include <xmmintrin.h>
#endif

namespace atelier {

// Tant qu'il vit, les nombres dénormaux valent zéro dans ce fil : ils coûtent cent fois un calcul
// ordinaire et ne s'entendent pas. Tout fil qui calcule du son en pose un (le moteur le fait pour les
// siens : un module n'a pas à y penser).
class SansDenormaux {
public:
    // « coupe » faux : il ne fait rien (le banc s'en sert pour voir si un module en fabrique).
    explicit SansDenormaux(bool coupe = true) noexcept [[clang::nonblocking]] {
#if defined(__aarch64__)
        avant_ = __arm_rsr64("fpcr");
        if (coupe) __arm_wsr64("fpcr", avant_ | (1ull << 24));      // FZ : vers zéro
#else
        avant_ = _mm_getcsr();
        if (coupe) _mm_setcsr(static_cast<unsigned>(avant_) | 0x8040);      // FTZ et DAZ
#endif
    }
    ~SansDenormaux() noexcept [[clang::nonblocking]] {
#if defined(__aarch64__)
        __arm_wsr64("fpcr", avant_);
#else
        _mm_setcsr(static_cast<unsigned>(avant_));
#endif
    }
    SansDenormaux(const SansDenormaux&) = delete;
    SansDenormaux& operator=(const SansDenormaux&) = delete;

private:
    std::uint64_t avant_;
};

// L'heure, en tops de l'horloge de Mach (mach_timebase_info les ramène à des nanosecondes) : la lecture
// d'un compteur, qui n'attend rien. Pour compter le temps d'un calcul dans le fil du son.
inline std::uint64_t tops_horloge() noexcept [[clang::nonblocking]] {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfunction-effects"
    return mach_absolute_time();
#pragma clang diagnostic pop
}

// Le hasard, semé : la même graine donne la même suite, sur toute machine. (xoshiro256++, semé par
// splitmix64 ; domaine public.) Jamais rand() ni l'horloge : un même projet rend le même fichier.
class Hasard {
public:
    explicit constexpr Hasard(std::uint64_t graine = 0) noexcept { semer(graine); }

    constexpr void semer(std::uint64_t graine) noexcept {
        for (auto& e : e_) {
            graine += 0x9E3779B97F4A7C15ull;
            std::uint64_t z = graine;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
            e = z ^ (z >> 31);
        }
    }
    constexpr std::uint64_t suivant() noexcept {
        const std::uint64_t r = tourner(e_[0] + e_[3], 23) + e_[0], t = e_[1] << 17;
        e_[2] ^= e_[0];
        e_[3] ^= e_[1];
        e_[1] ^= e_[2];
        e_[0] ^= e_[3];
        e_[2] ^= t;
        e_[3] = tourner(e_[3], 45);
        return r;
    }
    // De 0 (compris) à 1 (non compris).
    constexpr double unite() noexcept { return static_cast<double>(suivant() >> 11) * 0x1.0p-53; }
    // De −1 à 1.
    constexpr double signe() noexcept { return 2 * unite() - 1; }

private:
    static constexpr std::uint64_t tourner(std::uint64_t x, int k) noexcept { return (x << k) | (x >> (64 - k)); }
    std::uint64_t e_[4] = {};
};

// Une graine tirée de plusieurs nombres (celle du moteur, la piste, le rang de la note…).
constexpr std::uint64_t graine_de(std::uint64_t a, std::uint64_t b, std::uint64_t c = 0) noexcept {
    Hasard h(a ^ (b * 0x9E3779B97F4A7C15ull) ^ (c * 0xC2B2AE3D27D4EB4Full));
    return h.suivant();
}

// L'empreinte d'un rendu : deux rendus qui ont la même sont les mêmes, au bit près. (FNV-1a, 64 bits,
// sur les octets des échantillons.)
class Empreinte {
public:
    void ajouter(const double* son, std::size_t n) noexcept {
        for (std::size_t i = 0; i < n; i++) {
            std::uint64_t bits;
            std::memcpy(&bits, &son[i], 8);
            // Zéro et moins zéro sonnent pareil.
            if (son[i] == 0) bits = 0;
            for (int o = 0; o < 8; o++) {
                e_ ^= (bits >> (8 * o)) & 255;
                e_ *= 0x100000001B3ull;
            }
        }
    }
    std::uint64_t valeur() const noexcept { return e_; }

private:
    std::uint64_t e_ = 0xCBF29CE484222325ull;
};

// Une file entre deux fils : un seul écrit, un seul lit, aucun n'attend. Pleine, elle refuse.
template <typename T>
class File {
public:
    // « place » : une puissance de 2.
    explicit File(std::size_t place) : masque_(place - 1), cases_(std::make_unique<T[]>(place)) {}

    bool pousser(const T& v) noexcept [[clang::nonblocking]] {
        const std::uint64_t e = ecrites_.load(std::memory_order_relaxed);
        if (e - lues_.load(std::memory_order_acquire) > masque_) return false;
        cases_[e & masque_] = v;
        ecrites_.store(e + 1, std::memory_order_release);
        return true;
    }
    // La prochaine, qui reste dans la file ; à celui qui tire.
    bool regarder(T& v) const noexcept [[clang::nonblocking]] {
        const std::uint64_t l = lues_.load(std::memory_order_relaxed);
        if (l == ecrites_.load(std::memory_order_acquire)) return false;
        v = cases_[l & masque_];
        return true;
    }
    bool tirer(T& v) noexcept [[clang::nonblocking]] {
        const std::uint64_t l = lues_.load(std::memory_order_relaxed);
        if (l == ecrites_.load(std::memory_order_acquire)) return false;
        v = cases_[l & masque_];
        lues_.store(l + 1, std::memory_order_release);
        return true;
    }
    std::size_t attente() const noexcept [[clang::nonblocking]] {
        const std::uint64_t l = lues_.load(std::memory_order_acquire);
        return static_cast<std::size_t>(ecrites_.load(std::memory_order_acquire) - l);
    }

private:
    std::uint64_t masque_;
    std::unique_ptr<T[]> cases_;
    alignas(128) std::atomic<std::uint64_t> ecrites_{0};
    alignas(128) std::atomic<std::uint64_t> lues_{0};
};

}  // namespace atelier
