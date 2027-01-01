// TakoTakt Atelier : le moteur Atelier dans le fil du son. Il passe sur le son de la console, y mêle ses
// pistes, et donne à la console ce que le séquenceur vient de décider pour elle.
//
// Le moteur compte ses propres trames, la console celles de l'anneau. Les deux comptes avancent ensemble,
// sauf quand l'anneau est vide (la carte vient de s'ouvrir, un décrochage) : le passage est le seul à voir
// les deux, et traduit l'un dans l'autre à chaque lot. L'écart entre les deux côtés ne bouge donc jamais.
#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>

#include "ds/fil_console.h"
#include "materiel/entree.h"
#include "materiel/rappel.h"
#include "materiel/sortie.h"
#include "noyau/atelier.h"
#include "sequence/direct.h"

namespace atelier::lien {

class Passage final : public materiel::Apport {
public:
    Passage(Atelier& a, ds::FilConsole& f, sequence::Direct& d) : atelier_(a), fil_(f), direct_(d) {}
    // Une sortie s'ouvre, le fil du son ne tourne pas encore.
    void repartir(const materiel::Ouverte& ouverte);
    // Ce qui entre : chaque appel de la carte lui dit l'heure.
    void entree(materiel::Arrivee& a) { arrivee_ = &a; }
    // L'heure de ce bloc : ce qui arrive des claviers y trouve sa trame.
    void demande(std::uint64_t heure, std::size_t n) noexcept [[clang::nonblocking]] override;
    void ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] override;
    // Le temps passé à calculer, en tops de l'horloge de Mach.
    std::uint64_t tops() const { return tops_.load(std::memory_order_relaxed); }

private:
    Atelier& atelier_;
    ds::FilConsole& fil_;
    sequence::Direct& direct_;
    std::uint64_t lues_ = 0;            // les trames de l'anneau lues avant ce lot
    std::atomic<std::uint64_t> tops_{0};
    materiel::Arrivee* arrivee_ = nullptr;
    std::uint64_t retard_ = 0, apres_ = 0, loin_ = 0;       // en tops : Ouverte::retard, Ouverte::apres, dix millisecondes
    double par_trame_ = 0;
};

}  // namespace atelier::lien
