// TakoTakt Atelier : chercher les plugins. Chacun se présente dans un programme à part : le moteur n'en charge aucun, et
// ceux qui plantent ou se figent en se présentant ne font rien tomber.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdlib>
#include <fstream>
#include <string>
#include <thread>
#include <vector>

#include <sys/stat.h>

#include "essai.h"
#include "lien/regie.h"
#include "plugins/liste.h"
#include "plugins/outils_plugins.h"
#include "plugins/recherche.h"

using namespace atelier;
using namespace atelier::essais;
using namespace std::chrono_literals;

namespace {

// Fait des rondes jusqu'à ce que « bon » soit vrai ; faux : trop long.
template <typename F>
bool attendre(Regie& r, F bon) {
    for (int ms = 0; ms < 30000; ms += 5) {
        r.moteur->ronde();
        if (bon()) return true;
        std::this_thread::sleep_for(5ms);
    }
    return false;
}

plugins::Paquet regarde(const std::string& chemin, std::chrono::milliseconds patience = plugins::PATIENCE) {
    plugins::Paquet p{chemin, 0, {}, {}};
    const std::atomic<bool> arret{false};
    plugins::regarder(p, patience, arret);
    return p;
}

// Un paquet .vst3 qui se dit dans un moduleinfo.json : celui-là, sous un autre nom.
void paquet_qui_se_dit(const std::string& de, const std::string& vers, const std::string& json) {
    VERIFIER(std::system(("cp -R '" + de + "' '" + vers + "' && mkdir -p '" + vers + "/Contents/Resources'").c_str()) == 0);
    std::ofstream(vers + "/Contents/Resources/moduleinfo.json") << json;
}

}  // namespace

ESSAI(plugins_se_cherchent_sans_se_charger) {
    const DesPlugins ici({"essai", "casses"});
    const int avant = paquets_charges();
    {
        Regie r;
        std::vector<msg::Plugins> dits;
        r.noter_les(dits);
        r.dire(msg::PluginsLire{0});
        VERIFIER(!dits.empty() && dits[0].cherche == 1 && dits[0].total == 3 && dits[0].dossiers.size() == 2);
        VERIFIER(attendre(r, [&] { return dits.back().cherche == 0; }));
        const msg::Plugins& fin = dits.back();
        VERIFIER(fin.faits == 3 && fin.trouves.size() == 2 && fin.refuses.size() == 2);
        if (fin.trouves.size() != 2 || fin.refuses.size() != 2) return;
        // Par éditeur, puis par nom ; un accent arrive entier, et le synthé du même paquet n'y est pas.
        VERIFIER_TEXTE(fin.trouves[0].nom, "Essai Mono");
        VERIFIER_TEXTE(fin.trouves[1].nom, "Éssai Gain");
        VERIFIER(fin.trouves[1].id == GAIN && fin.trouves[1].editeur == "TakoTakt" && fin.trouves[1].version == "1.2.3" && fin.trouves[1].genres == "Fx|Tools");
        VERIFIER(fin.trouves[1].chemin == plugins_de("essai") + "/Essai.vst3");
        for (const msg::PluginRefuse& x : fin.refuses)
            VERIFIER_TEXTE(x.pourquoi, x.chemin.find("Plante") != std::string::npos ? "It crashed while being scanned" : "It refused to start");
    }
    // Rien de tout cela n'est entré dans ce programme-ci.
    VERIFIER(paquets_charges() == avant);
    // Un autre moteur : la liste est gardée, rien n'est regardé de nouveau, pas même ceux qui avaient planté.
    Regie r;
    std::vector<msg::Plugins> dits;
    r.noter_les(dits);
    r.dire(msg::PluginsLire{0});
    VERIFIER(dits.size() == 1 && dits[0].cherche == 0 && dits[0].total == 0 && dits[0].trouves.size() == 2 && dits[0].refuses.size() == 2);
    // Sauf si on le demande.
    r.dire(msg::PluginsLire{1});
    VERIFIER(dits.size() == 2 && dits[1].cherche == 1 && dits[1].total == 3);
    VERIFIER(attendre(r, [&] { return dits.back().cherche == 0; }) && dits.back().trouves.size() == 2);
}

ESSAI(plugins_un_essai_ne_voit_jamais_ceux_du_mac) {
    // Sans la carte son, un moteur ne cherche nulle part s'il ne lui est rien dit. C'est ce qui tient la promesse.
    VERIFIER(plugins::lieux(false).dossiers.empty() && plugins::lieux(false).garde.empty());
    VERIFIER(plugins::lieux(true).dossiers.size() == 2);
    Regie r;
    std::vector<msg::Plugins> dits;
    r.noter_les(dits);
    r.dire(msg::PluginsLire{1});
    VERIFIER(dits.size() == 1 && dits[0].cherche == 0 && dits[0].dossiers.empty() && dits[0].trouves.empty());
}

ESSAI(plugins_ce_qui_change_se_regarde_ce_qui_part_s_oublie) {
    Dossier d;
    mkdir((d / "Editeur").c_str(), 0755);
    VERIFIER(std::system(("cp -R '" + plugins_de("essai") + "/Essai.vst3' '" + d / "Editeur/A.vst3" + "'").c_str()) == 0);
    // Un dossier qui se contient lui-même ne se parcourt pas sans fin.
    VERIFIER(std::system(("ln -s .. '" + d / "Editeur/encore" + "'").c_str()) == 0);
    plugins::Liste liste;
    VERIFIER(!liste.lire(d.chemin));
    std::vector<plugins::Paquet> ici = plugins::parcourir({d.chemin});
    VERIFIER(ici.size() == 1 && ici[0].date > 0 && ici[0].chemin == d / "Editeur/A.vst3");
    std::vector<plugins::Paquet> neufs = liste.a_regarder(ici, false);
    VERIFIER(neufs.size() == 1);
    if (neufs.size() != 1) return;
    neufs[0].plugins = {le_plugin(GAIN)};
    liste.retenir(neufs[0]);
    liste.ecarter(MONO, "It crashed the sound engine");
    liste.ecrire();
    // Relue : la même.
    plugins::Liste autre;
    VERIFIER(autre.lire(d.chemin) && autre.trouver(GAIN) != nullptr && autre.trouver(MONO) == nullptr);
    VERIFIER_TEXTE(autre.ecarte(MONO), "It crashed the sound engine");
    VERIFIER(autre.a_regarder(ici, false).empty() && autre.trouver(GAIN)->nom == "Éssai Gain");
    // Mis à jour : à regarder. Parti : oublié. Tout refaire : ce qui était écarté a de nouveau sa chance.
    ici[0].date += 1000;
    VERIFIER(autre.a_regarder(ici, false).size() == 1 && !autre.ecarte(MONO).empty());
    VERIFIER(autre.lire(d.chemin) && autre.a_regarder({}, false).empty() && autre.trouver(GAIN) == nullptr);
    VERIFIER(autre.lire(d.chemin) && autre.a_regarder(ici, true).size() == 1 && autre.ecarte(MONO).empty());
    // Un fichier abîmé n'est qu'une liste à refaire.
    std::ofstream(d / "plugins.json") << "{\"version\": 1, \"paquets\": [{";
    VERIFIER(!autre.lire(d.chemin) && autre.trouves().empty());
}

ESSAI(plugins_un_paquet_qui_se_dit_ne_se_charge_pas) {
    // Celui-ci planterait en se chargeant : son moduleinfo.json suffit. Les fantaisies de Steinberg comprises.
    Dossier d;
    paquet_qui_se_dit(plugins_de("casses") + "/Plante.vst3", d / "Dit.vst3", R"({
  // un commentaire, et "des guillemets"
  "Name": "Dit", "Factory Info": { "Vendor": "Éditeur, \"le\" bon", },
  "Classes": [
    { "CID": "aabbccddeeff00112233445566778899", "Category": "Audio Module Class", "Name": "Dit // Delay", "Vendor": "", "Version": "2.0",
      "Sub Categories": [ "Fx", "Delay", ], /* et là */ },
    { "CID": "AABBCCDDEEFF0011223344556677889A", "Category": "Audio Module Class", "Name": "Synth", "Sub Categories": ["Instrument"] },
    { "CID": "AABBCCDDEEFF0011223344556677889B", "Category": "Component Controller Class", "Name": "Dit" },
  ],
})");
    plugins::Paquet p = regarde(d / "Dit.vst3");
    // L'effet et le synthé (S641) ; la moitié qui montre n'en est pas un.
    VERIFIER(p.pourquoi.empty() && p.plugins.size() == 2);
    if (p.plugins.size() != 2) return;
    VERIFIER(p.plugins[1].nom == "Synth" && plugins::est_un_synthe(p.plugins[1].genres) && !plugins::est_un_effet(p.plugins[1].genres));
    VERIFIER_TEXTE(p.plugins[0].id, "AABBCCDDEEFF00112233445566778899");
    VERIFIER_TEXTE(p.plugins[0].nom, "Dit // Delay");
    VERIFIER_TEXTE(p.plugins[0].editeur, "Éditeur, \"le\" bon");
    VERIFIER_TEXTE(p.plugins[0].genres, "Fx|Delay");
    // Illisible, ou sans identifiant : il se présente lui-même, et celui-là plante.
    for (const char* json : {"{ \"Classes\": [ { \"CID\": ", "{ \"Classes\": [ { \"CID\": \"12\", \"Category\": \"Audio Module Class\", \"Name\": \"x\" } ] }", "{}"}) {
        std::ofstream(d / "Dit.vst3/Contents/Resources/moduleinfo.json") << json;
        VERIFIER_TEXTE(regarde(d / "Dit.vst3").pourquoi, "It crashed while being scanned");
    }
    // Un paquet vide, ou pour un autre processeur (son programme n'en est pas un) : dit, sans rien lancer.
    mkdir((d / "Vide.vst3").c_str(), 0755);
    VERIFIER_TEXTE(regarde(d / "Vide.vst3").pourquoi, "There is no program inside");
}

ESSAI(plugins_un_plugin_fige_est_abandonne) {
    const auto avant = std::chrono::steady_clock::now();
    VERIFIER_TEXTE(regarde(plugins_de("muet") + "/Muet.vst3", 300ms).pourquoi, "It did not answer in time");
    VERIFIER(std::chrono::steady_clock::now() - avant < 20s);
    // Et une recherche qu'on abandonne n'attend pas les 30 secondes qu'elle lui laisserait.
    plugins::Recherche r;
    r.lancer(plugins::parcourir({plugins_de("muet")}));
    std::this_thread::sleep_for(50ms);
    VERIFIER(r.en_cours() && r.prendre().empty());
    r.abandonner();
    VERIFIER(!r.en_cours() && std::chrono::steady_clock::now() - avant < 25s);
}
