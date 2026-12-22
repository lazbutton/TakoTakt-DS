// TakoTakt Atelier : ce que fait le fil du son de la carte. Il vide l'anneau dans les tampons de la
// carte, et rien d'autre : ni allocation, ni verrou, ni appel système, ni journal.
//
// La même classe sert la carte (sortie_coreaudio), la sortie muette et les essais : sa logique
// s'essaie sans carte.
#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>

#include "materiel/anneau.h"

namespace atelier::materiel {

// Où écrire un côté : une valeur toutes les « saut », et nulle part si « ou » est vide. Les deux côtés
// au même endroit (une carte mono) : leur moyenne.
struct Voie {
    float* ou = nullptr;
    std::size_t saut = 1;
};

class Rappel {
public:
    explicit Rappel(Anneau& anneau) : anneau_(anneau) {}

    // Le fil du son : n trames, de l'anneau à la carte. L'anneau vide avant l'heure, le son s'éteint en
    // deux millisecondes au lieu de claquer, et revient de même.
    void remplir(Voie gauche, Voie droite, std::size_t n) noexcept [[clang::nonblocking]];

    // Les autres fils. Couper : le son descend à zéro, puis l'anneau se vide en silence (avant de
    // fermer une sortie).
    void couper(bool coupe) noexcept { coupe_.store(coupe, std::memory_order_release); }
    bool eteint() const noexcept { return eteint_.load(std::memory_order_acquire); }
    // Les fois où l'anneau n'avait pas ce qu'il fallait, depuis le début.
    std::uint32_t decrochages() const noexcept { return decrochages_.load(std::memory_order_relaxed); }
    // La carte dit qu'elle a manqué un tour (kAudioDeviceProcessorOverload).
    void compter_decrochage() noexcept { decrochages_.fetch_add(1, std::memory_order_relaxed); }
    // Les appels du fil du son : il tourne, tant qu'ils montent.
    std::uint64_t appels() const noexcept { return appels_.load(std::memory_order_relaxed); }
    // Une nouvelle sortie s'ouvre : l'anneau s'y remplit avant qu'un manque compte.
    void repartir() noexcept;

    static constexpr double PENTE = 1.0 / 96;       // par trame : 2 ms à 48 kHz

private:
    Anneau& anneau_;
    std::atomic<bool> coupe_{false}, eteint_{false};
    std::atomic<std::uint32_t> decrochages_{0};
    std::atomic<std::uint64_t> appels_{0};
    // Au fil du son seul (à repartir() quand il ne tourne pas).
    bool amorce_ = false;       // l'anneau a donné du son depuis repartir()
    bool manque_ = false;
    double gain_ = 1;
    double derniere_[2] = {0, 0};
};

}  // namespace atelier::materiel
