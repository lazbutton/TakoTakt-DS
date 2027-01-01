// TakoTakt Atelier : l'entrée du moteur sans son (--sans-son : tous les essais de l'app entière). Un câble qui ramène ce que l'app
// joue : une prise y retrouve le morceau, à sa place. Un fil donne ses tampons à la cadence d'une carte, avec un retard connu ;
// quand rien ne joue, du silence.
#pragma once

#include <atomic>
#include <memory>
#include <thread>

#include "materiel/cable.h"
#include "materiel/entree.h"

namespace atelier::materiel {

class EntreeEssai final : public Entree {
public:
    static constexpr std::uint32_t RETARD = 96, BLOC = 256;
    explicit EntreeEssai(std::shared_ptr<Cable> cable) : cable_(std::move(cable)) {}
    ~EntreeEssai() override { fermer(); }
    std::vector<DescriptionEntree> lister() override;
    std::string celle_du_systeme() override { return "cable"; }
    RefusEntree ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) override;
    RefusEntree demarrer(Arrivee& arrivee, std::string& pourquoi) override;
    void fermer() override;
    Change changement() override { return Change::rien; }

private:
    void tourner(Arrivee& vers);
    std::shared_ptr<Cable> cable_;
    EntreeOuverte ouverte_;
    std::atomic<bool> tourne_{false};
    std::thread fil_;
};

}  // namespace atelier::materiel
