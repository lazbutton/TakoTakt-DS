// TakoTakt Atelier : les boutons d'un plugin tenus par les places de son emplacement (S640). Un LFO, un pas, une molette, l'app
// les mènent ; on les tourne chez le plugin ; son état gardé n'en sait que la base. Avec le plugin d'essai à trois mille boutons
// (vst3/boutons.cpp), une fois avec ses deux moitiés à part, une fois avec une seule mémoire pour les deux, comme JUCE.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <functional>
#include <memory>
#include <string>
#include <thread>
#include <utility>
#include <variant>
#include <vector>

#include <dlfcn.h>

#include "essai.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "mixage/prises.h"
#include "mixage/spectre.h"
#include "moteur_lance.h"
#include "noyau/boutons.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "plugins/outils_plugins.h"
#include "plugins/rangement.h"
#include "plugins/un_moteur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais;
using namespace std::chrono_literals;
using plugins::Loge;

namespace {

enum : int { LEVEL, MODE, DRIVE, ODD, TELL };
constexpr std::uint8_t EMPLACEMENT = 2, AUCUNE = 255;

// Les fonctions que le paquet chargé prête à l'essai. « k » : l'exemplaire, dans l'ordre où ils sont nés.
struct Prise {
    template <typename F>
    static F* prendre(const char* nom) {
        static void* const m = dlopen((plugins_de("boutons") + "/Boutons.vst3/Contents/MacOS/Boutons").c_str(), RTLD_LAZY);
        auto* f = m != nullptr ? reinterpret_cast<F*>(dlsym(m, nom)) : nullptr;
        if (f == nullptr) echec(__FILE__, __LINE__, std::string("le plugin à boutons n'a pas ") + nom);
        return f;
    }
    static int vivants() { return prendre<int()>("essai_boutons_vivants")(); }
    static std::uint32_t numero(int rang) { return prendre<unsigned(int)>("essai_boutons_numero")(rang); }
    static double calcule(int rang, int k = 0) { return prendre<double(int, int)>("essai_boutons_calcule")(k, rang); }
    static double montre(int rang, int k = 0) { return prendre<double(int, int)>("essai_boutons_montre")(k, rang); }
    static int points() { return prendre<int(int)>("essai_boutons_points")(0); }
    static int inconnus() { return prendre<int(int)>("essai_boutons_inconnus")(0); }
    static int modes() { return prendre<int(int)>("essai_boutons_modes")(0); }
    // Comme sous la main : 1, il commence ; 2, il finit.
    static void tourner(int rang, double v, int quand = 3) { prendre<void(int, int, double, int)>("essai_boutons_tourner")(0, rang, v, quand); }
    static void redire(int rang, double v) { prendre<void(int, int, double)>("essai_boutons_redire")(0, rang, v); }
    static void tout_fait(double niveau, double mode) { prendre<void(int, double, double)>("essai_boutons_tout_fait")(0, niveau, mode); }
};
// Comment il se tient, le temps d'un essai.
struct Tenue {
    explicit Tenue(bool partage = false, bool bavard = false, bool sans_le_mode = false) { dire(partage, bavard, sans_le_mode); }
    ~Tenue() { dire(false, false, false); }
    Tenue(const Tenue&) = delete;
    Tenue& operator=(const Tenue&) = delete;
    static void dire(bool partage, bool bavard, bool sans_le_mode) {
        Prise::prendre<void(int)>("essai_boutons_partage")(partage);
        Prise::prendre<void(int)>("essai_boutons_bavard")(bavard);
        Prise::prendre<void(int)>("essai_boutons_sans_le_mode")(sans_le_mode);
    }
};

// L'état du plugin à boutons : ces valeurs-là, les autres par défaut.
std::vector<std::uint8_t> etat_des_boutons(const std::vector<std::pair<int, double>>& valeurs) {
    std::vector<double> v(3000, 0.0);
    v[LEVEL] = v[DRIVE] = 1;
    for (const auto& [rang, x] : valeurs) v[static_cast<std::size_t>(rang)] = x;
    std::vector<std::uint8_t> o(v.size() * sizeof(double));
    std::memcpy(o.data(), v.data(), o.size());
    return plugins::ecrire_etat(BOUTONS, o, {});
}
double dans_l_etat(const std::vector<std::uint8_t>& etat, int rang) {
    plugins::EtatLu lu;
    if (!plugins::lire_etat(etat, lu) || lu.calcul.size() != 3000 * sizeof(double)) return -1;
    double v = -1;
    std::memcpy(&v, lu.calcul.data() + static_cast<std::size_t>(rang) * sizeof v, sizeof v);
    return v;
}

// ---- Dans l'établi : un sinus tenu, et une place.

// Le plugin à boutons dans un emplacement de l'établi, dont la première place tient ce bouton.
std::shared_ptr<Loge> poser(Etabli& e, int bouton, double valeur, const std::vector<std::uint8_t>& etat = {}) {
    Loge::prendre_les_neuves();
    VERIFIER(e.effet(0, EMPLACEMENT, "plugin"));
    const auto neuves = Loge::prendre_les_neuves();
    VERIFIER(neuves.size() == 1);
    if (neuves.empty()) return nullptr;
    auto p = charge(BOUTONS, etat);
    const auto b = p->bouton_de(Prise::numero(bouton));
    VERIFIER(b.has_value());
    BoutonsTenus tenus;
    tenus.boutons[0] = {true, Prise::numero(bouton), b ? b->crans : 0};
    tenus.valeurs[0] = valeur;
    tenus.poser = 1;
    p->tenir(0, tenus.boutons[0], valeur);
    p->prendre_les_gestes();
    neuves[0]->installer(std::move(p));
    VERIFIER(e.moteur().tenir(0, EMPLACEMENT, tenus) == Atelier::Suite::fait);
    return neuves[0];
}
// 208 Hz, comme son.cpp : rien n'en est au-dessus de 3,5 kHz.
void sinus_tenu(Etabli& e) {
    e.regler(0, "osc1.onde", 3);
    e.regler(0, "filtre1.actif", 0);
    e.note(0, 56, 110);
}
double la_haut(const Son& s) {
    double pire = SILENCE_DB;
    for (std::size_t a = 0; a + 2048 <= s.g.size(); a += 512) {
        const Signal bout(s.g.begin() + static_cast<std::ptrdiff_t>(a), s.g.begin() + static_cast<std::ptrdiff_t>(a + 2048));
        pire = std::max(pire, spectre(bout, s.frequence).pic(3500, 20000));
    }
    return pire;
}
Signal fin_de(const Signal& s) { return {s.begin() + TOUR, s.end()}; }
double plus_grand_saut(const Signal& s) {
    double pire = 0;
    for (std::size_t i = 1; i < s.size(); i++) pire = std::max(pire, std::fabs(s[i] - s[i - 1]));
    return pire;
}
std::pair<double, double> entre(const Signal& s) {
    const auto [bas, haut] = std::minmax_element(s.begin(), s.end());
    return {*bas, *haut};
}
void verrou(Etabli& e, bool pose, double valeur) {
    Evenement v;
    v.sorte = pose ? atelier::Sorte::Reglage : atelier::Sorte::ReglageRendu;
    v.tranche = 0;
    v.rang = EMPLACEMENT;
    v.id = reg::id::plugin_bouton1;
    v.valeur = valeur;
    VERIFIER(e.moteur().jouer(v) == Atelier::Suite::fait);
}

// Autour de sa valeur, de tant de pour cent de sa course.
void un_lfo(Etabli& e, double quantite) {
    e.fil(0, 0, reg::source::lfo1, "plugin.bouton1", quantite, EMPLACEMENT);
    e.regler(0, "fil.sens", 1, 0);
}

struct Mene {
    const char* quoi;
    std::function<void(Etabli&)> avant, geste;
    double bas, haut;       // jusqu'où va le bouton
};
// Tout ce qui mène un bouton, par les chemins de tout le monde.
std::vector<Mene> tout_ce_qui_mene() {
    const auto rien = [](Etabli&) {};
    const auto molette = [](double v) {
        return [v](Etabli& e) { VERIFIER(e.moteur().molette(0, reg::molette::modulation, v) == Atelier::Suite::fait); };
    };
    return {
        {"un LFO", [](Etabli& e) { un_lfo(e, 40); }, rien, 0.1, 0.9},
        {"un LFO rapide",
         [](Etabli& e) {
             e.regler(0, "lfo1.synchro", 0);
             e.regler(0, "lfo1.vitesse", 20);
             un_lfo(e, 40);
         },
         rien, 0.1, 0.9},
        {"un pas", rien, [](Etabli& e) { verrou(e, true, 0.9); }, 0.5, 0.9},
        {"le pas fini", [](Etabli& e) { verrou(e, true, 0.9); }, [](Etabli& e) { verrou(e, false, 0); }, 0.5, 0.9},
        {"une macro",
         [](Etabli& e) { e.fil(0, 0, reg::source::macro1, "plugin.bouton1", 40, EMPLACEMENT); },
         [](Etabli& e) { e.regler(0, "macro.valeur", 100, 0); }, 0.5, 0.9},
        {"la molette", [](Etabli& e) { e.fil(0, 0, reg::source::molette, "plugin.bouton1", 40, EMPLACEMENT); }, molette(1), 0.5, 0.9},
        {"l'app", rien, [](Etabli& e) { e.regler(0, "plugin.bouton1", 0.9, EMPLACEMENT); }, 0.5, 0.9},
    };
}

// ---- Dans le moteur entier.

struct AvecBoutons : UnMoteur {
    explicit AvecBoutons(bool comme_l_export = false) : UnMoteur(comme_l_export, false) {
        noter_les(places);
        noter_les(listes_de_boutons);
        noter_les(valeurs);
        noter_les(tournes);
        dire(msg::PluginsLire{0});
        VERIFIER(attendre([this] { return !listes.empty() && listes.back().cherche == 0; }));
    }
    plugins::Plugin* plugin(std::uint8_t emplacement = EMPLACEMENT) {
        Loge* l = moteur->plugins().loge(0, emplacement);
        return l != nullptr ? l->plugin() : nullptr;
    }
    void regler(std::uint16_t id, double v, std::uint16_t rang = EMPLACEMENT) { dire(msg::Reglage{0, rang, id, v}); }
    // La dernière base de cette place, telle que l'export la dirait.
    double base(std::uint8_t place, std::uint8_t emplacement = EMPLACEMENT) {
        std::vector<std::uint8_t> trames;
        msg::coder(msg::ProjetDebut{}, trames);
        msg::coder(msg::ProjetFin{}, trames);
        moteur->plugins().ajouter_a(trames, {});
        msg::Decoupeur decoupeur;
        decoupeur.ajouter(trames);
        std::vector<std::uint8_t> corps;
        while (decoupeur.suivante(corps)) {
            msg::Message x;
            std::uint16_t code = 0;
            if (msg::decoder(corps, x, code) != msg::Lu::ok) break;
            if (const auto* t = std::get_if<msg::PluginTenir>(&x); t != nullptr && t->emplacement == emplacement)
                for (const msg::PluginPlace& p : t->places)
                    if (p.place == place) return p.valeur;
        }
        return -1;
    }
    std::vector<msg::PluginPlaces> places;
    std::vector<msg::PluginBoutons> listes_de_boutons;
    std::vector<msg::PluginValeur> valeurs;
    std::vector<msg::PluginTourne> tournes;
};

msg::PluginPlace place(std::uint8_t k, int bouton, double valeur) { return {k, Prise::numero(bouton), valeur}; }

// Un morceau dont la première piste joue une note par temps à travers le plugin à boutons.
std::vector<msg::Message> morceau_a_boutons(const std::vector<msg::PluginPlace>& places, const std::vector<std::uint8_t>& etat = {}, const std::vector<msg::Message>& encore = {}) {
    std::vector<msg::Message> m = un_morceau(BOUTONS, etat);
    std::vector<msg::Message> de_plus;
    if (!places.empty()) de_plus.push_back(msg::PluginTenir{0, EMPLACEMENT, places});
    for (const msg::PluginPlace& p : places) de_plus.push_back(msg::Reglage{0, EMPLACEMENT, reglage_de_la_place(p.place), p.valeur});
    de_plus.insert(de_plus.end(), encore.begin(), encore.end());
    // Après le plugin et son état.
    m.insert(m.begin() + (etat.empty() ? 3 : 4), de_plus.begin(), de_plus.end());
    return m;
}
const std::vector<msg::Message> UN_LFO = {msg::Fil{0, 0, reg::source::lfo1, EMPLACEMENT, reg::id::plugin_bouton1}, msg::Reglage{0, 0, reg::id::fil_quantite, 40}, msg::Reglage{0, 0, reg::id::fil_sens, 1}};

const DesPlugins& les_boutons() {
    static const DesPlugins ici({"boutons", "essai"});
    return ici;
}

}  // namespace

ESSAI(plugins_boutons_tout_ce_qui_mene_n_y_fait_aucune_marche) {
    // Trois rendus de la même note : le son sans le plugin ; ce que vaut le bouton à chaque trame, que le plugin rend au lieu du
    // son ; puis le son mené. Le troisième est le produit des deux premiers, à la trame près ; la valeur ne saute jamais ; et
    // au-dessus de 3,5 kHz, sous un sinus grave, il ne paraît rien qu'une marche y mettrait (une rampe de 4 ms y laisse −85 dB).
    const Tenue ici;
    for (const Mene& m : tout_ce_qui_mene()) {
        Signal rendus[3];
        for (int k = 0; k < 3; k++) {
            Etabli e;
            if (k > 0) poser(e, LEVEL, 0.5, k == 1 ? etat_des_boutons({{TELL, 1}}) : std::vector<std::uint8_t>{});
            e.regler(0, "tranche.volume", 0);
            sinus_tenu(e);
            e.rendre(0.1);
            if (k > 0) m.avant(e);
            e.rendre(0.4);
            Signal s = e.rendre(0.05).g;
            if (k > 0) m.geste(e);
            const Signal suite = e.rendre(1).g;
            s.insert(s.end(), suite.begin(), suite.end());
            rendus[k] = std::move(s);
        }
        const Signal &seul = rendus[0], &valeur = rendus[1], &mene = rendus[2];
        Signal attendu(mene.size(), 0.0);
        for (std::size_t i = TOUR; i < attendu.size(); i++) attendu[i] = seul[i - TOUR] * valeur[i];
        const double nul = nul_db(fin_de(attendu), fin_de(mene)), haut_du_spectre = la_haut({mene, mene, 48000}), saut = plus_grand_saut(valeur);
        const auto [bas, haut] = entre(valeur);
        std::printf("    %-13s de %.3f à %.3f, %.4f au plus d'une trame à l'autre ; %.0f dB au-dessus de 3,5 kHz ; au produit près : %.0f dB\n", m.quoi, bas, haut, saut,
                    haut_du_spectre, nul);
        VERIFIER(niveaux(mene).crete_db > -20 && haut_du_spectre < -85 && nul < -200);
        // Le plus raide : un pas, 0,4 en 4 ms.
        VERIFIER(saut < 0.0022);
        VERIFIER_PROCHE(bas, m.bas, 0.03);
        VERIFIER_PROCHE(haut, m.haut, 0.03);
        VERIFIER(Prise::vivants() == 0);
    }
}

ESSAI(plugins_boutons_une_place_qui_ne_tient_rien_n_envoie_rien) {
    const Tenue ici;
    Etabli e;
    Loge::prendre_les_neuves();
    VERIFIER(e.effet(0, EMPLACEMENT, "plugin"));
    const auto loge = Loge::prendre_les_neuves().at(0);
    loge->installer(charge(BOUTONS));
    for (int k = 0; k < PLACES; k++) e.regler(0, "plugin.bouton" + std::to_string(k + 1), 0.7, EMPLACEMENT);
    e.fil(0, 0, reg::source::lfo1, "plugin.bouton1", 100, EMPLACEMENT);
    verrou(e, true, 0.1);
    sinus_tenu(e);
    e.rendre(0.3);
    VERIFIER(Prise::points() == 0 && Prise::calcule(LEVEL) == 1);
    // Tenu, et rien ne le mène : une fois pour toutes. Puis lâché : il reste où il est, et plus rien n'en part.
    BoutonsTenus tenus;
    tenus.boutons[2] = {true, Prise::numero(LEVEL), 0};
    tenus.valeurs[2] = 0.25;
    tenus.poser = 1 << 2;
    loge->plugin()->tenir(2, tenus.boutons[2], 0.25);
    e.moteur().tenir(0, EMPLACEMENT, tenus);
    e.rendre(0.2);
    const int points = Prise::points();
    VERIFIER(points >= 1 && points <= 2 && Prise::calcule(LEVEL) == 0.25);
    loge->plugin()->tenir(2, {}, 0);
    e.moteur().tenir(0, EMPLACEMENT, {});
    e.rendre(0.1);
    const int apres = Prise::points();
    e.regler(0, "plugin.bouton3", 0.9, EMPLACEMENT);
    e.rendre(0.2);
    VERIFIER(Prise::calcule(LEVEL) == 0.25 && Prise::points() == apres);
}

ESSAI(plugins_boutons_un_bouton_lache_en_plein_lfo_revient_a_sa_base) {
    for (const bool partage : {false, true}) {
        const Tenue ici(partage);
        Etabli e;
        const auto loge = poser(e, LEVEL, 0.5);
        un_lfo(e, 40);
        sinus_tenu(e);
        for (int k = 0; k < 100 && std::fabs(Prise::calcule(LEVEL) - 0.5) < 0.2; k++) e.rendre(0.01);
        VERIFIER(std::fabs(Prise::calcule(LEVEL) - 0.5) > 0.02);
        loge->plugin()->tenir(0, {}, 0);
        e.moteur().tenir(0, EMPLACEMENT, {});
        const Son s = e.rendre(0.1);
        VERIFIER(Prise::calcule(LEVEL) == 0.5 && la_haut(s) < -60);
    }
}

ESSAI(plugins_boutons_les_crans_ne_passent_pas_par_les_autres) {
    // Cinq positions. L'app, ou un pas, va de la première à la dernière : ni la deuxième, ni la troisième. Un LFO, lui, y passe
    // vraiment, et jamais entre deux (le plugin d'essai le vérifie).
    const Tenue ici;
    Etabli e;
    poser(e, MODE, 0);
    sinus_tenu(e);
    e.rendre(0.1);
    Prise::modes();
    e.regler(0, "plugin.bouton1", 1, EMPLACEMENT);
    e.rendre(0.1);
    VERIFIER((Prise::modes() & ~0b10001) == 0 && Prise::calcule(MODE) == 1);
    e.regler(0, "plugin.bouton1", 0.26, EMPLACEMENT);
    e.rendre(0.1);
    VERIFIER((Prise::modes() & ~0b10010) == 0 && Prise::calcule(MODE) == 0.25);
    verrou(e, true, 1);
    e.rendre(0.1);
    verrou(e, false, 0);
    e.rendre(0.1);
    VERIFIER((Prise::modes() & ~0b10010) == 0 && Prise::calcule(MODE) == 0.25);
    e.regler(0, "plugin.bouton1", 0.5, EMPLACEMENT);
    un_lfo(e, 60);
    e.regler(0, "lfo1.synchro", 0);
    e.regler(0, "lfo1.vitesse", 8);
    e.rendre(0.5);
    VERIFIER(Prise::modes() == 0b11111);
}

ESSAI(plugins_boutons_se_tiennent_par_leurs_messages) {
    les_boutons();
    const Tenue ici;
    AvecBoutons m;
    dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.25), place(3, MODE, 0.75), place(5, 17, 0.5)}));
    VERIFIER(m.la(LA) && m.places.size() == 1);
    const msg::PluginPlaces p = m.places.back();
    VERIFIER(p.tranche == 0 && p.emplacement == EMPLACEMENT && p.id == BOUTONS && p.places.size() == 3);
    VERIFIER(p.places[0] == (msg::PluginPlaceDite{0, 1, Prise::numero(LEVEL), "Level", "dB", 1, 0}));
    VERIFIER(p.places[1] == (msg::PluginPlaceDite{3, 1, Prise::numero(MODE), "Mode", "", 0, 4}) && p.places[2].nom == "Partial 13");
    m.dire(msg::Transport{1, 0});
    m.rendre(20);
    VERIFIER(Prise::calcule(LEVEL) == 0.25 && Prise::calcule(MODE) == 0.75 && Prise::calcule(17) == 0.5 && Prise::calcule(18) == 0);
    // Sa fenêtre le montre aussi.
    VERIFIER(Prise::montre(LEVEL) == 0.25 && Prise::montre(MODE) == 0.75);
    m.regler(reg::id::plugin_bouton1, 0.625);
    m.rendre(20);
    VERIFIER(Prise::calcule(LEVEL) == 0.625 && Prise::montre(LEVEL) == 0.625 && m.base(0) == 0.625);
    // Une place de plus, une de moins ; celle qui reste ne bouge pas, quoi qu'en dise le message.
    m.dire(msg::PluginTenir{0, EMPLACEMENT, {place(0, LEVEL, 0.1), place(1, 18, 0.4), place(2, LEVEL, 0.9), place(9, 19, 1)}});
    m.rendre(20);
    VERIFIER(Prise::calcule(LEVEL) == 0.625 && Prise::calcule(18) == 0.4 && Prise::calcule(MODE) == 0.75 && Prise::calcule(19) == 0);
    VERIFIER(m.places.back().places.size() == 2 && m.base(2) == -1);
    // Déplacé avec son effet.
    m.dire(msg::EffetDeplacer{0, EMPLACEMENT, 5});
    m.rendre(10);
    m.regler(reg::id::plugin_bouton2, 0.2, 5);
    m.rendre(10);
    VERIFIER(Prise::calcule(18) == 0.2 && m.base(1, 5) == 0.2 && m.base(1) == -1);
    // Un autre plugin là : ses boutons ne sont pas ceux-ci.
    m.places.clear();
    m.dire(msg::Plugin{0, 5, GAIN});
    m.rendre(10);
    VERIFIER(m.base(0, 5) == -1 && reglages_du_gain(m.etat_de(0, 5)).gain == 0.5);
    // Hors de portée, ou sans plugin : rien, et rien ne tombe.
    m.dire(msg::PluginTenir{99, 99, {place(0, LEVEL, 1)}});
    m.dire(msg::PluginTenir{0, 0, {place(0, LEVEL, 1)}});
    m.dire(msg::PluginValeurLire{0, 0, 1, 0.5});
    m.dire(msg::PluginBoutonsLire{0, 0});
    m.dire(msg::PluginEtatCharger{0, 0, {etat_des_boutons({})}});
    m.rendre(4);
    VERIFIER(m.erreurs.empty() && m.valeurs.empty() && m.listes_de_boutons.empty() && m.decrochages() == 0);
}

ESSAI(plugins_boutons_un_bouton_que_le_plugin_n_a_plus) {
    // Il reste au morceau, le moteur le dit, et rien n'en part ; les autres places jouent.
    les_boutons();
    const Tenue ici(false, false, true);
    AvecBoutons m;
    dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.25), place(1, MODE, 0.75)}, etat_des_boutons({{MODE, 0.5}})));
    VERIFIER(m.la(LA));
    m.dire(msg::Transport{1, 0});
    m.regler(reg::id::plugin_bouton2, 1);
    m.rendre(20);
    VERIFIER(!m.places.empty() && m.places.back().places.size() == 2 && m.places.back().places[1] == (msg::PluginPlaceDite{1, 0, Prise::numero(MODE), "", "", 0, 0}));
    VERIFIER(Prise::calcule(LEVEL) == 0.25 && Prise::calcule(MODE) == 0.5 && m.base(1) == 1);
}

ESSAI(plugins_boutons_la_liste_vient_par_morceaux) {
    les_boutons();
    const Tenue ici;
    AvecBoutons m;
    dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.25)}));
    VERIFIER(m.la(LA));
    m.dire(msg::PluginBoutonsLire{0, EMPLACEMENT});
    VERIFIER(m.listes_de_boutons.empty());
    VERIFIER(m.attendre([&] { return !m.listes_de_boutons.empty() && m.listes_de_boutons.back().faits == 3000; }));
    std::vector<msg::PluginBouton> tous;
    std::uint32_t faits = 0;
    for (const msg::PluginBoutons& x : m.listes_de_boutons) {
        VERIFIER(x.total == 3000 && x.faits > faits && x.faits - faits <= 256 && x.id == BOUTONS && (x.debut == 1) == (faits == 0));
        faits = x.faits;
        tous.insert(tous.end(), x.boutons.begin(), x.boutons.end());
    }
    // Sans ceux qu'il cache, ni ceux qu'il ne fait que montrer.
    VERIFIER(m.listes_de_boutons.size() == 12 && tous.size() == 3000 - 60);
    VERIFIER(tous[0] == (msg::PluginBouton{Prise::numero(LEVEL), "Level", "dB", 1, 0, 0.25}));
    VERIFIER(tous[1] == (msg::PluginBouton{Prise::numero(MODE), "Mode", "", 0, 4, 0}) && tous[ODD].crans == 1);
    m.rendre(2);
    VERIFIER(m.listes_de_boutons.size() == 12);
    // Ce qu'ils valent, écrit par lui.
    const auto ecrit = [&m](int bouton, double v) {
        m.valeurs.clear();
        m.dire(msg::PluginValeurLire{0, EMPLACEMENT, Prise::numero(bouton), v});
        VERIFIER(m.valeurs.size() == 1);
        return m.valeurs.empty() ? msg::PluginValeur{} : m.valeurs[0];
    };
    VERIFIER_TEXTE(ecrit(LEVEL, 0.5).texte, "-6.0");
    VERIFIER_TEXTE(ecrit(MODE, 0.5).texte, "Fold");
    VERIFIER(ecrit(LEVEL, -1).valeur == 0.25 && ecrit(LEVEL, 7).valeur == 1 && ecrit(17, -1).valeur == 0);
    m.valeurs.clear();
    m.dire(msg::PluginValeurLire{0, EMPLACEMENT, 12345, 0.5});
    m.dire(msg::PluginValeurLire{0, EMPLACEMENT, Prise::numero(50), 0.5});
    VERIFIER(m.valeurs.empty());
}

ESSAI(plugins_boutons_tournes_dans_sa_fenetre) {
    les_boutons();
    for (const bool partage : {false, true}) {
        const Tenue ici(partage);
        AvecBoutons m;
        dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.5)}));
        VERIFIER(m.la(LA));
        m.dire(msg::Transport{1, 0});
        m.rendre(20);
        std::this_thread::sleep_for(600ms);     // ce qu'il dirait en arrivant n'est pas un geste
        m.moteur->ronde();
        m.changes.clear();
        VERIFIER(m.tournes.empty());
        // Tenu : sa place le suit au bloc suivant, l'app l'apprend, son état aussi.
        Prise::tourner(LEVEL, 0.3);
        m.rendre(1);
        VERIFIER(Prise::calcule(LEVEL) == 0.3 && m.base(0) == 0.3);
        VERIFIER(m.attendre([&] { return !m.tournes.empty() && !m.changes.empty(); }));
        const msg::PluginTourne t = m.tournes.empty() ? msg::PluginTourne{} : m.tournes.back();
        VERIFIER(t.place == 0 && t.geste == 1 && t.bouton == Prise::numero(LEVEL) && t.valeur == 0.3 && t.nom == "Level" && t.unite == "dB" && t.texte == "-10.5" && t.id == BOUTONS);
        VERIFIER(dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL) == 0.3);
        // Pas tenu : comme avant, et l'app sait lequel c'est.
        m.tournes.clear();
        Prise::tourner(MODE, 0.25);
        m.rendre(1);
        VERIFIER(Prise::calcule(MODE) == 0.25);
        VERIFIER(m.attendre([&] { return !m.tournes.empty(); }) && m.tournes.back().place == AUCUNE && m.tournes.back().crans == 4 && m.tournes.back().texte == "Tube");
        // Un vumètre qui bouge n'est pas un bouton.
        m.tournes.clear();
        Prise::redire(51, 0.4);
        std::this_thread::sleep_for(40ms);
        m.moteur->ronde();
        VERIFIER(m.tournes.empty());
        // On le tire pendant deux secondes : trente messages par seconde au plus, et le dernier dit où il s'arrête.
        const auto debut = std::chrono::steady_clock::now();
        for (int k = 0; std::chrono::steady_clock::now() - debut < 500ms; k++) {
            Prise::tourner(LEVEL, 0.3 + 0.4 * (k % 100) / 100, k == 0 ? 1 : 0);
            m.rendre(1);
        }
        Prise::tourner(LEVEL, 0.8, 2);
        VERIFIER(m.attendre([&] { return !m.tournes.empty() && m.tournes.back().valeur == 0.8; }) && m.tournes.size() <= 18);
        m.rendre(2);
        VERIFIER(Prise::calcule(LEVEL) == 0.8 && Prise::montre(LEVEL) == 0.8 && m.base(0) == 0.8);
        VERIFIER(m.erreurs.empty());
    }
}

ESSAI(plugins_boutons_pris_pendant_qu_on_le_tourne) {
    // « On le tourne dans sa fenêtre, il vient dans les huit » : quand l'ordre de le tenir arrive, il est déjà plus loin.
    les_boutons();
    const Tenue ici;
    AvecBoutons m;
    dire_tout(m, morceau_a_boutons({}, etat_des_boutons({{TELL, 1}, {LEVEL, 0.2}}), {msg::Reglage{0, 0, reg::id::tranche_volume, 0}}));
    m.dire(msg::Transport{1, 0});
    m.rendre(20);
    const std::size_t debut = m.g.size();
    Prise::tourner(LEVEL, 0.3, 1);
    m.rendre(1);
    Prise::tourner(LEVEL, 0.5, 0);
    m.rendre(1);
    m.dire(msg::PluginTenir{0, EMPLACEMENT, {place(4, LEVEL, 0.3)}});
    m.rendre(1);
    Prise::tourner(LEVEL, 0.6, 2);
    m.rendre(10);
    VERIFIER(std::is_sorted(m.g.begin() + static_cast<std::ptrdiff_t>(debut), m.g.end()) && m.base(4) == 0.6);
    VERIFIER(m.attendre([&] { return !m.tournes.empty() && m.tournes.back().place == 4 && m.tournes.back().valeur == 0.6; }));
}

ESSAI(plugins_boutons_un_reglage_tout_fait_chez_lui) {
    // Cinq cents boutons d'un coup : ce n'est pas une main. Seuls ceux que tiennent les places se disent, et elles le suivent.
    les_boutons();
    for (const bool partage : {false, true}) {
        const Tenue ici(partage);
        AvecBoutons m;
        dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.5), place(1, MODE, 0), place(2, 18, 0.1)}));
        m.dire(msg::Transport{1, 0});
        m.rendre(20);
        std::this_thread::sleep_for(600ms);
        m.moteur->ronde();
        m.tournes.clear();
        m.changes.clear();
        Prise::tout_fait(0.8, 0.75);
        VERIFIER(m.attendre([&] { return m.tournes.size() >= 2 && !m.changes.empty(); }));
        m.rendre(4);
        VERIFIER(m.tournes.size() == 2 && std::all_of(m.tournes.begin(), m.tournes.end(), [](const auto& t) { return t.geste == 0 && t.place < 2; }));
        VERIFIER(m.base(0) == 0.8 && m.base(1) == 0.75 && m.base(2) == 0.1);
        VERIFIER(Prise::calcule(LEVEL) == 0.8 && Prise::calcule(MODE) == 0.75 && Prise::calcule(300) == 0.25);
    }
}

ESSAI(plugins_boutons_l_etat_garde_ne_sait_que_la_base) {
    // Un LFO et un pas mènent un bouton. L'état qu'on lit pendant ce temps est toujours le même, à l'octet, avec la base ; et le
    // lire ne s'entend pas : au bit près le son d'un moteur à qui l'on ne demande rien.
    les_boutons();
    for (const bool partage : {false, true}) {
        const Tenue ici(partage);
        std::vector<msg::Message> encore = UN_LFO;
        encore.push_back(msg::Verrou{0, 4, EMPLACEMENT, reg::id::plugin_bouton1, 0.95, 1});
        Son sons[2];
        for (int k = 0; k < 2; k++) {
            AvecBoutons m;
            dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.5), place(1, MODE, 0.75)}, etat_des_boutons({{LEVEL, 0.9}, {17, 0.3}}), encore));
            VERIFIER(m.la(LA));
            m.dire(msg::Transport{1, 0});
            std::vector<std::uint8_t> etat;
            double loin = 0;
            for (int b = 0; b < 24; b++) {
                m.rendre(8);
                loin = std::max(loin, std::fabs(Prise::calcule(LEVEL) - 0.5));
                if (k == 0) continue;
                const std::vector<std::uint8_t> lu = m.etat_de(0, EMPLACEMENT);
                VERIFIER(etat.empty() || lu == etat);
                etat = lu;
                // Le second exemplaire, muet, est là ; et un seul.
                VERIFIER(Prise::vivants() == 2);
            }
            VERIFIER(loin > 0.3);
            if (k == 1) {
                VERIFIER(dans_l_etat(etat, LEVEL) == 0.5 && dans_l_etat(etat, MODE) == 0.75 && dans_l_etat(etat, 17) == 0.3);
                // Ce qu'en garde sa fenêtre aussi, même quand ses deux moitiés n'ont qu'une mémoire.
                plugins::EtatLu e;
                double montre = -1;
                VERIFIER(plugins::lire_etat(etat, e) && e.fenetre.size() == 16);
                std::memcpy(&montre, e.fenetre.data(), sizeof montre);
                VERIFIER(montre == 0.5);
                // La base tourne pendant que le LFO tourne : l'état la suit.
                m.regler(reg::id::plugin_bouton1, 0.6);
                m.rendre(8);
                // (Une seule mémoire, et la fenêtre l'arrondit.)
                VERIFIER_PROCHE(dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL), 0.6, 1e-7);
                // Plus rien ne le mène : le sien suffit, et le second s'en va avec les places.
                m.dire(msg::Fil{0, 0, reg::source::aucune, 0, 0});
                m.dire(msg::Verrou{0, 4, EMPLACEMENT, reg::id::plugin_bouton1, 0, 0});
                m.rendre(40);
                VERIFIER_PROCHE(dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL), 0.6, 1e-7);
                m.dire(msg::PluginTenir{0, EMPLACEMENT, {}});
                VERIFIER(Prise::vivants() == 1);
            }
            m.g.resize(std::min<std::size_t>(m.g.size(), 192 * 512));
            m.d.resize(m.g.size());
            sons[k] = {m.g, m.d, 48000};
        }
        VERIFIER(niveaux(sons[0].g).crete_db > -30 && empreinte(sons[0]) == empreinte(sons[1]));
    }
}

ESSAI(plugins_boutons_a_l_arret_l_etat_est_deja_le_bon) {
    // Rien ne joue : ce qu'on règle arrive quand même au plugin, et son état se lit tel quel, sans en charger un second.
    les_boutons();
    const Tenue ici;
    AvecBoutons m;
    dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.5)}, {}, UN_LFO));
    VERIFIER(m.la(LA));
    m.regler(reg::id::plugin_bouton1, 0.7);
    VERIFIER(dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL) == 0.7 && Prise::vivants() == 1);
    m.dire(msg::Transport{1, 0});
    m.rendre(40);
    VERIFIER(std::fabs(Prise::calcule(LEVEL) - 0.7) > 0.01);
    m.dire(msg::Transport{0, 0});
    m.rendre(900);              // la chaîne attend huit secondes de silence avant de s'éteindre
    std::this_thread::sleep_for(60ms);
    VERIFIER(dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL) == 0.7 && Prise::vivants() == 1);
    // Tourné à l'arrêt.
    Prise::tourner(LEVEL, 0.2);
    VERIFIER(m.base(0) == 0.2 && dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL) == 0.2);
}

ESSAI(plugins_boutons_un_etat_donne_et_un_etat_charge) {
    // Donné (une annulation, un morceau qui s'ouvre) : les réglages des places l'emportent, et l'on n'entend jamais l'autre
    // valeur. Chargé (un réglage tout fait) : les places le suivent, d'un coup, sans revenir en arrière.
    les_boutons();
    for (const bool partage : {false, true}) {
        const Tenue ici(partage);
        AvecBoutons m;
        dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.5)}, etat_des_boutons({{TELL, 1}, {LEVEL, 0.9}, {17, 0.3}}), {msg::Reglage{0, 0, reg::id::tranche_volume, 0}}));
        VERIFIER(m.la(LA));
        m.dire(msg::Transport{1, 0});
        m.rendre(40);
        std::size_t ici_g = m.g.size();
        m.dire(msg::PluginEtat{0, EMPLACEMENT, {etat_des_boutons({{TELL, 1}, {LEVEL, 0.05}, {17, 0.6}})}});
        m.rendre(40);
        const auto depuis = [&m](std::size_t de) { return Signal(m.g.begin() + static_cast<std::ptrdiff_t>(de), m.g.end()); };
        VERIFIER_PROCHE(entre(depuis(ici_g)).first, 0.5, 1e-6);
        VERIFIER_PROCHE(entre(depuis(ici_g)).second, 0.5, 1e-6);
        VERIFIER(Prise::calcule(17) == 0.6 && m.base(0) == 0.5 && Prise::montre(LEVEL) == 0.5 && m.tournes.empty());
        VERIFIER(dans_l_etat(m.etat_de(0, EMPLACEMENT), LEVEL) == 0.5);

        m.changes.clear();
        ici_g = m.g.size();
        m.dire(msg::PluginEtatCharger{0, EMPLACEMENT, {etat_des_boutons({{TELL, 1}, {LEVEL, 0.8}, {17, 0.1}})}});
        m.rendre(40);
        const Signal s = depuis(ici_g);
        // Il monte, et ne redescend jamais.
        VERIFIER(std::is_sorted(s.begin(), s.end()));
        VERIFIER_PROCHE(s.back(), 0.8, 1e-6);
        VERIFIER(m.base(0) == 0.8 && m.tournes.size() == 1 && m.tournes[0].place == 0 && m.tournes[0].geste == 0 && m.tournes[0].valeur == 0.8);
        VERIFIER(m.attendre([&] { return !m.changes.empty(); }));
        // Illisible, il se refuse, et les places jouent toujours.
        m.dire(msg::PluginEtatCharger{0, EMPLACEMENT, {{1, 2, 3}}});
        VERIFIER(m.erreurs.size() == 1 && m.erreurs[0].code == msg::erreur::plugin);
        m.regler(reg::id::plugin_bouton1, 0.4);
        m.rendre(20);
        VERIFIER_PROCHE(Prise::calcule(LEVEL), 0.4, 1e-7);
    }
}

ESSAI(plugins_boutons_un_plugin_bavard_ne_prend_pas_la_main) {
    // Il redit comme un geste chaque valeur qu'on lui donne ; et ce qu'un LFO lui mène, sans que personne tienne le bouton. La
    // place garde sa base. Une vraie main, elle, la déplace, et le LFO tourne autour.
    les_boutons();
    const Tenue ici(false, true);
    AvecBoutons m;
    dire_tout(m, morceau_a_boutons({place(0, LEVEL, 0.5)}, {}, UN_LFO));
    VERIFIER(m.la(LA));
    m.dire(msg::Transport{1, 0});
    m.rendre(30);
    m.regler(reg::id::plugin_bouton1, 0.4);
    for (int k = 0; k < 10; k++) {
        m.rendre(4);
        Prise::redire(LEVEL, Prise::calcule(LEVEL));
    }
    VERIFIER(m.base(0) == 0.4 && m.tournes.empty());
    Prise::tourner(LEVEL, 0.6);
    VERIFIER(m.attendre([&] { return !m.tournes.empty(); }));
    double bas = 1, haut = 0;
    for (int k = 0; k < 200; k++) {
        m.rendre(1);
        bas = std::min(bas, Prise::calcule(LEVEL));
        haut = std::max(haut, Prise::calcule(LEVEL));
    }
    VERIFIER(m.base(0) == 0.6);
    VERIFIER_PROCHE(0.5 * (bas + haut), 0.6, 0.02);
}

ESSAI(plugins_boutons_l_export_rend_ce_qu_on_entend) {
    // Une enveloppe, un pas, et la base que l'utilisateur vient de tourner chez le plugin : le fichier est celui d'une lecture, et
    // deux exports donnent les mêmes octets. (Un LFO libre n'en est pas au même point d'une lecture à l'autre.)
    les_boutons();
    const Tenue ici;
    const std::vector<msg::Message> encore = {msg::Fil{0, 0, reg::source::env_filtre, EMPLACEMENT, reg::id::plugin_bouton1}, msg::Reglage{0, 0, reg::id::fil_quantite, 40},
                                              msg::Verrou{0, 4, EMPLACEMENT, reg::id::plugin_bouton1, 0.55, 1}};
    const std::vector<msg::Message> morceau = morceau_a_boutons({place(0, LEVEL, 0.5), place(1, MODE, 0.75)}, etat_des_boutons({{LEVEL, 0.9}}), encore);
    AvecBoutons m(true);
    dire_tout(m, morceau);
    VERIFIER(m.la(LA));
    Prise::tourner(LEVEL, 0.35);
    m.rendre(12);
    const std::size_t debut = m.g.size();
    m.dire(msg::Transport{1, 0});
    m.rendre(200);
    std::vector<std::uint8_t> trames;
    chacun(morceau, [&trames](const auto& x) {
        // Ce qu'en dit l'app est d'avant le geste ; le moteur y met le sien.
        if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, msg::Plugin> && !std::is_same_v<std::decay_t<decltype(x)>, msg::PluginEtat> && !std::is_same_v<std::decay_t<decltype(x)>, msg::PluginTenir>)
            msg::coder(x, trames);
    });
    m.moteur->plugins().ajouter_a(trames, {});
    Dossier d;
    outils::Rendus faits;
    std::string pourquoi;
    outils::Rendu quoi;
    quoi.mesures = 1;
    quoi.format = outils::FormatWav::flottant32;
    Son fichiers[2];
    for (int k = 0; k < 2; k++) {
        const std::string vers = d / (std::to_string(k) + ".wav");
        VERIFIER(outils::rendre_projet(trames, vers, quoi, faits, pourquoi));
        const Wav w = lire_wav(vers);
        fichiers[k] = {w.gauche, w.droite, 48000};
    }
    VERIFIER(niveaux(fichiers[0].g).crete_db > -30 && empreinte(fichiers[0]) == empreinte(fichiers[1]));
    const Signal joue(m.g.begin() + static_cast<std::ptrdiff_t>(debut), m.g.end());
    Signal fichier = fichiers[0].g;
    fichier.resize(std::min<std::size_t>(fichier.size(), 80000));
    const int retard = retard_de(fichier, joue, 4096);
    const double nul = nul_db(fichier, joue, retard);
    std::printf("    l'export contre la lecture : %.0f dB\n", nul);
    VERIFIER(nul < -90);
}

ESSAI(plugins_boutons_sur_une_carte_qui_tourne) {
    // Huit places menées à la fois par des LFO, des gestes, des réglages, pendant que les plugins arrivent et s'en vont : aucun
    // décrochage, que du son. Sous RealtimeSanitizer, la barrière tient : le plugin d'essai alloue et prend un verrou.
    les_boutons();
    const Tenue ici;
    AvecBoutons m;
    std::vector<msg::PluginPlace> places;
    std::vector<msg::Message> encore;
    for (std::uint8_t k = 0; k < PLACES; k++) {
        places.push_back(place(k, k == 0 ? LEVEL : 10 + k, 0.5));
        encore.push_back(msg::Fil{0, k, static_cast<std::uint8_t>(reg::source::lfo1 + k % 3), EMPLACEMENT, reglage_de_la_place(k)});
        encore.push_back(msg::Reglage{0, k, reg::id::fil_quantite, 30});
    }
    dire_tout(m, morceau_a_boutons(places, {}, encore));
    VERIFIER(m.la(LA));
    m.dire(msg::Transport{1, 0});
    for (std::uint8_t k = 0; k < 24; k++) {
        m.rendre(4);
        m.regler(reglage_de_la_place(k % PLACES), 0.04 * k);
        if (k % 3 == 0) Prise::tourner(k % 2 == 0 ? LEVEL : 200, 0.03 * k);
        if (k % 5 == 0) m.etat_de(0, EMPLACEMENT);
        if (k % 8 == 7) m.dire(msg::PluginTenir{0, EMPLACEMENT, k == 15 ? places : std::vector<msg::PluginPlace>{places[0], places[4]}});
        if (k == 12) {
            m.dire(msg::Plugin{0, EMPLACEMENT, BOUTONS});
            m.rendre(2);
        }
    }
    VERIFIER(m.erreurs.empty() && m.decrochages() == 0 && Prise::inconnus() == 0);
    VERIFIER(std::all_of(m.g.begin(), m.g.end(), [](double v) { return std::fabs(v) <= 4; }) && niveaux(m.bout(24000)).crete_db > -40);
}

ESSAI(plugins_boutons_plante_pendant_qu_on_le_mene) {
    // Un pas mène un bouton où le plugin plante : le moteur tombe, comme avec tout plugin. Celui que l'app relance reçoit le même
    // morceau, joue sans lui, et rien n'est perdu : ni l'état, ni ce que tiennent les places.
    les_boutons();
    const std::vector<std::uint8_t> etat = etat_des_boutons({{17, 0.3}});
    std::vector<msg::Message> encore = UN_LFO;
    encore.push_back(msg::Verrou{0, 4, EMPLACEMENT, reg::id::plugin_bouton2, 1, 1});
    const std::vector<msg::Message> morceau = morceau_a_boutons({place(0, LEVEL, 0.5), place(1, ODD, 0)}, etat, encore);
    {
        essais::Moteur moteur;
        App app;
        VERIFIER(moteur.lancer(SECRET, true) && app.connecter(moteur.chemin) && app.saluer());
        dire_tout(app, morceau);
        msg::PluginDit dit;
        VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence == LA; }));
        app.envoyer(msg::Transport{1, 0});
        VERIFIER(moteur.attendre_fin() > 128);
    }
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    dire_tout(app, morceau);
    msg::PluginDit dit;
    VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence != ATTEND; }));
    VERIFIER(dit.presence == ECARTE && dit.id == BOUTONS);
    VERIFIER_TEXTE(dit.pourquoi, "It crashed the sound engine");
    app.envoyer(msg::Transport{1, 0});
    msg::Niveaux n;
    VERIFIER(app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[0].crete_g > -30; }));
    app.envoyer(msg::PluginEtatLire{0, EMPLACEMENT});
    msg::PluginEtatDit rendu;
    VERIFIER(app.guetter(rendu) && rendu.etat.octets == etat);
    // Le pas ôté, on lui rend sa chance : il revient avec ses places.
    app.envoyer(msg::Verrou{0, 4, EMPLACEMENT, reg::id::plugin_bouton2, 0, 0});
    app.envoyer(msg::PluginsLire{1});
    msg::PluginPlaces p;
    VERIFIER(app.guetter(p, [](const msg::PluginPlaces& x) { return x.places.size() == 2; }) && p.places[0].la == 1 && p.places[1].nom == "Odd");
    app.envoyer(msg::AuRevoir{});
    moteur.attendre_fin();
}

ESSAI(plugins_boutons_des_milliers_dans_un_vrai_moteur) {
    // La liste, par la prise : tous les boutons arrivent, dans l'ordre, pendant que l'app parle d'autre chose.
    les_boutons();
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    dire_tout(app, morceau_a_boutons({}));
    msg::PluginDit dit;
    VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence == LA; }));
    app.envoyer(msg::PluginBoutonsLire{0, EMPLACEMENT});
    app.envoyer(msg::Ping{7});
    std::size_t boutons = 0, morceaux = 0;
    bool pong = false;
    for (msg::Message m; app.recevoir(m) == 1;) {
        if (const auto* p = std::get_if<msg::Pong>(&m)) pong = p->jeton == 7;
        const auto* b = std::get_if<msg::PluginBoutons>(&m);
        if (b == nullptr) continue;
        boutons += b->boutons.size();
        morceaux++;
        if (b->faits == b->total) break;
    }
    VERIFIER(pong && boutons == 2940 && morceaux == 12);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(plugins_boutons_le_spectre_avant_les_effets) {
    les_boutons();
    UnMoteur m;
    std::vector<msg::SpectreEffets> spectres;
    std::vector<msg::Spectres> sorties;
    m.noter_les(spectres);
    m.noter_les(sorties);
    const auto bande = [](const std::vector<float>& v) { return v.empty() ? -400.0 : static_cast<double>(*std::max_element(v.begin(), v.end())); };
    // Personne ne le demande : il ne se calcule pas. Un plugin qui divise par deux, en retard de 4 096 trames : 6,02 dB entre
    // les deux, bande par bande, quel que soit le fader.
    m.dire(msg::PluginsLire{0});
    VERIFIER(m.attendre([&] { return !m.listes.empty() && m.listes.back().cherche == 0; }));
    std::vector<msg::Message> morceau = un_morceau(GAIN, etat_du_gain(0.25, 0.5));
    morceau.insert(morceau.end() - 1, msg::Reglage{0, 0, reg::id::tranche_volume, -20});
    dire_tout(m, morceau);
    m.dire(msg::Transport{1, 0});
    m.rendre(60);
    VERIFIER(spectres.empty());
    m.dire(msg::EcouteEffets{0});
    // (Sans app, le moteur ne dit pas ce qui se jette : l'essai le lit à sa source.)
    m.rendre(60);
    const mixage::PriseEffets& prise = m.moteur->atelier().prise_effets();
    const std::size_t n = mixage::Spectre::trames(48000);
    std::vector<float> quatre(4 * n), deux(2 * n);
    mixage::Spectre s;
    const auto lire = [&](std::uint64_t fin, std::size_t cote) {
        VERIFIER(prise.lire(fin, quatre.data(), n));
        for (std::size_t i = 0; i < n; i++)
            for (std::size_t c = 0; c < 2; c++) deux[2 * i + c] = quatre[4 * i + cote + c];
        return s.bandes(deux.data(), 48000);
    };
    const auto retard = static_cast<std::uint64_t>(m.moteur->atelier().retard_des_effets());
    VERIFIER(retard == TOUR + RETARD_DU_PLUGIN / 2);
    const std::vector<float> avant = lire(prise.fin() - retard, 0), apres = lire(prise.fin(), 2);
    VERIFIER(bande(avant) > -40);
    for (std::size_t b = 0; b < avant.size(); b++)
        if (avant[b] > -100) VERIFIER_PROCHE(avant[b] - apres[b], 6.02, 0.02);
    m.dire(msg::EcouteEffets{255});
    m.rendre(4);
    const std::uint64_t fini = prise.fin();
    m.rendre(4);
    VERIFIER(prise.fin() == fini);
}

ESSAI(plugins_boutons_le_spectre_des_effets_arrive_a_l_app) {
    les_boutons();
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    dire_tout(app, un_morceau(GAIN, etat_du_gain(0.25)));
    msg::PluginDit dit;
    VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence == LA; }));
    app.envoyer(msg::EcouteEffets{0});
    app.envoyer(msg::Transport{1, 0});
    msg::SpectreEffets s;
    const auto haut = [](const std::vector<float>& v) { return v.empty() ? -400.0f : *std::max_element(v.begin(), v.end()); };
    VERIFIER(app.guetter(s, [&](const msg::SpectreEffets& x) { return haut(x.avant) > -40; }));
    VERIFIER(s.tranche == 0 && s.avant.size() == mixage::Spectre::BANDES && s.apres.size() == s.avant.size());
    VERIFIER_PROCHE(haut(s.avant) - haut(s.apres), 6.02, 0.1);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

BANC(plugins_boutons_ce_que_coutent_huit_places) {
    // Huit plugins, huit places chacun, menées par un LFO ; contre les mêmes sans rien de tenu.
    const Tenue ici;
    double calcul[2] = {};
    for (int k = 0; k < 2; k++) {
        Etabli e;
        for (int n = 0; n < 8; n++) {
            Loge::prendre_les_neuves();
            e.effet(0, n, "plugin");
            const auto loge = Loge::prendre_les_neuves().at(0);
            loge->installer(charge(BOUTONS));
            if (k == 0) continue;
            BoutonsTenus tenus;
            for (int p = 0; p < PLACES; p++) {
                tenus.boutons[static_cast<std::size_t>(p)] = {true, Prise::numero(20 + p), 0};
                e.fil(0, n * 8 + p, reg::source::lfo1, "plugin.bouton" + std::to_string(p + 1), 30, n);
            }
            e.moteur().tenir(0, static_cast<std::uint8_t>(n), tenus);
        }
        e.note(0, 48, 100);
        e.rendre(0.2);
        calcul[k] = calcul_s([&] { e.rendre(4); });
    }
    dire_cout("une place menée par un LFO, plugin d'essai compris", (calcul[1] - calcul[0]) / 64, 4);
}

ECOUTE(plugins_boutons_un_lfo_sur_un_bouton) {
    // Le volume du plugin d'essai, mené par un LFO, puis par des pas toutes les 125 ms.
    const Tenue ici;
    for (int k = 0; k < 2; k++) {
        Etabli e;
        poser(e, LEVEL, 0.5);
        if (k == 0) e.fil(0, 0, reg::source::lfo1, "plugin.bouton1", 45, EMPLACEMENT);
        e.note(0, 45, 110);
        Son s = e.rendre(k == 0 ? 3 : 0.125);
        for (int n = 0; k == 1 && n < 24; n++) {
            verrou(e, n % 2 == 0, 0.05);
            const Son suite = e.rendre(0.125);
            s.g.insert(s.g.end(), suite.g.begin(), suite.g.end());
            s.d.insert(s.d.end(), suite.d.begin(), suite.d.end());
        }
        ecouter("plugins", k == 0 ? "un LFO sur un bouton" : "des pas sur un bouton", s);
    }
}
