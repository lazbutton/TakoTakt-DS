// TakoTakt Atelier : le fil du son de la carte (voir rappel.h).
#include "materiel/rappel.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>

#include "noyau/outils.h"

namespace atelier::materiel {

void Rappel::repartir() noexcept {
    amorce_ = false;
    manque_ = false;
    gain_ = 1;
    gain_sortie_ = 1;
    derniere_[0] = derniere_[1] = 0;
    coupe_.store(false, std::memory_order_release);
    eteint_.store(false, std::memory_order_release);
}

void Rappel::remplir(Voie gauche, Voie droite, std::size_t n, std::uint64_t heure) noexcept [[clang::nonblocking]] {
    constexpr std::size_t LOT = 256;
    double lot[2 * LOT];
    Chrono* const chrono = chrono_.load(std::memory_order_acquire);
    const std::uint64_t debut = chrono != nullptr ? tops_horloge() : 0;
    appels_.fetch_add(1, std::memory_order_relaxed);
    if (apport_ != nullptr) apport_->demande(heure != 0 ? heure : tops_horloge(), n);
    const bool coupe = coupe_.load(std::memory_order_acquire);
    const bool mono = gauche.ou != nullptr && gauche.ou == droite.ou;
    const float part = a_zero_.load(std::memory_order_relaxed) ? 0.f : 1.f;
    for (std::size_t faites = 0; faites < n;) {
        const std::size_t k = std::min(LOT, n - faites);
        const std::size_t lues = anneau_.lire(lot, k);
        if (lues > 0) amorce_ = true;
        if (lues < k && amorce_ && !coupe) {
            // Un manque compte une fois, si longtemps qu'il dure.
            if (!manque_) decrochages_.fetch_add(1, std::memory_order_relaxed);
            manque_ = true;
        } else if (lues == k) {
            manque_ = false;
        }
        // L'anneau d'abord : sans trame, la dernière tient le temps de s'éteindre.
        for (std::size_t i = 0; i < k; i++) {
            if (i < lues) {
                derniere_[0] = lot[2 * i];
                derniere_[1] = lot[2 * i + 1];
            }
            const double cible = i < lues ? 1 : 0;
            gain_ = gain_ < cible ? std::min(cible, gain_ + PENTE) : std::max(cible, gain_ - PENTE);
            lot[2 * i] = derniere_[0] * gain_;
            lot[2 * i + 1] = derniere_[1] * gain_;
        }
        if (apport_ != nullptr) apport_->ajouter(lot, k);
        for (std::size_t i = 0; i < k; i++) {
            const double cible = coupe ? 0 : 1;
            gain_sortie_ = gain_sortie_ < cible ? std::min(cible, gain_sortie_ + PENTE) : std::max(cible, gain_sortie_ - PENTE);
            double g = lot[2 * i] * gain_sortie_, d = lot[2 * i + 1] * gain_sortie_;
            if (mono) g = d = (g + d) / 2;
            if (gauche.ou != nullptr) gauche.ou[(faites + i) * gauche.saut] = static_cast<float>(g) * part;
            if (droite.ou != nullptr) droite.ou[(faites + i) * droite.saut] = static_cast<float>(d) * part;
        }
        faites += k;
    }
    eteint_.store(coupe && gain_sortie_ <= 0, std::memory_order_release);
    if (chrono != nullptr) chrono->noter(tops_horloge() - debut, n);
}

}  // namespace atelier::materiel
