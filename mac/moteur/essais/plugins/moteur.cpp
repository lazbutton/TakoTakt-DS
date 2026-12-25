// TakoTakt Atelier : les plugins dans le moteur entier, mené par ses messages. Les poser, leur état, ceux qui manquent,
// l'export ; et le moteur qui tombe avec un plugin, puis se relève sans lui.
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <string>
#include <thread>
#include <type_traits>
#include <variant>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "plugins/outils_plugins.h"
#include "plugins/rangement.h"

using namespace atelier;
using namespace atelier::essais;
using namespace std::chrono_literals;

namespace {

namespace id = reg::id;
constexpr std::uint8_t PLUGIN = reg::code_module::plugin;

enum Presence : int { MANQUE, LA, REFUSE, ECARTE, ATTEND };

struct UnMoteur : Regie {
    explicit UnMoteur(bool comme_l_export = false) : Regie(48000, 512, true, comme_l_export) {
        noter_les(dits);
        noter_les(etats);
        noter_les(erreurs);
        noter_les(listes);
    }
    // Des rondes jusqu'à ce que « bon » soit vrai.
    template <typename F>
    bool attendre(F bon) {
        for (int ms = 0; ms < 30000; ms += 5) {
            moteur->ronde();
            if (bon()) return true;
            std::this_thread::sleep_for(5ms);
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
};

// Une piste, une note par temps, et ce plugin dans son troisième emplacement (vide : pas même l'effet).
std::vector<msg::Message> un_morceau(const std::string& plugin, const std::vector<std::uint8_t>& etat, std::uint8_t tranche = 0) {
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
void dire_tout(UnMoteur& vers, const std::vector<msg::Message>& messages) {
    chacun(messages, [&vers](const auto& x) { vers.dire(x); });
}
void dire_tout(App& vers, const std::vector<msg::Message>& messages) {
    chacun(messages, [&vers](const auto& x) { vers.envoyer(x); });
}

banc::Son lu(const std::string& chemin) {
    const Wav w = lire_wav(chemin);
    VERIFIER(w.bon);
    return {w.gauche, w.droite, static_cast<double>(w.frequence)};
}

}  // namespace

ESSAI(plugins_se_posent_par_leurs_messages) {
    const DesPlugins ici;
    UnMoteur m;
    // Jamais cherché : il l'attend, puis le trouve, le charge, et lui donne l'état qu'il avait gardé.
    m.dire(msg::Effet{RETOUR_ECHO, 1, PLUGIN});
    m.dire(msg::Plugin{RETOUR_ECHO, 1, GAIN});
    VERIFIER(!m.dits.empty() && m.dits.back().presence == ATTEND);
    m.dire(msg::PluginEtat{RETOUR_ECHO, 1, {etat_du_gain(0.375, 0.5)}});
    VERIFIER(m.la(LA));
    const msg::PluginDit dit = m.dits.back();
    VERIFIER(dit.tranche == RETOUR_ECHO && dit.emplacement == 1 && dit.id == GAIN && dit.nom == "Éssai Gain" && dit.editeur == "TakoTakt" && dit.pourquoi.empty());
    VERIFIER(dit.retard == TOUR + RETARD_DU_PLUGIN / 2);
    VERIFIER(reglages_du_gain(m.etat_de(RETOUR_ECHO, 1)).gain == 0.375);
    // Personne ne l'a demandée : la liste ne se dit pas.
    VERIFIER(m.listes.empty() && m.erreurs.empty());

    // Déplacé, il garde tout ; un état de plus ne le recharge pas ; un état faux se refuse, et le sien reste.
    m.dire(msg::EffetDeplacer{RETOUR_ECHO, 1, 4});
    m.dits.clear();
    m.dire(msg::PluginEtat{RETOUR_ECHO, 4, {etat_du_gain(0.5, 0.5)}});
    VERIFIER(reglages_du_gain(m.etat_de(RETOUR_ECHO, 4)).gain == 0.5 && m.dits.empty());
    m.dire(msg::PluginEtat{RETOUR_ECHO, 4, {{1, 2, 3}}});
    VERIFIER(m.erreurs.size() == 1 && m.erreurs[0].code == msg::erreur::plugin);
    VERIFIER(reglages_du_gain(m.etat_de(RETOUR_ECHO, 4)).gain == 0.5);
    // Son retard change : l'app l'apprend.
    m.dire(msg::PluginEtat{RETOUR_ECHO, 4, {etat_du_gain(0.5, 0.25)}});
    VERIFIER(m.attendre([&] { return !m.dits.empty(); }) && m.dits.back().retard == TOUR + RETARD_DU_PLUGIN / 4 && m.dits.back().emplacement == 4);

    // Un autre effet à sa place : il est parti. Un emplacement sans plugin ne répond rien.
    m.dire(msg::Effet{RETOUR_ECHO, 4, reg::code_module::saturation});
    m.etats.clear();
    m.dits.clear();
    m.dire(msg::PluginEtatLire{RETOUR_ECHO, 4});
    m.dire(msg::Plugin{RETOUR_ECHO, 4, GAIN});
    m.dire(msg::PluginEtatLire{99, 4});
    m.moteur->ronde();
    VERIFIER(m.etats.empty() && m.dits.empty() && m.moteur->plugins().vide());
}

ESSAI(plugins_qui_manque_laisse_passer_le_son_et_garde_tout) {
    const DesPlugins ici;
    banc::Signal sons[2];
    for (int k = 0; k < 2; k++) {
        UnMoteur m;
        const std::vector<std::uint8_t> etat = etat_du_gain(0.1, 0.2, 0, INCONNU);
        dire_tout(m, un_morceau(k == 0 ? "" : INCONNU, etat));
        if (k == 1) {
            VERIFIER(m.la(MANQUE));
            VERIFIER(m.dits.back().nom.empty() && m.dits.back().retard == 0 && m.dits.back().pourquoi.empty() && m.erreurs.empty());
            VERIFIER(m.etat_de(0, 2) == etat);
        }
        const std::size_t debut = m.g.size();
        m.dire(msg::Transport{1, 0});
        m.rendre(100);
        sons[k].assign(m.g.begin() + static_cast<std::ptrdiff_t>(debut), m.g.end());
        // Une piste ajoutée derrière n'y change rien : l'état est toujours là, à l'octet.
        if (k == 1) VERIFIER(m.etat_de(0, 2) == etat);
    }
    VERIFIER(banc::niveaux(sons[0]).crete_db > -20 && banc::empreinte({sons[0], sons[0], 48000}) == banc::empreinte({sons[1], sons[1], 48000}));
}

ESSAI(plugins_dans_un_morceau_sur_chaque_tranche) {
    // Le gain attendu, posé sur une piste puis sur le général, dans un morceau qui s'ouvre et se lit aussitôt.
    const DesPlugins ici;
    double niveau[3] = {};
    int k = 0;
    for (const int ou : {-1, 0, static_cast<int>(GENERAL)}) {
        UnMoteur m;
        if (ou >= 0) {
            // La liste d'abord : sans elle, le plugin n'arriverait qu'une fois la recherche finie.
            m.dire(msg::PluginsLire{0});
            VERIFIER(m.attendre([&] { return !m.listes.empty() && m.listes.back().cherche == 0; }));
        }
        dire_tout(m, un_morceau(ou >= 0 ? GAIN : "", etat_du_gain(0.25, 0.3), static_cast<std::uint8_t>(std::max(ou, 0))));
        m.dire(msg::Transport{1, 0});
        m.rendre(200);
        VERIFIER(ou < 0 || (m.dits.back().presence == LA && m.moteur->atelier().retard() > RETARD_DU_PLUGIN * 3 / 10));
        niveau[k++] = banc::niveaux(m.bout(48000)).rms_db;
    }
    VERIFIER(niveau[0] > -30);
    VERIFIER_PROCHE(niveau[1] - niveau[0], -6.02, 0.1);
    VERIFIER_PROCHE(niveau[2] - niveau[0], -6.02, 0.1);
}

ESSAI(plugins_une_carte_qui_tourne) {
    // Quatre plugins sur trois pistes, avec l'équipe de fils du vrai moteur : poser, régler, retirer pendant que ça joue. Le
    // plugin d'essai alloue et prend un verrou : RealtimeSanitizer ne dit rien, sa barrière tient (et rien d'autre n'en
    // profite, tout le reste du moteur est sous ses yeux).
    const DesPlugins ici;
    UnMoteur m;
    m.dire(msg::PluginsLire{0});
    VERIFIER(m.attendre([&] { return !m.listes.empty() && m.listes.back().cherche == 0; }));
    dire_tout(m, un_morceau(GAIN, etat_du_gain(0.5, 0.01)));
    m.dire(msg::Transport{1, 0});
    for (std::uint8_t k = 0; k < 12; k++) {
        const std::uint8_t tranche = std::array<std::uint8_t, 3>{0, 1, 8}[k % 3];
        m.dire(msg::Note{tranche, static_cast<std::uint8_t>(60 + k), 100});
        m.dire(msg::Effet{tranche, 5, k % 4 == 3 ? std::uint8_t{0} : PLUGIN});
        m.dire(msg::Plugin{tranche, 5, k % 2 == 0 ? GAIN : MONO});
        m.rendre(6);
        if (k % 2 == 0) m.dire(msg::PluginEtat{tranche, 5, {etat_du_gain(0.4, 0.001 * k)}});
        m.rendre(6);
    }
    VERIFIER(m.erreurs.empty() && m.decrochages() == 0);
    // (Douze notes tenues, sans limiteur : le son est fort, mais c'en est.)
    VERIFIER(std::all_of(m.g.begin(), m.g.end(), [](double v) { return std::fabs(v) <= 10; }) && banc::niveaux(m.bout(24000)).crete_db > -30);
}

ESSAI(plugins_savent_le_tempo_et_la_place_du_morceau) {
    // Un écho calé sur le tempo en dépend. Le plugin d'essai rend, au lieu du son, le tempo à gauche et la place à droite.
    const DesPlugins ici;
    UnMoteur m;
    m.dire(msg::PluginsLire{0});
    VERIFIER(m.attendre([&] { return !m.listes.empty() && m.listes.back().cherche == 0; }));
    std::vector<msg::Message> morceau = un_morceau(GAIN, etat_du_gain(0.5, 0, 0.1), GENERAL);
    morceau.insert(morceau.end() - 1, msg::Reglage{reg::tranche::morceau, 0, id::morceau_tempo, 90});
    dire_tout(m, morceau);
    m.dire(msg::Transport{1, 0});
    m.rendre(200);
    // 90 BPM : 0,090 à gauche. À droite, la place avance d'une noire par 32 000 trames, sans un saut d'un bloc au suivant.
    const std::size_t n = m.g.size();
    VERIFIER_PROCHE(m.g[n - 1], 0.090, 1e-6);
    bool droite = true;
    for (std::size_t i = n - 20000; i < n; i++) droite = droite && std::fabs((m.d[i] - m.d[i - 6400]) * 1000 - 0.2) < 1e-3;
    VERIFIER(droite);
    // Et c'est la place qu'on entend, au retard du général près.
    const double noires = static_cast<double>(m.moteur->place().pas) / 4;
    VERIFIER_PROCHE(m.d[n - 1] * 1000, noires, 0.05);
}

ESSAI(plugins_leurs_etats_partent_un_a_un) {
    // Enregistrer un morceau en demande plusieurs à la fois : ils arrivent tous, dans l'ordre, sans que la file de la prise
    // (4 Mo, puis elle lâche l'app) ait à les garder ensemble.
    const DesPlugins ici;
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) {
        app.envoyer(msg::Effet{RETOUR_ECHO, e, PLUGIN});
        app.envoyer(msg::Plugin{RETOUR_ECHO, e, e == 3 ? INCONNU : GAIN});
        std::vector<std::uint8_t> etat = etat_du_gain(0.1 * e, 0, 0, e == 3 ? INCONNU : GAIN);
        // Celui qui manque peut peser : presque 3 Mo.
        if (e == 3) etat.resize(plugins::ETAT_MAX - 1000, 7);
        app.envoyer(msg::PluginEtat{RETOUR_ECHO, e, {etat}});
    }
    msg::PluginDit dit;
    VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.emplacement == 7 && x.presence == LA; }));
    for (int fois = 0; fois < 3; fois++)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) app.envoyer(msg::PluginEtatLire{RETOUR_ECHO, e});
    for (int k = 0; k < 3 * EMPLACEMENTS; k++) {
        msg::PluginEtatDit x;
        VERIFIER(app.guetter(x) && x.emplacement == k % EMPLACEMENTS);
        if (k % EMPLACEMENTS == 3) VERIFIER(x.id == INCONNU && x.etat.octets.size() == plugins::ETAT_MAX - 1000);
        else VERIFIER_PROCHE(reglages_du_gain(x.etat.octets).gain, 0.1 * (k % EMPLACEMENTS), 1e-9);
    }
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(plugins_l_export_est_ce_qu_on_entend) {
    // Le moteur, mené comme par l'app, puis le fichier que rend l'autre processus : le même son, plugin compris, dans l'état où
    // il est au moment de l'export et non dans celui que l'app a dit.
    const DesPlugins ici;
    Dossier d;
    banc::Son sons[2];
    for (int k = 0; k < 2; k++) {
        essais::Moteur moteur;
        App app;
        VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
        dire_tout(app, un_morceau(k == 0 ? "" : GAIN, etat_du_gain(0.25, 0.4)));
        msg::PluginDit la;
        if (k == 1) VERIFIER(app.guetter(la, [](const msg::PluginDit& x) { return x.presence == LA; }));
        const std::string vers = d / (std::to_string(k) + ".wav");
        app.envoyer(msg::Exporter{vers, 0, 1, 48000, 1});
        msg::ExportFini fini;
        VERIFIER(app.guetter(fini));
        if (fini.ok != 1) echec(__FILE__, __LINE__, fini.texte);
        sons[k] = lu(vers);
        app.envoyer(msg::AuRevoir{});
        VERIFIER(moteur.attendre_fin() == 0);
    }
    VERIFIER(banc::niveaux(sons[0].g).crete_db > -30 && sons[0].g.size() == sons[1].g.size());
    // Le retard du plugin est rattrapé : le fichier commence au même instant, deux fois moins fort.
    banc::Signal attendu = sons[0].g;
    for (double& v : attendu) v *= 0.5;
    VERIFIER(banc::nul_db(attendu, sons[1].g) < -120);
}

ESSAI(plugins_un_export_ne_perd_pas_un_plugin_en_silence) {
    // Le moteur l'entendait, l'autre processus ne le trouve plus : pas de fichier sans lui, une raison.
    const DesPlugins ici;
    std::vector<std::uint8_t> trames;
    chacun(un_morceau(INCONNU, {}), [&trames](const auto& x) { msg::coder(x, trames); });
    Dossier d;
    outils::Rendus faits;
    std::string pourquoi;
    outils::Rendu quoi;
    quoi.mesures = 1;
    VERIFIER(!outils::rendre_projet(trames, d / "x.wav", quoi, faits, pourquoi));
    VERIFIER_TEXTE(pourquoi, "A plugin did not play in the export: it was not found");
}

ESSAI(plugins_un_etat_du_moment_part_a_l_export) {
    // Ce que l'utilisateur a tourné dans la fenêtre du plugin, et que l'app n'a pas encore relu, est dans l'export.
    const DesPlugins ici;
    UnMoteur m;
    dire_tout(m, un_morceau(GAIN, etat_du_gain(0.25)));
    VERIFIER(m.la(LA));
    plugins::Loge* loge = m.moteur->plugins().loge(0, 2);
    VERIFIER(loge != nullptr);
    if (loge == nullptr) return;
    loge->plugin()->regler(0, 0.125);
    m.moteur->ronde();
    m.moteur->ronde();
    std::vector<std::uint8_t> trames;
    msg::coder(msg::ProjetDebut{}, trames);
    msg::coder(msg::Effet{0, 2, PLUGIN}, trames);
    msg::coder(msg::ProjetFin{}, trames);
    m.moteur->plugins().ajouter_a(trames);
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(trames);
    std::vector<std::uint8_t> corps;
    std::vector<std::string> ordre;
    while (decoupeur.suivante(corps)) {
        msg::Message x;
        std::uint16_t code = 0;
        VERIFIER(msg::decoder(corps, x, code) == msg::Lu::ok);
        ordre.emplace_back(msg::nom_du_code(code));
        if (const auto* e = std::get_if<msg::PluginEtat>(&x)) VERIFIER(reglages_du_gain(e->etat.octets).gain == 0.125);
    }
    VERIFIER(ordre == (std::vector<std::string>{"projet_debut", "effet", "plugin", "plugin_etat", "projet_fin"}));
}

ESSAI(plugins_un_moteur_arrete_pendant_un_chargement) {
    // L'app l'a cru mort, ou l'utilisateur l'a quittée : une fois, on n'en veut pas au plugin. Deux fois de suite, si.
    const DesPlugins ici;
    const auto trace = [&ici] { std::ofstream(ici.garde / "plugin-en-cours") << GAIN << 'C'; };
    trace();
    {
        UnMoteur m;
        m.dire(msg::Effet{0, 0, PLUGIN});
        m.dire(msg::Plugin{0, 0, GAIN});
        VERIFIER(m.la(LA));             // chargé : lavé de tout soupçon
    }
    trace();
    {
        UnMoteur m;
        m.dire(msg::PluginsLire{0});    // la trace est lue, il n'a pas l'occasion de se charger
    }
    trace();
    UnMoteur m;
    m.dire(msg::Effet{0, 0, PLUGIN});
    m.dire(msg::Plugin{0, 0, GAIN});
    VERIFIER(m.la(ECARTE));
    VERIFIER_TEXTE(m.dits.back().pourquoi, "The sound engine stopped answering while loading it");
    m.dire(msg::PluginsLire{1});
    VERIFIER(m.la(LA));
}

ESSAI(plugins_font_tomber_le_moteur_une_seule_fois) {
    // Un plugin plante en jouant, un autre s'y fige, un autre plante en se chargeant. Le moteur tombe (rien ne peut l'éviter : il est dans son
    // processus). Celui que l'app relance écarte le coupable, et le même morceau joue sans lui.
    Dossier autres;
    VERIFIER(std::system(("cp -R '" + plugins_de("casses") + "/Plante.vst3' '" + autres / "Dit.vst3" + "' && mkdir -p '" + autres / "Dit.vst3/Contents/Resources'").c_str()) == 0);
    std::ofstream(autres / "Dit.vst3/Contents/Resources/moduleinfo.json")
        << R"({"Classes": [{"CID": ")" << INCONNU << R"(", "Category": "Audio Module Class", "Name": "Piege", "Vendor": "X", "Sub Categories": ["Fx"]}]})";
    const DesPlugins ici({"essai", autres.chemin});
    struct Cas {
        std::string plugin;
        std::vector<std::uint8_t> etat;
    };
    for (const Cas& cas : {Cas{GAIN, etat_du_gain(0.25, 0, 1)}, Cas{INCONNU, {}}, Cas{GAIN, etat_du_gain(0.25, 0, 0.9)}}) {
        const std::vector<msg::Message> morceau = un_morceau(cas.plugin, cas.etat);
        {
            essais::Moteur moteur;
            App app;
            VERIFIER(moteur.lancer(SECRET, true) && app.connecter(moteur.chemin) && app.saluer());
            dire_tout(app, morceau);
            app.envoyer(msg::Transport{1, 0});
            const int fin = moteur.attendre_fin();
            VERIFIER(fin > 128);
        }
        essais::Moteur moteur;
        App app;
        VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
        dire_tout(app, morceau);
        msg::PluginDit dit;
        VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence != ATTEND; }));
        VERIFIER(dit.presence == ECARTE && dit.id == cas.plugin && dit.nom == (cas.plugin == GAIN ? "Éssai Gain" : "Piege"));
        VERIFIER_TEXTE(dit.pourquoi, "It crashed the sound engine");
        // Le son passe, l'état n'est pas perdu.
        app.envoyer(msg::Transport{1, 0});
        msg::Niveaux n;
        VERIFIER(app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[0].crete_g > -30; }));
        app.envoyer(msg::PluginEtatLire{0, 2});
        msg::PluginEtatDit etat;
        VERIFIER(app.guetter(etat) && etat.etat.octets == cas.etat);
        // Chercher à nouveau lui rend sa chance : c'est à l'utilisateur de le vouloir. (Le piège, lui, retomberait ; et celui-ci
        // aussi, sur la fin de la note, sans un état plus sage.)
        if (cas.plugin == GAIN) {
            app.envoyer(msg::PluginEtat{0, 2, {etat_du_gain(0.25)}});
            app.envoyer(msg::PluginsLire{1});
            VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence == LA; }));
        }
        app.envoyer(msg::AuRevoir{});
        moteur.attendre_fin();
    }
}
