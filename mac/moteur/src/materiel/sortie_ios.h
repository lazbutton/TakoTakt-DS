// TakoTakt Atelier : la sortie d'un iPhone ou d'un iPad. Une unité RemoteIO, en lecture seule (jamais le micro : aucune
// permission n'est demandée), à la fréquence et au bloc que l'appareil donne.
//
// Ce qui arrive à un téléphone, et ce qu'elle en fait :
//   - un appel, Siri, un réveil : le son s'éteint en 2 ms, la sortie est suspendue, et ne se reprend pas : le moteur arrête la
//     lecture et la ferme, un geste la rouvrira (S452). Ce que le système conseille à la fin de l'appel n'y change rien ;
//   - un casque branché ou retiré, un casque Bluetooth, un écran verrouillé qui demande de plus gros blocs : si la fréquence,
//     le bloc ou le retard ont changé, changement() dit de rouvrir, comme pour une carte du Mac ;
//   - le service audio d'iOS qui redémarre : de même ;
//   - l'app qui passe derrière : rien. Elle joue encore, si son Info.plist dit « audio » dans UIBackgroundModes.
//
// On ne choisit pas sa sortie sur un téléphone : c'est le système, d'après ce qui est branché. lister() ne dit que celle-là.
#pragma once

#include <memory>

#include "materiel/sortie.h"

namespace atelier::materiel {

class SortieIos final : public Sortie {
public:
    SortieIos();
    ~SortieIos() override;
    std::vector<Description> lister() override;
    bool ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) override;
    bool demarrer(Rappel& rappel, std::string& pourquoi) override;
    void fermer() override;
    void* groupe() override;
    Ouverte prevue(const Choix& choix) override;
    Change changement() override;
    bool suspendue() const override;

    // Ce que partagent la sortie, le fil du son et les annonces du système, qui arrivent dans d'autres fils et peut-être après
    // qu'elle est partie.
    struct Dedans;

private:
    void guetter();
    std::shared_ptr<Dedans> d_;
    Ouverte ouverte_;
};

}  // namespace atelier::materiel
