// TakoTakt Atelier : un kit chargé pendant que la batterie joue (S49).
//
// L'app dit un kit en une centaine de messages : ses effets, ses fils, ses réglages. Le fil du son les prend où il en
// est, tous dans le même tour ou en deux fois, n'importe où. C'est là que tout le moteur se taisait, une fois sur trente
// sur une machine chargée : le plan des fils changeait sous une frappe, et un fût lisait le réglage d'un autre.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <fstream>
#include <iterator>
#include <string>
#include <vector>

#include "essai.h"
#include "garde/rejouer.h"
#include "lien/regie.h"
#include "outils/son.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr std::uint8_t BATTERIE = atelier::PISTE_BATTERIE;

outils::Son lire_le_kit(const std::string& nom) {
    std::ifstream f(std::string(ATELIER_VECTEURS) + "/../../sons/kits/" + nom + ".json");
    const std::string texte((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    outils::Son s;
    std::string pourquoi;
    if (!outils::lire_son(texte, s, pourquoi)) echec(__FILE__, __LINE__, nom + " : " + pourquoi);
    return s;
}

// Ce que l'app envoie pour poser ce kit, ou pour le défaire (tout à ses valeurs par défaut, comme d'un projet nu).
std::vector<msg::Message> poser(const outils::Son& s) {
    std::vector<msg::Message> m;
    msg::Reglages lot{BATTERIE, {}};
    for (std::size_t e = 0; e < s.effets.size(); e++) {
        if (s.effets[e].sorte == 0) continue;
        m.emplace_back(msg::Effet{BATTERIE, static_cast<std::uint8_t>(e), s.effets[e].sorte});
        for (const outils::Valeur& v : s.effets[e].reglages) lot.valeurs.push_back({static_cast<std::uint16_t>(e), v.id, v.valeur});
    }
    for (std::size_t k = 0; k < s.fils.size(); k++) {
        if (s.fils[k].source == 255) continue;
        m.emplace_back(msg::Fil{BATTERIE, static_cast<std::uint16_t>(k), s.fils[k].source, s.fils[k].cible_rang, s.fils[k].cible});
        for (const outils::Valeur& v : s.fils[k].reglages) lot.valeurs.push_back({static_cast<std::uint16_t>(k), v.id, v.valeur});
    }
    for (std::size_t k = 0; k < s.macros.size(); k++)
        for (const outils::Valeur& v : s.macros[k].reglages) lot.valeurs.push_back({static_cast<std::uint16_t>(k), v.id, v.valeur});
    for (std::size_t f = 0; f < s.futs.size(); f++)
        for (const outils::Valeur& v : s.futs[f]) lot.valeurs.push_back({static_cast<std::uint16_t>(f), v.id, v.valeur});
    m.emplace_back(lot);
    return m;
}
std::vector<msg::Message> defaire(const outils::Son& s) {
    std::vector<msg::Message> m;
    msg::Reglages lot{BATTERIE, {}};
    for (std::size_t e = 0; e < s.effets.size(); e++)
        if (s.effets[e].sorte != 0) m.emplace_back(msg::Effet{BATTERIE, static_cast<std::uint8_t>(e), 0});
    for (std::size_t k = 0; k < s.fils.size(); k++)
        if (s.fils[k].source != 255) m.emplace_back(msg::Fil{BATTERIE, static_cast<std::uint16_t>(k), 255, 0, 0});
    for (std::size_t f = 0; f < s.futs.size(); f++)
        for (const outils::Valeur& v : s.futs[f]) lot.valeurs.push_back({static_cast<std::uint16_t>(f), v.id, reg::trouver(v.id)->defaut});
    m.emplace_back(lot);
    return m;
}

// Le kit posé sur rien, défait, puis défait et reposé d'un trait (écouter un kit, puis le charger) ; la suite coupée en
// deux à chaque endroit possible : ce qui précède dans un tour, le reste dans le suivant. Tous les fûts frappent à
// chaque morceau, et le garde-fou n'a rien à écarter.
void couper_partout(const char* nom) {
    const outils::Son s = lire_le_kit(nom);
    const std::vector<msg::Message> pose = poser(s), defait = defaire(s);
    Regie r(48000, 64);
    r.dire(msg::Reglages{GENERAL, {{0, reg::id::general_continu, 1}}});
    auto frapper = [&] {
        for (std::uint8_t f = 0; f < FUTS; f++) r.dire(msg::Frappe{f, 110});
    };
    std::uint32_t avant = 0;
    for (int cas = 0; cas < 3; cas++) {
        std::vector<msg::Message> suite;
        if (cas > 0) suite = defait;
        if (cas != 1) suite.insert(suite.end(), pose.begin(), pose.end());
        for (std::size_t ou = 0; ou <= suite.size(); ou++) {
            const std::size_t ici = r.g.size();
            for (const msg::Message& m : cas > 0 ? pose : defait) dire(r, m);
            frapper();
            r.rendre(4);
            for (std::size_t k = 0; k < suite.size(); k++) {
                if (k == ou) {
                    frapper();
                    r.rendre(1);
                }
                dire(r, suite[k]);
            }
            frapper();
            r.rendre(12);
            const std::string quoi = std::string(nom) + ", cas " + std::to_string(cas) + ", coupé à " + std::to_string(ou) + " sur " + std::to_string(suite.size());
            const std::uint32_t ecartes = r.moteur->atelier().ecartes();
            if (ecartes != avant) echec(__FILE__, __LINE__, quoi + " : le garde-fou a dû jouer");
            avant = ecartes;
            double crete = 0;
            for (std::size_t i = r.g.size() - 512; i < r.g.size(); i++) crete = std::max(crete, std::fabs(r.g[i]));
            if (!(crete > 1e-3)) echec(__FILE__, __LINE__, quoi + " : plus rien ne s'entend");
            VERIFIER(std::all_of(r.g.begin() + static_cast<std::ptrdiff_t>(ici), r.g.end(), [](double x) { return std::isfinite(x); }));
        }
    }
}

}  // namespace

// Les deux qui rendaient le moteur muet : Poussière (le hasard de la claque) et Forge (l'accord du métal).
ESSAI(garde_un_kit_charge_pendant_que_la_batterie_joue) {
    couper_partout("poussiere");
    couper_partout("forge");
}
ESSAI_DE_MESURE(garde_les_autres_kits_charges_pendant_que_la_batterie_joue) {
    for (const char* nom : {"beton", "cabane", "crypte", "neon", "orage", "velours"}) couper_partout(nom);
}
