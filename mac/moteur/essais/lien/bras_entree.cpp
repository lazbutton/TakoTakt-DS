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
            if (entre) entre(avant);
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
    std::function<void(double)> entre;      // ce que le moteur vient d'envoyer, avant que l'air n'en sonne : l'heure de ce bloc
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

ESSAI(bras_entree_sa_machine_revient_a_sa_place) {
    // Un bras joue une machine par le MIDI et l'entend par l'entrée. La machine : un coup, dès que sa note arrive. Il doit ressortir
    // à la place que le séquenceur a donnée à la note, pas un chemin plus tard ; et rien d'autre ne bouge.
    struct Cas {
        double sortie, entree;
        std::uint32_t bloc;
        bool effets;
    };
    for (const Cas& c : {Cas{48000, 48000, 256, false}, Cas{48000, 44100, 512, true}, Cas{44100, 48000, 512, false}, Cas{96000, 48000, 512, true}}) {
        Scene s(c.sortie, c.entree, c.bloc);
        std::vector<double> coups;              // les secondes où elle frappe
        s.air = [&coups](double x) {
            double v = 0;
            for (const double quand : coups)
                if (const double d = (x - quand) / 0.00025; std::fabs(d) < 1) v += 0.4 * (1 + std::cos(std::numbers::pi * d)) / 2;
            return v;
        };
        const msg::Effet sien{BASSE, 0, reg::code_module::limiteur}, autre{8, 0, reg::code_module::limiteur}, autre2{8, 1, reg::code_module::limiteur};
        const msg::Reglages motif{BASSE, {{0, id::piste_machine, 1}, {0, id::motif_sens, 5}, {0, id::motif_suit, 0}, {0, id::pas_actif, 1}, {4, id::pas_actif, 1}, {8, id::pas_actif, 1}, {12, id::pas_actif, 1}}};
        if (c.effets) s.morceau(motif, sien, autre, autre2);
        else s.morceau(motif);
        s.r.dire(msg::MidiLire{});
        s.r.dire(msg::PistePort{BASSE, "sortie"});
        s.r.dire(msg::EntreeOuvrir{""});
        s.jouer_s(0.5);
        VERIFIER(s.dit().etat == 1 && s.dit().tard == 0);
        s.r.dire(msg::Transport{1, 0});
        // Ce qui vient de partir arrive à la machine à l'heure dite, ou tout de suite si elle est passée.
        std::size_t lus = s.r.midi->partis.size();
        int en_retard = 0;
        s.entre = [&](double ici) {
            for (; lus < s.r.midi->partis.size(); lus++) {
                const materiel::MessageMidi& m = s.r.midi->partis[lus].second;
                if ((m.octets[0] & 0xF0) != 0x90 || m.octets[2] == 0) continue;
                const double voulue = static_cast<double>(m.heure) * materiel::secondes_par_top();
                if (voulue < ici) en_retard++;
                coups.push_back(std::max(voulue, ici));
            }
        };
        for (int blocs = 0; coups.size() < 6 && blocs < 4 * s.f / s.n; blocs++) s.jouer_s(s.n / s.f);
        VERIFIER(coups.size() >= 6);
        s.jouer_s(0.4);
        VERIFIER(en_retard == 0);
        // La place de chaque note : la trame où elle a été décidée, et ce que le moteur met à la sortir.
        int k = 0;
        double pire = 0;
        const auto retard = static_cast<std::uint64_t>(s.r.moteur->atelier().retard());
        for (std::size_t i = 0; i < s.r.espion->nombre && k < 5; i++) {
            const Espion::Vu& v = s.r.espion->vus[i];
            if (v.e.sorte != atelier::Sorte::NoteJouee) continue;
            const auto place = static_cast<std::ptrdiff_t>(v.trame + retard), large = static_cast<std::ptrdiff_t>(0.05 * s.f);
            const auto debut = s.r.g.begin() + place - large, fin = s.r.g.begin() + place + large;
            const auto ou = std::max_element(debut, fin, [](double a, double b) { return std::fabs(a) < std::fabs(b); });
            VERIFIER(std::fabs(*ou) > 0.02);
            pire = std::max(pire, std::fabs(static_cast<double>(ou - s.r.g.begin() - place)) / s.f * 1000);
            k++;
        }
        std::printf("    %.0f Hz, entrée %.0f, blocs de %u : chemin %.1f ms, avance %.1f ms, à %.2f ms de sa place\n", s.f, c.entree, c.bloc, static_cast<double>(s.dit().retard),
                    1000 * s.r.moteur->atelier().avance() / s.f, pire);
        VERIFIER(k == 5 && pire < 0.25);
    }
}

ESSAI(bras_entree_l_avance_se_prend_a_l_arret) {
    // Branché en pleine lecture, le bras n'a pas encore son avance : l'app sait de combien la machine arrive en retard. Un arrêt, et
    // elle est à sa place.
    Scene s;
    s.morceau(msg::Reglages{BASSE, {{0, id::motif_sens, 5}, {0, id::pas_actif, 1}}});
    s.r.dire(msg::MidiLire{});
    s.r.dire(msg::PistePort{BASSE, "sortie"});
    s.r.dire(msg::EntreeOuvrir{""});
    s.r.dire(msg::Transport{1, 0});
    s.jouer_s(0.4);
    VERIFIER(s.dit().tard == 0 && s.r.moteur->atelier().avance() == 0);
    s.r.dire(msg::Reglage{BASSE, 0, id::piste_machine, 1});
    s.jouer_s(0.4);
    std::printf("    en pleine lecture : %.1f ms après sa place\n", static_cast<double>(s.dit().tard));
    VERIFIER(s.dit().tard > 5 && s.r.moteur->atelier().avance() == 0);
    s.r.dire(msg::Transport{0, 0});
    s.jouer_s(0.4);
    VERIFIER(s.dit().tard == 0 && s.r.moteur->atelier().avance() > 0);
    // Il ne joue plus cette machine : tout le reste cesse d'attendre.
    s.r.dire(msg::Reglage{BASSE, 0, id::piste_machine, 0});
    s.jouer_s(0.2);
    VERIFIER(s.r.moteur->atelier().avance() == 0);
}

ESSAI(bras_entree_une_note_jouee_a_la_main_n_attend_pas_l_avance) {
    // Le même clavier, la même note sur une autre piste, avec et sans une machine qui fait décider le reste plus tôt.
    const auto de_la_touche_au_son = [](bool machine) {
        Scene s;
        s.morceau(msg::Reglage{BASSE, 0, id::piste_machine, machine ? 1.0 : 0.0}, msg::Reglage{2, 0, id::env_ampli_attaque, 0});
        s.r.dire(msg::MidiLire{});
        s.r.dire(msg::MidiEntree{"clavier", 1, 2, 0});
        s.r.dire(msg::EntreeOuvrir{""});
        s.jouer_s(0.5);
        VERIFIER((s.r.moteur->atelier().avance() > 0) == machine);
        const std::size_t avant = s.r.g.size();
        s.r.midi->jouer("clavier", Regie::tops(s.r.heure), {0x90, 60, 100});
        s.jouer_s(0.3);
        std::size_t i = avant;
        while (i < s.r.g.size() && std::fabs(s.r.g[i]) < 1e-3) i++;
        VERIFIER(i < s.r.g.size());
        return 1000 * static_cast<double>(i - avant) / s.f;
    };
    const double sans = de_la_touche_au_son(false), avec = de_la_touche_au_son(true);
    std::printf("    de la touche au son : %.1f ms, avec une machine %.1f ms\n", sans, avec);
    VERIFIER(std::fabs(avec - sans) < 1.4);
}
