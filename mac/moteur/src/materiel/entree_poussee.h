// TakoTakt Atelier : le micro d'un iPhone, que la coque apporte (embarque/atelier_embarque.h, atelier_entree). Le moteur ne l'ouvre
// pas lui-même : il le demande à la coque, qui le fait avec un moteur de son à elle. Jamais par l'unité qui joue : sur un vrai
// iPhone, celle qui a ouvert l'entrée ne repart plus quand il revient à « jouer » seul, et l'app reste muette.
//
// Rien d'iOS ici, sauf ce que la session dit du micro (nom_du_micro, retard_du_micro : sortie_ios.mm) : le reste s'essaie sur le Mac.
#pragma once

#include <atomic>
#include <chrono>
#include <cstdint>
#include <functional>

#include "materiel/entree.h"

namespace atelier::materiel {

class EntreePoussee final : public Entree {
public:
    // « demander » : ouvre ou ferme le micro de la coque ; vrai, c'est fait.
    explicit EntreePoussee(std::function<bool(bool)> demander) : demander_(std::move(demander)) {}
    ~EntreePoussee() override { fermer(); }
    std::vector<DescriptionEntree> lister() override;
    std::string celle_du_systeme() override { return "micro"; }
    RefusEntree ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) override;
    RefusEntree demarrer(Arrivee& arrivee, std::string& pourquoi) override;
    void fermer() override;
    Change changement() override;

    // Le fil du micro de la coque : « canaux » pointeurs vers n trames.
    void donner(const float* const* trames, std::uint32_t n, std::uint32_t canaux, double frequence, std::uint64_t heure) noexcept [[clang::nonblocking]];

private:
    std::function<bool(bool)> demander_;
    EntreeOuverte ouverte_;
    bool demandee_ = false;
    std::atomic<Arrivee*> vers_{nullptr};
    // Ce que dit le premier tampon : on ne le sait pas avant.
    std::atomic<double> frequence_{0};
    std::atomic<std::uint32_t> canaux_{0}, bloc_{0}, donnes_{0};
    // Un appel, Siri : le système prend le micro sans le dire ici. Plus un tampon depuis un moment.
    std::uint32_t vus_ = 0;
    std::chrono::steady_clock::time_point depuis_{};
};

}  // namespace atelier::materiel
