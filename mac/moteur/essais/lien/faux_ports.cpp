// TakoTakt Atelier : les faux ports de l'app à l'essai (materiel/midi_essai.h), au moteur lancé pour de vrai (S73) : on y
// joue, on y lit ce qui en sort, on branche et débranche ; et ce que S71 n'avait que lu dans le serveur : les rôles
// dits avant d'ouvrir le MIDI, les adieux aux pads dans le même envoi que l'au revoir.
#include <cstddef>
#include <cstdint>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#include <fcntl.h>
#include <poll.h>
#include <unistd.h>

#include "essai.h"
#include "lien/claviers.h"
#include "materiel/midi.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "protocole_gen.h"
#include "sequence/direct.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr std::uint16_t CANAL_10 = 1 << 9;

struct FauxPorts {
    Dossier d;
    void ports(const std::string& lignes) const { std::ofstream(d / "ports.txt") << lignes; }
    void ordre(const std::string& lignes) const {
        const int f = open((d / "ordres").c_str(), O_WRONLY | O_NONBLOCK);
        VERIFIER(f >= 0 && write(f, lignes.data(), lignes.size()) == static_cast<ssize_t>(lignes.size()));
        if (f >= 0) close(f);
    }
    // Ce qu'il a dit, sans les trames : « joue mini 903c64, envoi lampes 99247f ».
    std::string dit() const {
        std::ifstream f(d / "dit.txt");
        std::string s;
        for (std::string quoi, trame, port, octets, ligne; std::getline(f, ligne);) {
            std::istringstream l(ligne);
            std::getline(l, quoi, '\t');
            std::getline(l, trame, '\t');
            std::getline(l, port, '\t');
            std::getline(l, octets, '\t');
            s += (s.empty() ? "" : ", ") + quoi + (port.empty() ? "" : " " + port + " " + octets);
        }
        return s;
    }
};

// Plusieurs messages en une écriture, comme les envoie l'app.
struct Envoi {
    std::vector<std::uint8_t> octets;
    template <typename M>
    Envoi& et(const M& m) {
        msg::coder(m, octets);
        return *this;
    }
};

}  // namespace

ESSAI(faux_ports_un_appareil_joue_s_allume_et_s_en_va) {
    const FauxPorts faux;
    faux.ports("e\tmini\tUn appareil\ns\tlampes\tUn appareil\n");
    essais::Moteur m;
    m.options = {"--faux-midi", faux.d.chemin};
    App app;
    VERIFIER(m.lancer() && app.connecter(m.chemin) && app.saluer());
    // Les rôles d'abord : à l'instant où ses ports se disent, un pad ne joue déjà plus.
    app.brut(Envoi{}.et(msg::MidiSurface{"mini", CANAL_10, {28}}).et(msg::MidiPiste{2}).et(msg::MidiLire{}).octets);
    msg::MidiPorts ports;
    VERIFIER(app.guetter(ports) && ports.entrees.size() == 1 && ports.entrees[0].nom == "Un appareil" && ports.sorties.size() == 1);
    faux.ordre("joue\tmini\t992464\njoue\tmini\tb01c41\njoue\tmini\tf07e7ff7\njoue\tmini\t903c5a\n");
    std::vector<std::vector<std::uint8_t>> surface;
    msg::NoteJouee note;
    for (msg::Message x; app.recevoir(x) == 1;) {
        if (const auto* s = std::get_if<msg::SurfaceMidi>(&x)) surface.push_back(s->message.octets);
        if (const auto* n = std::get_if<msg::NoteJouee>(&x)) {
            note = *n;
            break;
        }
    }
    VERIFIER(surface == (std::vector<std::vector<std::uint8_t>>{{0x99, 0x24, 0x64}, {0xB0, 0x1C, 0x41}, {0xF0, 0x7E, 0x7F, 0xF7}}));
    VERIFIER(note.tranche == 2 && note.note == 60 && note.velocite == 90 && note.midi == 1);

    // Débranché, il ne reçoit plus rien et ne joue plus ; ce qui part vers lui se perd.
    faux.ports("");
    faux.ordre("ports\n");
    VERIFIER(app.guetter(ports) && ports.entrees.empty() && ports.sorties.empty());
    faux.ordre("joue\tmini\t992464\n");
    app.envoyer(msg::MidiEnvoyer{"lampes", {{0x99, 0x24, 0x01}}});
    app.envoyer(msg::Ping{7});
    msg::Pong fait;
    VERIFIER(app.guetter(fait) && fait.jeton == 7);
    faux.ports("e\tmini\tUn appareil\ns\tlampes\tUn appareil\n");
    faux.ordre("ports\n");
    VERIFIER(app.guetter(ports) && ports.entrees.size() == 1);

    // L'app se ferme : ses adieux et l'au revoir en une écriture. Tout est parti quand le moteur finit.
    app.brut(Envoi{}.et(msg::MidiEnvoyer{"lampes", {{0x99, 0x24, 0x00, 0x90, 0x01, 0x00}}}).et(msg::AuRevoir{}).octets);
    VERIFIER(m.attendre_fin() == 0);
    VERIFIER_TEXTE(faux.dit(), "ouvert, joue mini 992464, joue mini b01c41, joue mini f07e7ff7, joue mini 903c5a, perdu lampes 992401, envoi lampes 992400900100");
}

// Une app publiée a une carte son : le programme lui refuserait ces ports, même si elle les demandait.
ESSAI(faux_ports_jamais_avec_le_son) {
    const Dossier d;
    essais::Moteur m;
    m.options = {"--faux-midi", d.chemin};
    VERIFIER(!m.lancer(SECRET, true, false));
    VERIFIER(m.attendre_fin() == 2 && !m.prise_la());
    VERIFIER_TEXTE(d.liste(), "");
}

// Le tuyau qui réveille le fil des ordres, pris pendant qu'on y écrit (S73) : le drapeau se baissait avant que le tuyau
// ne se vide, et un message arrivé entre les deux laissait le tuyau vide et le drapeau levé. Plus rien ne réveillait
// alors le moteur : carte fermée, les pads ne faisaient plus rien ; ouverte, ils attendaient la ronde, 33 ms.
ESSAI(faux_ports_un_reveil_ne_se_perd_pas) {
    sequence::Direct direct;
    lien::Claviers c(materiel::creer_midi(false), direct);
    const auto a_lire = [&c] {
        pollfd f{c.reveil(), POLLIN, 0};
        return poll(&f, 1, 0) == 1;
    };
    for (int tour = 0; tour < 40; tour++) {
        std::thread midi([&c] {
            for (int i = 0; i < 2000; i++) c.ports_changes();
        });
        for (int i = 0; i < 2000; i++)
            if (a_lire()) c.vider();
        midi.join();
        if (a_lire()) c.vider();
        c.ports_changes();
        if (!a_lire()) {
            echec(__FILE__, __LINE__, "le tour " + std::to_string(tour) + " : plus rien ne réveille le fil des ordres");
            return;
        }
        c.vider();
    }
}
