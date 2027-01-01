// TakoTakt Atelier : les bras dont le son vient de l'entrée (piste.entree, voix/machine.h), vus du protocole : s'entendent-ils,
// et de combien ce qui entre tarde à sortir (entree_des_bras, 57290).
#include <chrono>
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
// Une carte qui ne s'ouvre pas se redemande à ce rythme.
constexpr std::chrono::seconds REDEMANDER(1);
}  // namespace

void Moteur::suivre_les_machines() {
    const bool une = atelier_.a_une_machine();
    // À l'arrêt, la carte se ferme d'elle-même quand plus rien ne sonne ; une machine qu'on règle doit s'entendre : elle reste
    // ouverte. Sauf derrière une autre app : là, seul un son la tient.
    if (une && arrivee_.ouverte() && !dort_ && !derriere_ && !pretee_) {
        const Heure maintenant = std::chrono::steady_clock::now();
        if (est_ouverte_) derniere_vie_ = maintenant;
        else if (maintenant - machines_demandees_ >= REDEMANDER) {
            machines_demandees_ = maintenant;
            sonner();
        }
    }
    const bool ecoute = est_ouverte_ && arrivee_.ouverte();
    const bool larsen = une && ecoute && materiel::ferait_un_larsen(arrivee_.entree().id, ouverte_.id);
    // Fermée, elles se taisent aussi : une entrée qui vient de s'ouvrir ne s'entend qu'une fois jugée ici.
    atelier_.taire_les_machines(!ecoute || larsen);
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
