// TakoTakt Atelier : les suréchantillonneurs partagés (voir surech_partage.h).
#include "effets/couleur/surech_partage.h"

#include <list>
#include <mutex>

#include "noyau/bloc.h"

namespace atelier::effets::couleur {

std::unique_ptr<Surech> faire_surech(double frequence, int facteur) {
    struct Modele {
        double frequence;
        Surech neuf;        // jamais employé : ses filtres sont vides
    };
    static std::mutex verrou;
    static std::list<Modele> modeles;
    const std::lock_guard<std::mutex> garde(verrou);
    for (const Modele& m : modeles)
        if (m.frequence == frequence && m.neuf.facteur() == facteur) return std::make_unique<Surech>(m.neuf);
    modeles.push_back({frequence, Surech(frequence, facteur, LOT_MAX)});
    return std::make_unique<Surech>(modeles.back().neuf);
}

}  // namespace atelier::effets::couleur
