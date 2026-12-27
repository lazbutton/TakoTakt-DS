// TakoTakt Atelier : une sortie que le système coupe (un appel, sur un téléphone), vue du moteur. La vraie, sortie_ios, ne
// s'essaie que dans un simulateur (essais/embarque/temoin.mm).
#include <memory>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/moteur.h"
#include "lien/regie.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

class Coupee final : public materiel::Sortie {
public:
    explicit Coupee(int& reprises) : reprises_(reprises) {}
    std::vector<materiel::Description> lister() override { return {}; }
    materiel::Ouverte prevue(const materiel::Choix&) override { return {"la", 48000, 256, 0}; }
    bool ouvrir(const materiel::Choix& c, materiel::Ouverte& o, std::string&) override {
        o = prevue(c);
        ouvertures++;
        return true;
    }
    bool demarrer(materiel::Rappel&, std::string&) override { return true; }
    void fermer() override {}
    Change changement() override { return Change::rien; }
    bool suspendue() const override { return suspendue_; }
    void reprendre() override {
        suspendue_ = false;
        reprises_++;
    }
    bool suspendue_ = false;
    int ouvertures = 0;

private:
    int& reprises_;
};

}  // namespace

ESSAI(moteur_une_sortie_suspendue_se_redemande_en_jouant) {
    lien::Serveur serveur("", "", "essai");
    int reprises = 0;
    auto s = std::make_unique<Coupee>(reprises);
    Coupee* sortie = s.get();
    lien::Moteur moteur(serveur, false, std::move(s), std::make_unique<MidiALaMain>());
    moteur.recu(msg::Note{0, 60, 100}, 0);
    VERIFIER(sortie->ouvertures == 1 && reprises == 0);
    sortie->suspendue_ = true;
    // Un réglage, une ronde, un arrêt : le téléphone garde le son. Une note : on le redemande, sans rouvrir la sortie.
    moteur.recu(msg::Reglage{0, 0, reg::id::tranche_volume, -3}, 0);
    moteur.recu(msg::Transport{0, 0}, 0);
    moteur.ronde();
    VERIFIER(reprises == 0 && moteur.ouverte() != nullptr);
    moteur.recu(msg::Note{0, 60, 100}, 0);
    VERIFIER(sortie->ouvertures == 1 && reprises == 1);
}
