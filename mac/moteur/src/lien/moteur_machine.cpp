// TakoTakt Atelier : les bras dont le son vient de l'entrée (piste.entree, voix/machine.h), vus du protocole : s'entendent-ils,
// et de combien ce qui entre tarde à sortir (entree_des_bras, 57290).
#include <cmath>
#include <cstdint>
#include <string>

#include "lien/moteur.h"
#include "materiel/larsen.h"

namespace atelier::lien {

namespace {
enum Etat : std::uint8_t { FERMEE, S_ENTEND, LARSEN };
// Sous ce pas, un retard qui bouge ne se redit pas.
constexpr float PAS_MS = 0.1f;
}  // namespace

void Moteur::suivre_les_machines() {
    const bool une = atelier_.a_une_machine();
    // (Avant que rien ne s'entende : le fil du son n'attend pas que l'app ait lu.)
    const bool ecoute = est_ouverte_ && arrivee_.ouverte();
    const bool larsen = une && ecoute && materiel::ferait_un_larsen(entree_qui_ecoute(), ouverte_.id);
    atelier_.taire_les_machines(larsen);
    if (!une) {
        if (machines_dites_.etat != FERMEE) serveur_.envoyer(msg::EntreeDesBras{});
        machines_dites_ = {};
        machines_sues_ = false;
        return;
    }
    msg::EntreeDesBras dit{};
    if (ecoute) {
        dit.etat = larsen ? LARSEN : S_ENTEND;
        dit.retard = static_cast<float>((arrivee_.retard() + atelier_.retard_du_dehors()) * 1000.0 / ouverte_.frequence);
    }
    if (machines_sues_ && dit.etat == machines_dites_.etat && std::fabs(dit.retard - machines_dites_.retard) < PAS_MS) return;
    machines_dites_ = dit;
    machines_sues_ = true;
    serveur_.envoyer(dit);
}

}  // namespace atelier::lien
