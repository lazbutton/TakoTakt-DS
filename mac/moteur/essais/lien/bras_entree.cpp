// TakoTakt Atelier : un bras dont le son vient de l'entrée (piste.entree), dans le moteur entier : deux cartes qui ne comptent pas
// ensemble, un bruit à telle seconde dans l'air, et la trame où il ressort. Le retard que lit l'app est celui-là.
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <numbers>
#include <string>
#include <thread>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "materiel/entree.h"
#include "materiel/larsen.h"
#include "mesures/banc.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
constexpr std::uint8_t MORCEAU = reg::tranche::morceau, BASSE = 1;

// Une entrée que l'essai fait tourner, et qu'on peut arracher.
class Machine final : public materiel::Entree {
public:
    std::vector<materiel::DescriptionEntree> lister() override { return {{nom, "Machine", 2, {frequence}}}; }
    std::string celle_du_systeme() override { return nom; }
    materiel::RefusEntree ouvrir(const std::string&, materiel::EntreeOuverte& o, std::string&) override {
        o = {nom, "Machine", frequence, BLOC, 2, RETARD};
        return materiel::RefusEntree::aucun;
    }
    materiel::RefusEntree demarrer(materiel::Arrivee& a, std::string&) override {
        vers = &a;
        return materiel::RefusEntree::aucun;
    }
    void fermer() override { vers = nullptr; }
    Change changement() override { return std::exchange(change, Change::rien); }
    void jusqu_a(double heure, const std::function<double(double)>& air) {
        float t[2 * BLOC];
        for (; entree + BLOC / frequence <= heure; entree += BLOC / frequence) {
            for (std::uint32_t i = 0; i < BLOC; i++) t[2 * i] = t[2 * i + 1] = static_cast<float>(air(entree + (i - static_cast<double>(RETARD)) / frequence));
            if (vers != nullptr) vers->recevoir(t, t + 1, 2, BLOC, Regie::tops(entree), Regie::tops(heure));
        }
    }
    static constexpr std::uint32_t BLOC = 256, RETARD = 120;
    std::string nom = "machine";
    double frequence = 48000, entree = 1000;
    Change change = Change::rien;
    materiel::Arrivee* vers = nullptr;
};

// Le moteur, et une machine qui joue « air » à telle seconde.
struct Scene {
    static constexpr double CONVERTIR_S = 0.0013;
    explicit Scene(double sortie = 48000, double entree = 48000, std::uint32_t bloc = 256) : f(sortie), n(bloc), r(sortie, bloc) {
        auto x = std::make_unique<Machine>();
        m = x.get();
        m->frequence = entree;
        r.moteur->entree(std::move(x));
        r.moteur->horloge([this] { return Regie::tops(r.heure); });
        r.noter_les(dits);
    }
    template <typename... L>
    void morceau(const L&... encore) {
        r.dire(msg::ProjetDebut{});
        r.dire(msg::Reglage{BASSE, 0, id::piste_entree, 1});
        (r.dire(encore), ...);
        r.dire(msg::ProjetFin{});
    }
    void jouer_s(double secondes) {
        for (int k = 0; k < static_cast<int>(std::ceil(secondes * f / n)); k++) {
            const double avant = r.heure, sort = avant + n / f + CONVERTIR_S;
            if (r.g.empty() || debut < 0) debut = sort - static_cast<double>(r.g.size()) / f;
            r.sortie->rappel->sortira(Regie::tops(sort));
            r.rendre(1);
            r.heure = avant + n / f;
            m->jusqu_a(r.heure, air);
        }
    }
    // Les derniers temps de ce que la carte a reçu.
    std::vector<double> fin(double secondes) const { return {r.g.end() - static_cast<std::ptrdiff_t>(secondes * f), r.g.end()}; }
    double crete(double secondes) const {
        double c = 0;
        for (const double v : fin(secondes)) c = std::max(c, std::fabs(v));
        return c;
    }
    const msg::EntreeDesBras& dit() const { return dits.back(); }

    double f;
    std::uint32_t n;
    Regie r;
    Machine* m = nullptr;
    std::vector<msg::EntreeDesBras> dits;
    std::function<double(double)> air = [](double) { return 0.0; };
    double debut = -1;          // la seconde où s'entend la première trame de ce qu'a reçu la carte
};
double note(double s) { return 0.25 * std::sin(2 * std::numbers::pi * 110 * s); }

}  // namespace

ESSAI(bras_entree_le_retard_dit_a_l_app_est_celui_qu_on_mesure) {
    struct Cas {
        double sortie, entree;
        std::uint32_t bloc;
        bool effets;
    };
    for (const Cas& c : {Cas{48000, 48000, 256, false}, Cas{48000, 44100, 256, true}, Cas{44100, 48000, 512, true}, Cas{96000, 48000, 512, true}}) {
        Scene s(c.sortie, c.entree, c.bloc);
        // Un limiteur, qui regarde en avant : sur le bras, puis plus encore sur un autre, qu'il doit attendre.
        const msg::Effet sien{BASSE, 0, reg::code_module::limiteur}, autre{8, 0, reg::code_module::limiteur}, autre2{8, 1, reg::code_module::limiteur};
        if (c.effets) s.morceau(sien, autre, autre2);
        else s.morceau();
        s.r.dire(msg::EntreeOuvrir{""});
        s.jouer_s(0.5);
        // Un coup d'un quart de milliseconde, à cette seconde-là dans l'air.
        const double quand = s.r.heure + 0.2;
        s.air = [quand](double x) {
            const double d = (x - quand) / 0.00025;
            return std::fabs(d) < 1 ? 0.4 * (1 + std::cos(std::numbers::pi * d)) / 2 : 0.0;
        };
        s.jouer_s(0.6);
        const auto ou = std::max_element(s.r.g.begin(), s.r.g.end(), [](double a, double b) { return std::fabs(a) < std::fabs(b); }) - s.r.g.begin();
        // (Le limiteur du bras baisse ce coup avant lui : il reste bien au-dessus de tout le reste, qui est du silence.)
        VERIFIER(std::fabs(s.r.g[static_cast<std::size_t>(ou)]) > 0.02);
        const double mesure = 1000 * (s.debut + static_cast<double>(ou) / s.f - quand);
        VERIFIER(!s.dits.empty() && s.dit().etat == 1);
        std::printf("    %.0f Hz, entrée %.0f, blocs de %u : dit %.2f ms, mesuré %.2f ms\n", s.f, c.entree, c.bloc, static_cast<double>(s.dit().retard), mesure);
        VERIFIER(std::fabs(mesure - static_cast<double>(s.dit().retard)) < 0.1);
    }
}

ESSAI(bras_entree_la_carte_s_ouvre_pour_elle_a_l_arret) {
    // Rien n'a encore joué, la carte est fermée : brancher une machine et l'entendre ne demande pas de lire le morceau.
    Scene s;
    s.air = note;
    std::this_thread::sleep_for(std::chrono::milliseconds(1100));       // (rien ne vient de sonner : le réveil ne la rouvre pas)
    s.r.moteur->veiller(true);
    s.r.moteur->veiller(false);
    VERIFIER(s.r.sortie->rappel == nullptr);
    s.morceau();
    s.r.dire(msg::EntreeOuvrir{""});
    s.r.moteur->ronde();
    VERIFIER(s.r.sortie->rappel != nullptr);
    s.jouer_s(0.5);
    VERIFIER(s.crete(0.1) > 0.2);
}

ESSAI(bras_entree_fermee_arrachee_jamais_un_bruit) {
    Scene s;
    s.air = note;
    s.morceau();
    s.jouer_s(0.3);
    VERIFIER(s.crete(0.3) == 0 && s.dit().etat == 0 && s.dit().retard == 0);
    s.r.dire(msg::EntreeOuvrir{""});
    s.jouer_s(0.5);
    VERIFIER(s.crete(0.1) > 0.2 && s.dit().etat == 1);
    // Arrachée en plein son, rebranchée, puis fermée.
    s.m->change = materiel::Entree::Change::partie;
    s.jouer_s(0.4);
    VERIFIER(s.crete(0.1) == 0 && s.dit().etat == 0);
    s.r.dire(msg::EntreeOuvrir{""});
    s.jouer_s(0.5);
    VERIFIER(s.crete(0.1) > 0.2);
    s.r.dire(msg::EntreeFermer{});
    s.jouer_s(0.4);
    VERIFIER(s.crete(0.1) == 0 && s.dit().etat == 0);
    std::printf("    cassure : %.0f dB\n", banc::cassure_db(s.r.g));
    VERIFIER(banc::cassure_db(s.r.g) < -50);
}

ESSAI(bras_entree_au_micro_et_au_haut_parleur_du_mac_elle_se_tait) {
    VERIFIER(materiel::ferait_un_larsen("BuiltInMicrophoneDevice", "BuiltInSpeakerDevice"));
    VERIFIER(!materiel::ferait_un_larsen("BuiltInMicrophoneDevice", "BuiltInHeadphoneOutputDevice"));
    VERIFIER(!materiel::ferait_un_larsen("une carte", "BuiltInSpeakerDevice"));

    // Dans le moteur entier : le micro de l'appareil et son haut-parleur, du silence, et l'app l'apprend. Un casque, on l'entend ;
    // retiré, plus rien.
    Scene s;
    s.air = note;
    s.m->nom = "BuiltInMicrophoneDevice";
    const auto sortir_par = [&s](const char* id) {
        s.r.sortie->id = id;
        s.r.dire(msg::Sortie{"", s.f, s.n});
        s.debut = -1;
        s.jouer_s(0.4);
    };
    s.morceau();
    s.r.dire(msg::EntreeOuvrir{""});
    sortir_par("BuiltInSpeakerDevice");
    VERIFIER(s.crete(0.4) == 0 && s.dit().etat == 2);
    sortir_par("BuiltInHeadphoneOutputDevice");
    VERIFIER(s.crete(0.1) > 0.2 && s.dit().etat == 1);
    sortir_par("BuiltInSpeakerDevice");
    VERIFIER(s.crete(0.3) < 1e-6 && s.dit().etat == 2);
}

ESSAI(bras_entree_un_morceau_sans_elle_n_en_dit_rien) {
    Scene s;
    s.air = note;
    s.r.dire(msg::ProjetDebut{});
    s.r.dire(msg::ProjetFin{});
    s.r.dire(msg::EntreeOuvrir{""});
    s.jouer_s(0.3);
    VERIFIER(s.dits.empty() && s.crete(0.3) == 0);
}

ESSAI(bras_entree_les_scenes_et_break_la_font_taire) {
    // Deux scènes d'une mesure à 120 : la seconde ne joue pas le bras. À l'arrêt, on l'entend toujours.
    Scene s;
    s.air = note;
    s.morceau(msg::Reglages{MORCEAU, {{0, id::morceau_tempo, 120}, {0, id::morceau_nb_scenes, 2}, {0, id::scene_cycle, 1}, {1, id::scene_cycle, 1}, {1, id::scene_basse, 0}}});
    s.r.dire(msg::EntreeOuvrir{""});
    s.jouer_s(0.5);
    VERIFIER(s.crete(0.1) > 0.2);
    s.r.dire(msg::LireDeroule{0, 0});
    s.jouer_s(1.8);
    VERIFIER(s.crete(0.3) > 0.2);
    s.jouer_s(1.2);
    VERIFIER(s.crete(0.3) < 1e-6);
    // Relu depuis la première : Break la tait, comme les notes d'une basse ; lâché, elle revient.
    s.r.dire(msg::LireDeroule{0, 0});
    s.jouer_s(0.5);
    VERIFIER(s.crete(0.2) > 0.2);
    s.r.dire(msg::LiveDose{reg::geste::break_, 0.5F});
    s.jouer_s(0.4);
    VERIFIER(s.crete(0.2) < 1e-6);
    s.r.dire(msg::LiveDose{reg::geste::break_, 0});
    s.jouer_s(0.4);
    VERIFIER(s.crete(0.2) > 0.2);
    s.jouer_s(1.2);
    VERIFIER(s.crete(0.2) < 1e-6);
    s.r.dire(msg::Transport{0, 0});
    s.jouer_s(0.5);
    VERIFIER(s.crete(0.1) > 0.2);
    VERIFIER(banc::cassure_db(s.r.g) < -50);
}
