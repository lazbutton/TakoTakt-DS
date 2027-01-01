// TakoTakt Atelier : où en est le morceau dans ce qui sort, et à quelle heure on l'entend. De quoi mettre à sa place ce qu'on
// enregistre pendant qu'il joue (lien/prise.h).
//
// Deux carnets, que le fil du son remplit sans attendre personne :
//   - les séries : à partir de telle trame sortie du moteur, le morceau est à telle noire et avance à tel tempo. Une ligne quand
//     cela change (un départ, un arrêt, un saut, un tempo), rien sinon ;
//   - l'heure : à telle heure de la machine, telle trame arrive à l'oreille, les retards de la carte compris.
//
// Il ne touche pas au son et ne prend sa mémoire qu'à la première entrée ouverte ; d'ici là, le fil du son passe devant.
#pragma once

#include <atomic>
#include <bit>
#include <cmath>
#include <cstdint>
#include <memory>
#include <vector>

#include "materiel/carnet.h"
#include "materiel/horloge.h"
#include "noyau/bloc.h"

namespace atelier::live {

class Reperes {
public:
    struct Serie {
        double trame = 0;           // du moteur, à son bout
        double noires = 0;          // le morceau y est là
        double tempo = 120;
        bool joue = false;
        double noires_a(double t, double frequence) const noexcept { return noires + (t - trame) * tempo / (60 * frequence); }
        double trame_a(double n, double frequence) const noexcept { return trame + (n - noires) * 60 * frequence / tempo; }
    };

    // ---- Hors du fil du son.
    // Se met à noter ; une fois pour toutes.
    void ecouter() {
        if (!garde_) garde_ = std::make_unique<Carnets>();
        la_.store(garde_.get(), std::memory_order_release);
    }
    // Une sortie s'ouvre, le fil du son ne tourne pas : ce qui a été noté ne se suit pas avec ce qui vient.
    void repartir(double frequence) noexcept {
        frequence_.store(frequence, std::memory_order_relaxed);
        epoque_.fetch_add(1, std::memory_order_relaxed);
        if (garde_) {
            garde_->series.vider();
            garde_->heures.vider();
        }
        connue_ = false;
        notee_ = 0;
    }
    double frequence() const noexcept { return frequence_.load(std::memory_order_relaxed); }
    std::uint32_t epoque() const noexcept { return epoque_.load(std::memory_order_relaxed); }

    // ---- Le fil du son.
    // Un tour est rendu : sa première trame, et où en est le morceau quand elle sort du général.
    void tour(std::uint64_t trame, bool joue, double noires, double tempo) noexcept [[clang::nonblocking]] {
        Carnets* const c = la_.load(std::memory_order_acquire);
        if (c == nullptr) return;
        const auto t = static_cast<double>(trame);
        const double prevue = ici_.noires_a(t, frequence_.load(std::memory_order_relaxed));
        if (connue_ && joue == ici_.joue && (!joue || (tempo == ici_.tempo && std::fabs(noires - prevue) < 1e-6))) return;
        ici_ = {t, noires, tempo, joue};
        connue_ = true;
        c->series.noter({std::bit_cast<std::uint64_t>(t), std::bit_cast<std::uint64_t>(noires), std::bit_cast<std::uint64_t>(tempo), joue ? 1u : 0u});
    }
    // La carte demande un bloc : cette trame du moteur s'entendra à cette heure, en tops. « loin » : ce qui sépare deux lignes, en tops.
    void heure(double trame, std::uint64_t quand, std::uint64_t loin) noexcept [[clang::nonblocking]] {
        Carnets* const c = la_.load(std::memory_order_acquire);
        if (c == nullptr || (notee_ != 0 && quand - notee_ < loin)) return;
        notee_ = quand;
        c->heures.noter({std::bit_cast<std::uint64_t>(trame), quand});
    }

    // ---- Un autre fil.
    std::vector<Serie> series() const {
        std::vector<Serie> v;
        if (garde_)
            for (const auto& l : garde_->series.relire()) v.push_back({std::bit_cast<double>(l[0]), std::bit_cast<double>(l[1]), std::bit_cast<double>(l[2]), l[3] != 0});
        return v;
    }
    std::vector<materiel::PointDHorloge> points(double s_par_top) const {
        std::vector<materiel::PointDHorloge> v;
        if (garde_)
            for (const auto& l : garde_->heures.relire()) v.push_back({std::bit_cast<double>(l[0]), static_cast<double>(l[1]) * s_par_top});
        return v;
    }

private:
    struct Carnets {
        materiel::Carnet<4, 64> series;
        materiel::Carnet<2, 8192> heures;
    };
    std::unique_ptr<Carnets> garde_;
    std::atomic<Carnets*> la_{nullptr};
    std::atomic<double> frequence_{48000};
    std::atomic<std::uint32_t> epoque_{0};
    // Au fil du son.
    Serie ici_;
    bool connue_ = false;
    std::uint64_t notee_ = 0;
};

}  // namespace atelier::live
