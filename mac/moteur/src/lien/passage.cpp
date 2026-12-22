// TakoTakt Atelier : le moteur Atelier dans le fil du son (voir passage.h).
#include "lien/passage.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>

namespace atelier::lien {

void Passage::demande(std::uint64_t heure, std::size_t n) noexcept [[clang::nonblocking]] {
    direct_.bloc(heure, atelier_.trames() + static_cast<std::uint64_t>(atelier_.entrees_en_attente()), static_cast<std::uint32_t>(n));
}

void Passage::ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] {
    const std::uint64_t debut = tops_horloge();
    // Ce lot vient d'être lu dans l'anneau : ses trames y vont de « avant » à « apres ».
    const std::uint64_t avant = lues_, apres = fil_.lues();
    lues_ = apres;
    // La trame du moteur où entre la première du lot.
    const std::uint64_t premiere = atelier_.trames() + static_cast<std::uint64_t>(atelier_.entrees_en_attente());
    atelier_.ajouter(entrelace, n);

    auto dans_l_anneau = [=](std::uint64_t trame) noexcept [[clang::nonblocking]] {
        if (trame < premiere) return avant - std::min(avant, premiere - trame);
        return std::min(avant + (trame - premiere), apres);
    };
    PourLaDS p;
    while (atelier_.vers_la_ds().tirer(p)) fil_.programmer(dans_l_anneau(p.trame), p.projet, p.evenement);
    fil_.connue_jusqu_a(dans_l_anneau(atelier_.trames()));
    tops_.fetch_add(tops_horloge() - debut, std::memory_order_relaxed);
}

}  // namespace atelier::lien
