// TakoTakt Atelier : la session audio d'un iPhone, que les sorties d'un programme se partagent (sortie_ios).
//
// iOS n'en donne qu'une par programme. Une sortie qui se ferme la rend aux autres apps un peu plus tard, pas tout de suite : elle
// se ferme aussi pour se rouvrir. Mais la rendre pendant qu'une autre sortie du même programme joue lui coupe le son, sans rien
// dire : le banc, qui fait un moteur neuf à chaque mesure, s'arrêtait à la deuxième, et l'app se serait tue une demi-seconde
// après chaque moteur relancé (vu le 28 décembre 2026 sur un iPhone 14 Pro ; le simulateur laisse passer). Le compte des sorties
// ouvertes est donc au programme, pas à une sortie.
//
// Rien d'iOS ici : la loi s'essaie sur le Mac (essais/materiel/rappel.cpp).
#pragma once

#include <cstdint>
#include <mutex>
#include <utility>

namespace atelier::materiel {

class SessionPartagee {
public:
    // Une sortie va prendre la session : rien de ce qui attendait de la rendre ne le fera plus. Si une autre est en train de
    // la rendre, on attend qu'elle ait fini : la prendre ensuite la reprend.
    void annoncer() {
        const std::lock_guard l(verrou_);
        tour_++;
    }
    // Elle est ouverte. Une sortie qui s'annonce et n'y arrive pas ne le dit pas.
    void ouverte() {
        const std::lock_guard l(verrou_);
        ouvertes_++;
    }
    // Elle se ferme. Ce qu'elle rend se donne à rendre(), plus tard.
    std::uint64_t fermee() {
        const std::lock_guard l(verrou_);
        if (ouvertes_ > 0) ouvertes_--;
        return tour_;
    }
    // Fait « desactiver » si plus aucune sortie n'est ouverte et qu'aucune ne s'est annoncée depuis ce fermee() ; aucune ne
    // s'annonce pendant ce temps. Vrai : c'est fait.
    template <typename F>
    bool rendre(std::uint64_t tour, F&& desactiver) {
        const std::lock_guard l(verrou_);
        if (ouvertes_ != 0 || tour_ != tour) return false;
        std::forward<F>(desactiver)();
        return true;
    }
    int ouvertes() const {
        const std::lock_guard l(verrou_);
        return ouvertes_;
    }

private:
    mutable std::mutex verrou_;
    std::uint64_t tour_ = 0;        // une de plus à chaque sortie qui s'annonce
    int ouvertes_ = 0;
};

}  // namespace atelier::materiel
