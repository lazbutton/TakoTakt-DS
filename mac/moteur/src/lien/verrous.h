// TakoTakt Atelier : les verrous d'un morceau, vus du fil des messages. Le séquenceur en garde un nombre fixe
// (sequence::Morceau::VERROUS) ; au-delà il les refuse, dans le fil du son, où personne ne l'entend. Ici on sait
// d'avance ce qu'il prendra : ce qui n'a pas de place attend qu'une se libère, et le moteur le dit à l'app.
#pragma once

#include <cstddef>
#include <cstdint>
#include <map>
#include <optional>
#include <set>
#include <tuple>

#include "sequence/morceau.h"

namespace atelier::lien {

class Verrous {
public:
    // La tranche, le numéro du pas ou de la frappe (sequence::numero_de_la_frappe), puis le rang et l'identifiant du
    // réglage qu'il verrouille.
    using Adresse = std::tuple<std::uint8_t, std::uint16_t, std::uint16_t, std::uint16_t>;
    struct Verrou {
        Adresse ou;
        double valeur = 0;
    };

    // Vrai : le séquenceur a la place de ce verrou, ou l'a déjà. Faux : il attend.
    bool poser(const Adresse& ou, double valeur) {
        if (tenus_.contains(ou)) return true;
        if (tenus_.size() >= sequence::Morceau::VERROUS) {
            en_attente_[ou] = valeur;
            return false;
        }
        tenus_.insert(ou);
        return true;
    }
    // Vrai : le séquenceur l'avait. « prochain » : celui qui prend sa place, à lui donner ensuite.
    bool relacher(const Adresse& ou, std::optional<Verrou>& prochain) {
        en_attente_.erase(ou);
        if (tenus_.erase(ou) == 0) return false;
        if (!en_attente_.empty()) {
            const auto premier = en_attente_.begin();
            prochain = Verrou{premier->first, premier->second};
            tenus_.insert(premier->first);
            en_attente_.erase(premier);
        }
        return true;
    }
    // Ceux qui ne se jouent pas.
    std::size_t en_attente() const { return en_attente_.size(); }

private:
    std::set<Adresse> tenus_;
    std::map<Adresse, double> en_attente_;
};

}  // namespace atelier::lien
