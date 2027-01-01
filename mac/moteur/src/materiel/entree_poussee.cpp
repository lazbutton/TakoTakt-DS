// TakoTakt Atelier : le micro que la coque apporte (voir entree_poussee.h).
#include "materiel/entree_poussee.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <string>
#include <thread>
#include <vector>

#include <TargetConditionals.h>

#include "materiel/ancre.h"
#include "noyau/outils.h"
#if TARGET_OS_IPHONE
#include "materiel/sortie_ios.h"
#endif

namespace atelier::materiel {

namespace {

// La coque a ouvert le micro, et rien n'en vient : au bout de ce temps, il ne viendra pas.
constexpr int ATTENDRE_MS = 1500;
constexpr std::chrono::seconds SILENCE(2);

#if !TARGET_OS_IPHONE
std::string nom_du_micro() { return "Microphone"; }
double retard_du_micro() { return 0; }
#endif

}  // namespace

std::vector<DescriptionEntree> EntreePoussee::lister() { return {{"micro", nom_du_micro(), 2, {48000}}}; }

// Ouverte ici, et pas dans demarrer : c'est au premier tampon qu'on apprend sa fréquence et ses canaux.
RefusEntree EntreePoussee::ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) {
    fermer();
    if (!id.empty() && id != "micro") {
        pourquoi = "The input \"" + id + "\" is not here";
        return RefusEntree::absente;
    }
    frequence_.store(0);
    demandee_ = true;
    if (!demander_ || !demander_(true)) {
        pourquoi = "The app could not open the microphone";
        fermer();
        return RefusEntree::ne_s_ouvre_pas;
    }
    for (int ms = 0; ms < ATTENDRE_MS && frequence_.load(std::memory_order_acquire) <= 0; ms += 5) std::this_thread::sleep_for(std::chrono::milliseconds(5));
    const double f = frequence_.load(std::memory_order_acquire);
    if (f < 8000) {
        pourquoi = "Nothing comes from the microphone";
        fermer();
        return RefusEntree::ne_s_ouvre_pas;
    }
    ouverte = ouverte_ = {"micro", nom_du_micro(), f, bloc_.load(), std::clamp(canaux_.load(), 1u, 2u), static_cast<std::uint32_t>(std::lround(std::max(retard_du_micro(), 0.0) * f))};
    return RefusEntree::aucun;
}

RefusEntree EntreePoussee::demarrer(Arrivee& arrivee, std::string&) {
    depuis_ = std::chrono::steady_clock::now();
    vers_.store(&arrivee, std::memory_order_release);
    return RefusEntree::aucun;
}

void EntreePoussee::fermer() {
    if (!demandee_) return;
    demandee_ = false;
    // Au retour, la coque n'apporte plus rien.
    if (demander_) demander_(false);
    vers_.store(nullptr);
}

Entree::Change EntreePoussee::changement() {
    if (!demandee_ || vers_.load() == nullptr) return Change::rien;
    const auto ici = std::chrono::steady_clock::now();
    if (const std::uint32_t d = donnes_.load(std::memory_order_relaxed); d != vus_) {
        vus_ = d;
        depuis_ = ici;
    } else if (ici - depuis_ > SILENCE) {
        return Change::partie;
    }
    // Un autre micro a pris la place (un casque branché), à une autre fréquence ou avec d'autres canaux.
    const bool autre = std::fabs(frequence_.load(std::memory_order_relaxed) - ouverte_.frequence) > 0.5 || std::clamp(canaux_.load(std::memory_order_relaxed), 1u, 2u) != ouverte_.canaux;
    return autre ? Change::a_rouvrir : Change::rien;
}

void EntreePoussee::donner(const float* const* trames, std::uint32_t n, std::uint32_t canaux, double frequence, std::uint64_t heure) noexcept [[clang::nonblocking]] {
    if (n == 0 || canaux == 0 || trames == nullptr || trames[0] == nullptr) return;
    donnes_.fetch_add(1, std::memory_order_relaxed);
    bloc_.store(n, std::memory_order_relaxed);
    canaux_.store(canaux, std::memory_order_relaxed);
    frequence_.store(frequence, std::memory_order_release);
    Arrivee* const vers = vers_.load(std::memory_order_acquire);
    // Ce qui vient d'un autre micro que celui qu'on a ouvert attend qu'on le rouvre.
    if (vers == nullptr || std::fabs(frequence - ouverte_.frequence) > 0.5) return;
    const float* droite = canaux > 1 && trames[1] != nullptr ? trames[1] : trames[0];
    vers->recevoir(trames[0], droite, 1, n, heure != 0 ? heure : tops_horloge());
}

}  // namespace atelier::materiel
