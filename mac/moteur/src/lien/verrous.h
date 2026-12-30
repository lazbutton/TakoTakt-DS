// TakoTakt Atelier : les verrous d'un morceau, vus du fil des messages. Le séquenceur en garde un nombre fixe
// (sequence::Morceau::VERROUS), ceux des pas et ce que retiennent les scènes ensemble ; au-delà il les refuse, dans le fil du son, où personne ne l'entend. Ici on sait
// d'avance ce qu'il prendra : ce qui n'a pas de place attend qu'une se libère, et le moteur le dit à l'app.
#pragma once

#include <cstddef>
#include <cstdint>
#include <map>
#include <optional>
#include <set>
#include <tuple>
#include <utility>

#include "sequence/morceau.h"

namespace atelier::lien {

class Verrous {
public:
    // La tranche, le numéro du pas ou de la frappe (sequence::numero_de_la_frappe), puis le rang et l'identifiant du
    // réglage qu'il verrouille. Une scène a le sien, d'après tous les pas.
    using Adresse = std::tuple<std::uint8_t, std::uint16_t, std::uint16_t, std::uint16_t>;
    static constexpr std::uint16_t SCENE = 0x8000;
    static_assert(sequence::numero_de_la_frappe(0, FUTS * sequence::PAS) < SCENE);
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
    // Une scène change de place : « place » dit la neuve de chacune.
    template <typename Place>
    void deplacer_les_scenes(Place place) {
        const auto ailleurs = [&place](Adresse ou) {
            auto& numero = std::get<1>(ou);
            if (numero >= SCENE) numero = static_cast<std::uint16_t>(SCENE + place(numero - SCENE));
            return ou;
        };
        decltype(tenus_) tenus;
        for (const Adresse& ou : tenus_) tenus.insert(ailleurs(ou));
        tenus_ = std::move(tenus);
        decltype(en_attente_) attente;
        for (const auto& [ou, v] : en_attente_) attente[ailleurs(ou)] = v;
        en_attente_ = std::move(attente);
    }
    // Ceux qui ne se jouent pas.
    std::size_t en_attente() const { return en_attente_.size(); }

private:
    std::set<Adresse> tenus_;
    std::map<Adresse, double> en_attente_;
};

}  // namespace atelier::lien
