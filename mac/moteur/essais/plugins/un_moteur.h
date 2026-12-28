// TakoTakt Atelier : le moteur entier dans l'essai, avec ce qu'il dit des plugins, et un petit morceau qui en porte un.
#pragma once

#include <chrono>
#include <cstddef>
#include <cstdint>
#include <string>
#include <thread>
#include <type_traits>
#include <variant>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "protocole_gen.h"
#include "registre_gen.h"

namespace atelier::essais {

namespace id = reg::id;
inline constexpr std::uint8_t PLUGIN = reg::code_module::plugin;

enum Presence : int { MANQUE, LA, REFUSE, ECARTE, ATTEND };

struct UnMoteur : Regie {
    // « exemples » : les modules d'exemple de l'ossature, comme pour Regie ; les vrais ont des LFO qui tournent.
    explicit UnMoteur(bool comme_l_export = false, bool exemples = true) : Regie(48000, 512, exemples, comme_l_export) {
        noter_les(dits);
        noter_les(etats);
        noter_les(erreurs);
        noter_les(listes);
        noter_les(fenetres);
        noter_les(changes);
    }
    // Des rondes jusqu'à ce que « bon » soit vrai.
    template <typename F>
    bool attendre(F bon) {
        for (int ms = 0; ms < 30000; ms += 5) {
            moteur->ronde();
            if (bon()) return true;
            std::this_thread::sleep_for(std::chrono::milliseconds(5));
        }
        return false;
    }
    bool la(int presence) {
        return attendre([&] { return !dits.empty() && dits.back().presence == presence; });
    }
    std::vector<std::uint8_t> etat_de(std::uint8_t tranche, std::uint8_t emplacement) {
        etats.clear();
        dire(msg::PluginEtatLire{tranche, emplacement});
        moteur->ronde();
        if (etats.size() == 1 && etats[0].tranche == tranche && etats[0].emplacement == emplacement) return etats[0].etat.octets;
        echec(__FILE__, __LINE__, "l'état n'est pas venu");
        return {};
    }
    banc::Signal bout(std::size_t n) const { return {g.end() - static_cast<std::ptrdiff_t>(n), g.end()}; }

    std::vector<msg::PluginDit> dits;
    std::vector<msg::PluginEtatDit> etats;
    std::vector<msg::Erreur> erreurs;
    std::vector<msg::Plugins> listes;
    std::vector<msg::PluginFenetre> fenetres;
    std::vector<msg::PluginChange> changes;
};

// Une piste, une note par temps, et ce plugin dans son troisième emplacement (vide : pas même l'effet).
inline std::vector<msg::Message> un_morceau(const std::string& plugin, const std::vector<std::uint8_t>& etat, std::uint8_t tranche = 0) {
    std::vector<msg::Message> m = {msg::ProjetDebut{}};
    if (!plugin.empty()) {
        m.push_back(msg::Effet{tranche, 2, PLUGIN});
        m.push_back(msg::Plugin{tranche, 2, plugin});
        if (!etat.empty()) m.push_back(msg::PluginEtat{tranche, 2, {etat}});
    }
    m.push_back(msg::Reglage{0, 0, id::motif_suit, 0});
    for (std::uint16_t p = 0; p < 16; p += 4) {
        m.push_back(msg::Reglage{0, p, id::pas_actif, 1});
        m.push_back(msg::Reglage{0, p, id::pas_note, 60});
    }
    m.push_back(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    m.push_back(msg::ProjetFin{});
    return m;
}

template <typename Dire>
void chacun(const std::vector<msg::Message>& messages, Dire dire) {
    for (const msg::Message& m : messages)
        std::visit([&dire](const auto& x) {
            if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, std::monostate>) dire(x);
        }, m);
}
inline void dire_tout(UnMoteur& vers, const std::vector<msg::Message>& messages) {
    chacun(messages, [&vers](const auto& x) { vers.dire(x); });
}
inline void dire_tout(App& vers, const std::vector<msg::Message>& messages) {
    chacun(messages, [&vers](const auto& x) { vers.envoyer(x); });
}

}  // namespace atelier::essais
