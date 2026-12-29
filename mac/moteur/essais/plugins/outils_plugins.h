// TakoTakt Atelier : de quoi essayer les plugins. Le plugin d'essai (vst3/essai.cpp), ses dossiers, son état.
//
// AUCUN AUTRE PLUGIN NE SE CHARGE ICI : sans la carte son, le moteur ne cherche que là où un essai le lui dit
// (plugins/liste.h), et DesPlugins ne sait dire que des dossiers de build/.
#pragma once

#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

#include <mach-o/dyld.h>

#include "essai.h"
#include "outils/lecture.h"
#include "plugins/etat.h"
#include "plugins/liste.h"
#include "plugins/loge.h"
#include "plugins/plugin.h"

namespace atelier::essais {

inline const std::string GAIN = "54414B4F455353414947414E00000001";
inline const std::string MONO = "54414B4F45535341494D4F4E00000003";
inline const std::string BOUTONS = "54414B4F4553534149424F5500000001";       // vst3/boutons.cpp
inline const std::string SYNTHE = "54414B4F455353414953594E00000001";        // vst3/synthe.cpp
inline const std::string INCONNU = "00112233445566778899AABBCCDDEEFF";
inline constexpr int RETARD_DU_PLUGIN = 8192;       // à fond

// build/<le moteur>/plugins/<dossier>
inline std::string plugins_de(const std::string& dossier) {
    char entier[PATH_MAX];
    const std::string ici = chemin_moteur().substr(0, chemin_moteur().rfind('/')) + "/plugins/" + dossier;
    return realpath(ici.c_str(), entier) != nullptr ? entier : ici;
}

// Le temps d'un essai, un moteur sans carte cherche ses plugins là, et garde sa liste dans un dossier à lui.
struct DesPlugins {
    Dossier garde;
    explicit DesPlugins(const std::vector<std::string>& dossiers = {"essai"}) {
        std::string tous;
        for (const std::string& d : dossiers) tous += (tous.empty() ? "" : ":") + (d[0] == '/' ? d : plugins_de(d));
        setenv("ATELIER_PLUGINS", tous.c_str(), 1);
        setenv("ATELIER_PLUGINS_GARDE", garde.chemin.c_str(), 1);
    }
    ~DesPlugins() {
        unsetenv("ATELIER_PLUGINS");
        unsetenv("ATELIER_PLUGINS_GARDE");
    }
};

// L'état du plugin « Gain » : ses trois réglages, de 0 à 1.
inline std::vector<std::uint8_t> etat_du_gain(double gain, double retard = 0, double folie = 0, const std::string& id = GAIN) {
    const double v[3] = {gain, retard, folie};
    std::vector<std::uint8_t> o(sizeof v);
    std::memcpy(o.data(), v, sizeof v);
    return plugins::ecrire_etat(id, o, {});
}
struct ReglagesDuGain {
    double gain = -1, retard = -1, folie = -1;
};
inline ReglagesDuGain reglages_du_gain(const std::vector<std::uint8_t>& etat) {
    plugins::EtatLu lu;
    ReglagesDuGain r;
    if (!plugins::lire_etat(etat, lu) || lu.calcul.size() != 24) return r;
    std::memcpy(&r, lu.calcul.data(), 24);
    return r;
}

inline plugins::Trouve le_plugin(const std::string& id) {
    if (id == SYNTHE) return {id, "Essai Synth", "TakoTakt", "1.0.0", "Instrument|Synth", plugins_de("synthes") + "/Synthe.vst3"};
    if (id == BOUTONS) return {id, "Essai Buttons", "TakoTakt", "1.0.0", "Fx", plugins_de("boutons") + "/Boutons.vst3"};
    return {id, id == MONO ? "Essai Mono" : "Éssai Gain", "TakoTakt", "1.2.3", "Fx", plugins_de("essai") + "/Essai.vst3"};
}

// Le plugin de cette classe, prêt à poser dans une loge, dans cet état.
inline std::unique_ptr<plugins::Plugin> charge(const std::string& id, const std::vector<std::uint8_t>& etat = {}, double frequence = 48000) {
    std::string pourquoi;
    auto p = plugins::Plugin::charger(le_plugin(id), frequence, false, pourquoi, id == SYNTHE);
    if (p == nullptr) echec(__FILE__, __LINE__, "le plugin d'essai ne se charge pas : " + pourquoi);
    else if (!etat.empty() && !p->donner(etat, pourquoi)) echec(__FILE__, __LINE__, "le plugin d'essai refuse son état : " + pourquoi);
    if (p != nullptr && p->demande_a_repartir()) p->relancer();
    return p;
}

// Les paquets .vst3 chargés dans ce programme-ci.
inline int paquets_charges() {
    int n = 0;
    for (std::uint32_t i = 0; i < _dyld_image_count(); i++) n += std::strstr(_dyld_get_image_name(i), ".vst3/") != nullptr ? 1 : 0;
    return n;
}

}  // namespace atelier::essais
