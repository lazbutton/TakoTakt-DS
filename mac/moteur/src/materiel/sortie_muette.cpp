// TakoTakt Atelier : la sortie muette (voir sortie_muette.h).
#include "materiel/sortie_muette.h"

#include <algorithm>
#include <chrono>

#include "materiel/ancre.h"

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
    const double s_par_top = secondes_par_top(), ecart = de_steady_a_mach();
    horloge::time_point suivant = horloge::now();
    while (tourne_.load()) {
        // Ce bloc sortirait de la carte quand celui d'avant a fini de jouer.
        const double sort = std::chrono::duration<double>((suivant + duree).time_since_epoch()).count() + ecart;
        rappel.sortira(static_cast<std::uint64_t>(sort / s_par_top + 0.5));
        rappel.remplir({tampon_.data(), 2}, {tampon_.data() + 1, 2}, ouverte_.bloc);
        cable_->envoyer(tampon_.data(), ouverte_.bloc, ouverte_.frequence, sort);
        suivant += std::chrono::duration_cast<horloge::duration>(duree);
        // Une machine trop chargée a pu prendre du retard : elle ne se rattrape pas d'un coup.
        if (suivant < horloge::now() - std::chrono::milliseconds(100)) suivant = horloge::now();
        std::this_thread::sleep_until(suivant);
    }
}

}  // namespace atelier::materiel
