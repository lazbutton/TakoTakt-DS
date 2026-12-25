// TakoTakt Atelier : la sortie muette (voir sortie_muette.h).
#include "materiel/sortie_muette.h"

#include <algorithm>
#include <chrono>

namespace atelier::materiel {

namespace {

const char* const ID = "muette";
const std::vector<Plage> PLAGES = {{44100, 44100}, {48000, 48000}, {88200, 88200}, {96000, 96000}};

}  // namespace

std::vector<Description> SortieMuette::lister() { return {{ID, "No sound", frequences_usuelles(PLAGES)}}; }

Ouverte SortieMuette::prevue(const Choix& choix) {
    return {ID, frequence_retenue(choix.frequence > 0 ? choix.frequence : 48000, PLAGES),
            choix.bloc > 0 ? std::clamp(choix.bloc, 16u, 4096u) : 512u, 0};
}

bool SortieMuette::ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) {
    fermer();
    if (!choix.id.empty() && choix.id != ID) {
        pourquoi = "la sortie « " + choix.id + " » n'est pas là";
        return false;
    }
    ouverte = ouverte_ = prevue(choix);
    tampon_.assign(static_cast<std::size_t>(ouverte_.bloc) * 2, 0);
    return true;
}

bool SortieMuette::demarrer(Rappel& rappel, std::string&) {
    tourne_.store(true);
    fil_ = std::thread([this, &rappel] { tourner(rappel); });
    return true;
}

void SortieMuette::fermer() {
    tourne_.store(false);
    if (fil_.joinable()) fil_.join();
}

void SortieMuette::tourner(Rappel& rappel) {
    using horloge = std::chrono::steady_clock;
    const std::chrono::duration<double> duree(ouverte_.bloc / ouverte_.frequence);
    horloge::time_point suivant = horloge::now();
    while (tourne_.load()) {
        rappel.remplir({tampon_.data(), 2}, {tampon_.data() + 1, 2}, ouverte_.bloc);
        suivant += std::chrono::duration_cast<horloge::duration>(duree);
        // Une machine trop chargée a pu prendre du retard : elle ne se rattrape pas d'un coup.
        if (suivant < horloge::now() - std::chrono::milliseconds(100)) suivant = horloge::now();
        std::this_thread::sleep_until(suivant);
    }
}

}  // namespace atelier::materiel
