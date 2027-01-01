// TakoTakt Atelier : le moteur Atelier dans le fil du son (voir passage.h).
#include "lien/passage.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>

#include "materiel/ancre.h"

namespace atelier::lien {

void Passage::repartir(const materiel::Ouverte& ouverte) {
    lues_ = fil_.lues();
    par_trame_ = 1 / (ouverte.frequence * materiel::secondes_par_top());
    retard_ = static_cast<std::uint64_t>(ouverte.retard * par_trame_);
    apres_ = static_cast<std::uint64_t>(ouverte.apres * par_trame_);
    loin_ = static_cast<std::uint64_t>(0.01 / materiel::secondes_par_top());
    atelier_.reperes().repartir(ouverte.frequence);
}

void Passage::demande(std::uint64_t heure, std::size_t n) noexcept [[clang::nonblocking]] {
    const std::uint64_t ici = atelier_.trames() + static_cast<std::uint64_t>(atelier_.entrees_en_attente());
    direct_.bloc(heure, ici, static_cast<std::uint32_t>(n));
    // À quelle heure on l'entendra. Ce que la carte en dit, si c'est bien l'heure d'une sortie (un demi-bloc plus loin au moins) :
    // à défaut, celle de ce réveil, plus tout le retard.
    const std::uint64_t sort = fil_.rappel().sortira();
    const bool dit = sort > heure + static_cast<std::uint64_t>(static_cast<double>(n) * par_trame_ / 2);
    atelier_.reperes().heure(static_cast<double>(ici), dit ? sort + apres_ : heure + retard_, loin_);
    if (arrivee_ != nullptr) arrivee_->demande(heure, n, dit ? sort : 0);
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
