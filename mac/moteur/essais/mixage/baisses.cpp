// TakoTakt Atelier : ce que les effets de dynamique et les LFO disent d'eux-mêmes à l'écran.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// La plus forte baisse que relève le moteur pour l'effet du premier emplacement du général, sur ce son.
double baisse(const std::string& module, const std::vector<std::pair<std::string, double>>& reglages, double amplitude) {
    Atelier m(OptionsAtelier{48000, 0, 1});
    m.projet_debut();
    m.poser_effet(GENERAL, 0, static_cast<std::uint8_t>(reg::trouver(std::string_view(module + ".melange"))->code >> 8));
    for (const auto& [id, v] : reglages) m.regler(GENERAL, 0, reg::trouver(std::string_view(id))->code, v);
    m.projet_fin();
    m.a_l_arret();
    const Signal s = sinus(1000, amplitude, 48000, 48000);
    Signal t(2 * s.size());
    for (std::size_t i = 0; i < s.size(); i++) t[2 * i] = t[2 * i + 1] = s[i];
    m.ajouter(t.data(), s.size());
    double pire = 0;
    Releve r;
    while (m.relever(r)) pire = std::max(pire, static_cast<double>(r.baisses[GENERAL][0]));
    return pire;
}

}  // namespace

ESSAI(baisses_de_chaque_effet_de_dynamique) {
    // Un sinus à −10 dB, 4 pour 1 au-dessus de −20 : 7,5 dB. Une porte au seuil de −20 : ouverte à −10, fermée à
    // −40 (sa plage). Un limiteur à −12 : un peu plus de 2 dB (sa marge).
    const std::vector<std::pair<std::string, double>> comp = {{"compresseur.seuil", -20}, {"compresseur.taux", 4}, {"compresseur.genou", 0}};
    VERIFIER_PROCHE(baisse("compresseur", comp, std::pow(10.0, -0.5)), 7.5, 0.2);
    VERIFIER(baisse("compresseur", comp, 0.01) == 0);
    VERIFIER_PROCHE(baisse("limiteur", {{"limiteur.plafond", -12}}, std::pow(10.0, -0.5)), 2.15, 0.1);
    VERIFIER_PROCHE(baisse("porte", {{"porte.seuil", -20}, {"porte.plage", -30}}, 0.01), 30, 0.1);
    VERIFIER(baisse("saturation", {}, 0.5) == 0);
}

ESSAI(modulations_la_phase_d_un_lfo_avance) {
    // Un LFO à 2 Hz sur une voix : sa phase fait un cycle par demi-seconde ; sans voix, il ne tourne pas.
    Etabli e;
    e.regler(0, "lfo1.vitesse", 2);
    e.fil(0, 0, reg::source::lfo1, "filtre1.coupure", 10);
    e.moteur().ecouter(0, false);
    e.note(0, 60, 100);
    e.rendre(0.1);
    Releve r, avant;
    while (e.moteur().relever(r)) avant = r;
    double tours = 0;
    std::uint64_t debut = avant.trame;
    for (int k = 0; k < 10; k++) {
        e.rendre(0.1);
        while (e.moteur().relever(r)) {
            const double pas = r.modulations.phases[0] - avant.modulations.phases[0];
            VERIFIER(r.modulations.phases[0] >= 0 && r.modulations.phases[0] < 1);
            tours += pas < 0 ? pas + 1 : pas;
            avant = r;
        }
    }
    VERIFIER_PROCHE(tours, 2 * static_cast<double>(avant.trame - debut) / 48000, 1e-6);
    VERIFIER(avant.modulations.phases[1] == -1);
    e.relacher(0, 60);
    e.rendre(3);
    while (e.moteur().relever(r)) avant = r;
    VERIFIER(avant.modulations.phases[0] == -1);
}
