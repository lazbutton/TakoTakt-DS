// TakoTakt Atelier : la sortie muette (--sans-son). Un fil appelle le rappel à la cadence d'une carte,
// à la priorité du sien, et jette ce qu'il en reçoit : tout avance comme en vrai, sans qu'aucune carte ne s'ouvre.
#pragma once

#include <atomic>
#include <memory>
#include <thread>
#include <vector>

#include "materiel/cable.h"
#include "materiel/sortie.h"

namespace atelier::materiel {

class SortieMuette : public Sortie {
public:
    ~SortieMuette() override { fermer(); }
    std::vector<Description> lister() override;
    bool ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) override;
    bool demarrer(Rappel& rappel, std::string& pourquoi) override;
    void fermer() override;
    Ouverte prevue(const Choix& choix) override;
    Change changement() override { return Change::rien; }
    std::shared_ptr<Cable> cable() override { return cable_; }

private:
    void tourner(Rappel& rappel);

    Ouverte ouverte_;
    std::atomic<bool> tourne_{false};
    std::thread fil_;
    std::vector<float> tampon_;
    std::shared_ptr<Cable> cable_ = std::make_shared<Cable>();
};

}  // namespace atelier::materiel
