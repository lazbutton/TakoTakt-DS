// TakoTakt Atelier : rejouer dans la Regie ce qu'un vrai moteur a reçu (atelier-moteur --journal, lien/journal.h).
// Chaque message arrive à la trame où il est arrivé, au tour près. La machine, elle, a pu couper un message en deux :
// « couper » en fait autant, là où l'essai le veut.
#pragma once

#include <cstddef>
#include <cstdint>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <type_traits>
#include <utility>
#include <variant>
#include <vector>

#include "lien/regie.h"
#include "protocole_gen.h"

namespace atelier::essais {

struct Arrivee {
    std::uint64_t arrive = 0, fait = 0;     // la trame du moteur quand il arrive, et quand il est fait
    msg::Message message;
};

inline std::vector<Arrivee> lire_journal(const std::string& chemin) {
    std::vector<Arrivee> tout;
    std::ifstream f(chemin);
    for (std::string ligne; std::getline(f, ligne);) {
        if (ligne.empty() || ligne[0] == '#') continue;
        std::istringstream mots(ligne);
        Arrivee a;
        std::string hexa;
        if (!(mots >> a.arrive >> a.fait >> hexa)) continue;
        std::vector<std::uint8_t> octets;
        for (std::size_t i = 0; i + 1 < hexa.size(); i += 2) octets.push_back(static_cast<std::uint8_t>(std::stoi(hexa.substr(i, 2), nullptr, 16)));
        msg::Decoupeur d;
        d.ajouter(octets);
        std::vector<std::uint8_t> corps;
        std::uint16_t code = 0;
        if (d.suivante(corps) && msg::decoder(corps, a.message, code) == msg::Lu::ok) tout.push_back(std::move(a));
        else echec(__FILE__, __LINE__, "une ligne du journal ne se relit pas");
    }
    return tout;
}

inline void dire(Regie& r, const msg::Message& m) {
    std::visit([&r](const auto& x) {
        if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, std::monostate>) r.dire(x);
    }, m);
}

// Le message, en deux fois s'il porte plusieurs réglages : « entre » est appelé entre les deux.
inline void couper(Regie& r, const msg::Message& m, std::size_t ou, const std::function<void()>& entre) {
    const auto* l = std::get_if<msg::Reglages>(&m);
    if (l == nullptr || ou == 0 || ou >= l->valeurs.size()) {
        dire(r, m);
        return;
    }
    const auto place = l->valeurs.begin() + static_cast<std::ptrdiff_t>(ou);
    r.dire(msg::Reglages{l->tranche, {l->valeurs.begin(), place}});
    entre();
    r.dire(msg::Reglages{l->tranche, {place, l->valeurs.end()}});
}

}  // namespace atelier::essais
