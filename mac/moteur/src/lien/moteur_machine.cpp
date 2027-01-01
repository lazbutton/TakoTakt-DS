// TakoTakt Atelier : les bras dont le son vient de l'entrée (piste.entree, voix/machine.h), vus du protocole : s'entendent-ils,
// et de combien ce qui entre tarde à sortir (entree_des_bras, 57290).
#include <algorithm>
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
// De la décision d'une note à son départ par le MIDI : le fil des ordres passe toutes les deux millisecondes, et peut tarder.
constexpr double PARTIR_S = 0.006;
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
    // Un bras qui joue une machine et l'entend par l'entrée : ses notes partent en avance de tout le chemin (sequence/dehors.h),
    // et le séquenceur les décide assez tôt pour cela.
    const bool entend = une && ecoute && !larsen;
    bool les_deux = false;
    for (const std::uint8_t t : LES_PISTES) les_deux = les_deux || (atelier_.est_branchee(t) && claviers_.est_une_machine(t));
    const int chemin = ecoute ? arrivee_.retard() + atelier_.retard_du_dehors() : 0;
    // L'heure d'une note est celle où on l'entendrait ici : la carte de sortie et le moteur y sont. Son son refait ce chemin-là en
    // entier, et celui de l'entrée en plus : la sortie s'annule, quoi que chaque carte dise de la sienne.
    const int l_entree = entend ? arrivee_.retard_d_entree() + atelier_.montee_du_dehors() : 0;
    const int du_moteur = atelier_.retard_du_dehors() - atelier_.montee_du_dehors();
    conducteur_.direct().dehors().revenir(entend ? (l_entree + static_cast<int>(ouverte_.retard) + du_moteur) / ouverte_.frequence : 0);
    const int il_faut = les_deux ? l_entree : 0;
    atelier_.devancer(il_faut > 0 ? il_faut + static_cast<int>(PARTIR_S * ouverte_.frequence) : 0);
    if (!une) {
        if (machines_dites_.etat != FERMEE) serveur_.envoyer(msg::EntreeDesBras{});
        machines_dites_ = {};
        machines_sues_ = false;
        return;
    }
    msg::EntreeDesBras dit{};
    if (ecoute) {
        dit.etat = larsen ? LARSEN : S_ENTEND;
        dit.retard = static_cast<float>(chemin * 1000.0 / ouverte_.frequence);
        dit.tard = static_cast<float>(std::max(0, il_faut - atelier_.avance()) * 1000.0 / ouverte_.frequence);
    }
    if (machines_sues_ && dit.etat == machines_dites_.etat && std::fabs(dit.retard - machines_dites_.retard) < PAS_MS && std::fabs(dit.tard - machines_dites_.tard) < PAS_MS) return;
    machines_dites_ = dit;
    machines_sues_ = true;
    serveur_.envoyer(dit);
}

}  // namespace atelier::lien
