// TakoTakt Atelier : l'entrée du moteur sans son (voir entree_essai.h).
#include "materiel/entree_essai.h"

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <string>
#include <vector>

#include "materiel/ancre.h"

namespace atelier::materiel {

std::vector<DescriptionEntree> EntreeEssai::lister() { return {{"cable", "Loopback", 2, {48000}}, {"cable-mono", "Loopback mono", 1, {48000}}}; }

RefusEntree EntreeEssai::ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) {
    fermer();
    for (const DescriptionEntree& d : lister())
        if (d.id == (id.empty() ? celle_du_systeme() : id)) {
            ouverte = ouverte_ = {d.id, d.nom, 48000, BLOC, d.canaux, RETARD};
            return RefusEntree::aucun;
        }
    pourquoi = "The input \"" + id + "\" is not here";
    return RefusEntree::absente;
}

RefusEntree EntreeEssai::demarrer(Arrivee& arrivee, std::string&) {
    tourne_.store(true);
    fil_ = std::thread([this, &arrivee] { tourner(arrivee); });
    return RefusEntree::aucun;
}

void EntreeEssai::fermer() {
    tourne_.store(false);
    if (fil_.joinable()) fil_.join();
}

void EntreeEssai::tourner(Arrivee& vers) {
    using horloge = std::chrono::steady_clock;
    const double s_par_top = secondes_par_top(), ecart = de_steady_a_mach(), f = ouverte_.frequence;
    const auto secondes = [ecart](horloge::time_point t) { return std::chrono::duration<double>(t.time_since_epoch()).count() + ecart; };
    const auto duree = std::chrono::duration<double>(BLOC / f);
    std::vector<float> tampon(2 * static_cast<std::size_t>(BLOC));
    horloge::time_point entre = horloge::now();         // la première trame du tampon qui vient entre dans la carte à cette heure
    while (tourne_.load()) {
        // Il est entré en entier, et la sortie a écrit bien plus loin que lui.
        std::this_thread::sleep_until(entre + std::chrono::duration_cast<horloge::duration>(duree));
        for (std::uint32_t i = 0; i < BLOC; i++) {
            float* t = &tampon[2 * static_cast<std::size_t>(i)];
            if (cable_) cable_->lire(secondes(entre) + (static_cast<double>(i) - RETARD) / f, t);
            if (ouverte_.canaux == 1) t[0] = (t[0] + t[1]) / 2;
        }
        vers.recevoir(tampon.data(), tampon.data() + (ouverte_.canaux == 1 ? 0 : 1), 2, BLOC, static_cast<std::uint64_t>(secondes(entre) / s_par_top + 0.5));
        entre += std::chrono::duration_cast<horloge::duration>(duree);
        // Une machine trop chargée a pris du retard : elle ne se rattrape pas d'un coup.
        if (entre < horloge::now() - std::chrono::milliseconds(200)) entre = horloge::now();
    }
}

}  // namespace atelier::materiel
