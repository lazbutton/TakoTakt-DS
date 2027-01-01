// TakoTakt Atelier : l'entrée son, vue du protocole (messages 57230 à 57245, materiel/entree.h).
#include <cstdint>
#include <string>
#include <variant>

#include "lien/moteur.h"
#include "materiel/entree.h"

namespace atelier::lien {

// Le contrat seul : rien n'écoute encore. Aucune entrée, et celle qu'on demande ne s'ouvre pas.
bool Moteur::recu_entree(const msg::Message& m) {
    if (std::holds_alternative<msg::EntreesLire>(m)) {
        serveur_.envoyer(msg::Entrees{});
    } else if (std::holds_alternative<msg::EntreeOuvrir>(m)) {
        msg::EntreeOuverte o{};
        o.pourquoi = static_cast<std::uint8_t>(materiel::RefusEntree::ne_s_ouvre_pas);
        serveur_.envoyer(o);
    } else if (std::holds_alternative<msg::EntreeFermer>(m)) {
        serveur_.envoyer(msg::EntreeOuverte{});
    } else if (const auto* p = std::get_if<msg::EntreePrendre>(&m)) {
        msg::EntreeSuite s{};
        s.jeton = p->jeton;
        s.etat = 3;
        serveur_.envoyer(s);
    } else {
        return std::holds_alternative<msg::EntreeArreter>(m) || std::holds_alternative<msg::EntreeOublier>(m);
    }
    return true;
}

}  // namespace atelier::lien
