// TakoTakt Atelier : ce que les entrées ont en commun (voir entree.h).
#include "materiel/entree.h"

#include <algorithm>
#include <memory>

namespace atelier::materiel {

struct Arrivee::Dedans {};

Arrivee::Arrivee() : d_(std::make_unique<Dedans>()) {}
Arrivee::~Arrivee() = default;

void Arrivee::lire(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] {
    std::fill(gauche, gauche + n, 0.0);
    std::fill(droite, droite + n, 0.0);
}

int Arrivee::retard() const noexcept [[clang::nonblocking]] { return 0; }
bool Arrivee::ouverte() const noexcept [[clang::nonblocking]] { return false; }

void Arrivee::recevoir(const float*, const float*, std::size_t, std::size_t, std::uint64_t) noexcept [[clang::nonblocking]] {}

std::unique_ptr<Entree> creer_entree(bool, Sortie&) { return nullptr; }

}  // namespace atelier::materiel
