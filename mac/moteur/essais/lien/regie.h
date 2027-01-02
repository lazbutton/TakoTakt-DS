// TakoTakt Atelier : le moteur entier dans l'essai, mené par ses messages, et dont l'essai fait tourner
// le fil du son lui-même, bloc par bloc. Rien n'y dépend de l'heure : le même essai rend le même son.
#pragma once

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <initializer_list>
#include <map>
#include <memory>
#include <span>
#include <string>
#include <thread>
#include <utility>
#include <variant>
#include <vector>

#include "essai.h"
#include "lien/moteur.h"
#include "materiel/ancre.h"
#include "materiel/midi.h"
#include "protocole_gen.h"

namespace atelier::essais {

// Une sortie qui ne tourne que quand on le lui dit.
class SortieALaMain final : public materiel::Sortie {
public:
    std::vector<materiel::Description> lister() override { return {{"main", "À la main", {44100, 48000, 96000}}}; }
    materiel::Ouverte prevue(const materiel::Choix& c) override {
        return {id, c.frequence > 0 ? c.frequence : 48000, c.bloc > 0 ? c.bloc : 512, 0};
    }
    bool ouvrir(const materiel::Choix& c, materiel::Ouverte& o, std::string&) override {
        o = ouverte = prevue(c);
        prise = false;
        ouvertures++;
        return true;
    }
    bool demarrer(materiel::Rappel& r, std::string&) override {
        rappel = &r;
        return true;
    }
    void fermer() override { rappel = nullptr; }
    Change changement() override { return Change::rien; }
    bool suspendue() const override { return prise; }

    std::string id = "main";                    // celle que prendra la prochaine ouverture
    bool prise = false;                         // le système la prend (un appel, sur un téléphone)
    int ouvertures = 0;
    materiel::Ouverte ouverte;
    materiel::Rappel* rappel = nullptr;
};

// Des ports MIDI écrits d'avance : aucun vrai port ne s'ouvre. L'essai y joue ce qu'il veut, à l'heure qu'il
// veut, et relit ce qui en est sorti : l'horloge dans « partis », ce qu'on envoie à un appareil dans « envois »,
// message par message.
class MidiALaMain final : public materiel::Midi {
public:
    ~MidiALaMain() override {
        if (a_la_fin) a_la_fin(*this);
    }
    bool ouvrir(materiel::Reception& r) override {
        vers = &r;
        return true;
    }
    std::vector<materiel::PortMidi> entrees() override { return ports; }
    std::vector<materiel::PortMidi> sorties() override { return vers_ou; }
    bool brancher(const std::string& id, int entree) override {
        branchees[id] = entree;
        return true;
    }
    void debrancher(const std::string& id) override { branchees.erase(id); }
    void envoyer(const std::string& sortie, const materiel::MessageMidi& m) override {
        if (dans_le_son) echec(__FILE__, __LINE__, "un envoi depuis le fil du son");
        partis.push_back({sortie, m});
    }
    void envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) override {
        if (dans_le_son) echec(__FILE__, __LINE__, "un envoi depuis le fil du son");
        const bool lus = materiel::decouper(octets, [&](std::span<const std::uint8_t> m) {
            if (std::none_of(vers_ou.begin(), vers_ou.end(), [&](const auto& p) { return p.id == sortie; })) return;
            envois.push_back({sortie, {m.begin(), m.end()}});
            if (a_chaque_envoi) a_chaque_envoi();
        });
        if (!lus) echec(__FILE__, __LINE__, "un envoi que le port ne lit pas");
    }

    // Le message arrive de ce port, s'il est écouté.
    void jouer(const std::string& id, std::uint64_t heure, std::initializer_list<int> octets) {
        materiel::MessageMidi m;
        m.heure = heure;
        for (int o : octets) m.octets[m.nombre++] = static_cast<std::uint8_t>(o);
        if (const auto i = branchees.find(id); vers != nullptr && i != branchees.end()) vers->recu(i->second, m);
    }

    void jouer_exclusif(const std::string& id, std::uint64_t heure, const std::vector<std::uint8_t>& octets) {
        if (const auto i = branchees.find(id); vers != nullptr && i != branchees.end()) vers->exclusif(i->second, heure, octets);
    }

    std::vector<materiel::PortMidi> ports{{"clavier", "Clavier", false}, {"ds", "Session 1", true}};
    std::map<std::string, int> branchees;
    std::vector<std::pair<std::string, materiel::MessageMidi>> partis;
    std::vector<materiel::PortMidi> vers_ou{{"sortie", "Sortie", false}};
    std::vector<std::pair<std::string, std::vector<std::uint8_t>>> envois;
    std::function<void(const MidiALaMain&)> a_la_fin;       // le moteur s'en va : ce qu'il a envoyé en dernier
    std::function<void()> a_chaque_envoi;       // de quoi débrancher l'appareil au milieu
    bool dans_le_son = false;                   // la carte prend un bloc : rien ne doit partir d'ici
    materiel::Reception* vers = nullptr;
};

// Ce que le séquenceur du moteur fait jouer, noté au passage.
struct Espion final : Meneur {
    struct Vu {
        std::uint64_t trame = 0;
        Evenement e;
    };
    explicit Espion(sequence::Conducteur& c) : vrai(c), vus(1 << 17) {}
    void voir_les_ordres() noexcept [[clang::nonblocking]] override { vrai.voir_les_ordres(); }
    void faire_les_ordres() noexcept [[clang::nonblocking]] override { vrai.faire_les_ordres(); }
    std::uint32_t jouent() const noexcept [[clang::nonblocking]] override { return vrai.jouent(); }
    std::uint32_t forcent() const noexcept [[clang::nonblocking]] override { return vrai.forcent(); }
    std::uint32_t taisent() const noexcept [[clang::nonblocking]] override { return vrai.taisent(); }
    std::uint32_t projet() const noexcept [[clang::nonblocking]] override { return vrai.projet(); }
    void retarder(int trames) noexcept [[clang::nonblocking]] override { vrai.retarder(trames); }
    void tour(Contexte& ctx, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        const std::uint32_t avant = file.nombre;
        vrai.tour(ctx, file);
        for (std::uint32_t i = avant; i < file.nombre && nombre < vus.size(); i++) vus[nombre++] = {ctx.trame + file.place[i].quand, file.place[i]};
    }
    sequence::Conducteur& vrai;
    std::vector<Vu> vus;
    std::size_t nombre = 0;
};

struct Regie {
    lien::Serveur serveur{"", "", "essai"};     // sans app : ce qu'il dirait se perd, sauf ce que note noter_les
    SortieALaMain* sortie = nullptr;
    MidiALaMain* midi = nullptr;
    std::unique_ptr<lien::Moteur> moteur;
    std::unique_ptr<Espion> espion;
    std::vector<double> g, d;                   // tout ce que la carte a reçu
    // L'heure du Mac, que l'essai fait avancer d'un bloc à chaque bloc, et ce dont chaque réveil la rate (en
    // secondes).
    double heure = 1000;
    std::function<double()> reveil;
    // Après chaque bloc, avant que le moteur ne lise ses relevés : pour un essai qui les veut tous.
    std::function<void()> avant_la_ronde;
    bool ecarts_permis = false;                 // l'essai fait jouer le garde-fou exprès
    bool bloquee = false;                       // la console n'a pas rempli l'anneau : elle attend ce qui ne vient pas

    // « exemples » : les modules d'exemple de l'ossature, dont on connaît le son, et non les vrais.
    // « comme_l_export » : voir Moteur. « exporte » : ce que devient un export, plutôt que d'en lancer un.
    explicit Regie(double frequence = 48000, std::uint32_t bloc = 512, bool exemples = false, bool comme_l_export = false,
                   std::unique_ptr<lien::Export> exporte = std::make_unique<lien::ExportAPart>()) {
        fabrique::exemples_seulement(exemples);
        auto s = std::make_unique<SortieALaMain>();
        sortie = s.get();
        auto m = std::make_unique<MidiALaMain>();
        midi = m.get();
        moteur = std::make_unique<lien::Moteur>(serveur, lien::OptionsMoteur{false, comme_l_export}, std::move(s), std::move(m), std::move(exporte));
        espion = std::make_unique<Espion>(moteur->conducteur());
        moteur->atelier().mener(espion.get());
        dire(msg::Sortie{"main", frequence, bloc});
        rendre(0);
    }
    ~Regie() {
        fabrique::exemples_seulement(false);
        // Le garde-fou (noyau/garde.h) cache ce que le moteur rend de travers : ici, il le dit.
        if (moteur && !ecarts_permis && moteur->atelier().ecartes() > 0) echec(__FILE__, __LINE__, std::to_string(moteur->atelier().ecartes()) + " lots n'étaient pas du son");
    }
    Regie(const Regie&) = delete;
    Regie& operator=(const Regie&) = delete;

    static std::uint64_t tops(double secondes) { return static_cast<std::uint64_t>(secondes / materiel::secondes_par_top() + 0.5); }

    // Un message, passé par ses octets, comme par la prise.
    template <typename M>
    void dire(const M& m) {
        std::vector<std::uint8_t> o;
        msg::coder(m, o);
        msg::Decoupeur decoupeur;
        decoupeur.ajouter(o);
        std::vector<std::uint8_t> corps;
        msg::Message lu;
        std::uint16_t code = 0;
        if (decoupeur.suivante(corps) && msg::decoder(corps, lu, code) == msg::Lu::ok) moteur->recu(lu, code);
        else echec(__FILE__, __LINE__, "un message ne se relit pas");
    }

    // Tout ce que le moteur dit de cette sorte, à partir d'ici.
    template <typename M>
    void noter_les(std::vector<M>& dits) {
        serveur.temoin = [&dits, avant = std::move(serveur.temoin)](const std::vector<std::uint8_t>& trame) {
            if (avant) avant(trame);
            msg::Message lu;
            std::uint16_t code = 0;
            if (msg::decoder(std::span(trame).subspan(4), lu, code) != msg::Lu::ok) echec(__FILE__, __LINE__, "le moteur dit un message illisible");
            if (const auto* m = std::get_if<M>(&lu)) dits.push_back(*m);
        };
    }

    // Des blocs de la carte. Avant chacun, la console a pris toute son avance : aucun décrochage n'est
    // permis, et si elle n'y arrive pas l'essai le dit.
    void rendre(int blocs) {
        const std::uint32_t n = sortie->ouverte.bloc;
        std::vector<float> tampon(2 * static_cast<std::size_t>(n));
        for (int b = 0; b < blocs && !bloquee; b++) {
            ds::FilConsole& c = moteur->console();
            // Son fil regarde l'anneau toutes les deux millisecondes : un ordre vide le réveille tout de suite.
            for (int fois = 0; c.attente() < c.avance(); fois++) {
                if (fois > 20000) {
                    bloquee = true;
                    return;
                }
                if (fois % 100 == 0) c.faire([](ds::ConsoleDS&) {});
                std::this_thread::sleep_for(std::chrono::microseconds(fois < 100 ? 5 : 500));
            }
            midi->dans_le_son = true;
            sortie->rappel->remplir({tampon.data(), 2}, {tampon.data() + 1, 2}, n, tops(heure + (reveil ? reveil() : 0)));
            midi->dans_le_son = false;
            heure += n / sortie->ouverte.frequence;
            for (std::uint32_t i = 0; i < n; i++) {
                g.push_back(tampon[2 * i]);
                d.push_back(tampon[2 * i + 1]);
            }
            if (avant_la_ronde) avant_la_ronde();
            moteur->ronde();
        }
        moteur->ronde();
        moteur->entendre_la_place();        // la ronde ne le fait que trente fois par seconde, à l'horloge
    }
    // Ce que relève le moteur Atelier, au plus tôt. La ronde lit les mêmes relevés, à l'heure de l'horloge :
    // on joue jusqu'à en avoir un à soi.
    Releve releve() {
        Releve r, dernier;
        for (bool vu = false; !vu && !bloquee;) {
            rendre(static_cast<int>(512 / sortie->ouverte.bloc) + 1);
            while (moteur->atelier().relever(r)) {
                dernier = r;
                vu = true;
            }
        }
        return dernier;
    }
    std::uint64_t trames() { return moteur->atelier().trames(); }
    std::uint32_t decrochages() const { return sortie->rappel->decrochages(); }
};

}  // namespace atelier::essais
