// TakoTakt Atelier : les faux ports de l'app à l'essai (materiel/midi_essai.h), au moteur lancé pour de vrai (S73) : on y
// joue, on y lit ce qui en sort, on branche et débranche ; et ce que S71 n'avait que lu dans le serveur : les rôles
// dits avant d'ouvrir le MIDI, les adieux aux pads dans le même envoi que l'au revoir.
#include <algorithm>
#include <csignal>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <initializer_list>
#include <memory>
#include <span>
#include <sstream>
#include <string>
#include <thread>
#include <variant>
#include <vector>

#include <fcntl.h>
#include <poll.h>
#include <sys/wait.h>
#include <unistd.h>

#include "essai.h"
#include "lien/claviers.h"
#include "lien/regie.h"
#include "materiel/midi.h"
#include "moteur_lance.h"
#include "noyau/outils.h"
#include "outils/lecture.h"
#include "protocole_gen.h"
#include "registre_gen.h"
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
    // Ce qu'il a dit, sans les trames ni les heures : « joue mini 903c64, envoi lampes 99247f ».
    std::string dit() const {
        std::ifstream f(d / "dit.txt");
        std::string s;
        for (std::string quoi, trame, heure, port, octets, ligne; std::getline(f, ligne);) {
            std::istringstream l(ligne);
            std::getline(l, quoi, '\t');
            std::getline(l, trame, '\t');
            std::getline(l, heure, '\t');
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

// L'app se ferme d'un seul geste : ses adieux et l'au revoir dans la prise, puis l'entrée standard fermée
// (app/src/principal/moteur.ts). Un moteur qui tarde trouve les deux ensemble : il regardait l'entrée d'abord, et
// finissait sans lire la prise, les pads allumés (grille-duo, « quitter l'app éteint les deux appareils », sur la machine
// de la CI le 24 décembre 2026). Ici il est arrêté le temps que l'app fasse tout, pour que rien ne tienne à l'heure : ce
// qu'elle a écrit avant de partir se lit jusqu'au bout. Et de même si elle meurt sans au revoir.
ESSAI(faux_ports_les_adieux_se_lisent_meme_l_entree_deja_fermee) {
    for (const bool au_revoir : {true, false}) {
        const FauxPorts faux;
        faux.ports("s\tlampes\tUn appareil\n");
        essais::Moteur m;
        m.options = {"--faux-midi", faux.d.chemin};
        App app;
        VERIFIER(m.lancer() && app.connecter(m.chemin) && app.saluer());
        app.envoyer(msg::MidiLire{});
        msg::MidiPorts ports;
        VERIFIER(app.guetter(ports) && ports.sorties.size() == 1);
        // Arrêté pour de bon avant qu'on n'écrive : sinon il pourrait lire entre la prise et l'entrée.
        kill(m.pid, SIGSTOP);
        int etat = 0;
        VERIFIER(waitpid(m.pid, &etat, WUNTRACED) == m.pid && WIFSTOPPED(etat));
        Envoi adieux;
        adieux.et(msg::MidiEnvoyer{"lampes", {{0x99, 0x24, 0x00}}}).et(msg::MidiEnvoyer{"lampes", {{0x90, 0x01, 0x00}}});
        if (au_revoir) adieux.et(msg::AuRevoir{});
        app.brut(adieux.octets);
        m.fermer_entree();
        kill(m.pid, SIGCONT);
        VERIFIER(m.attendre_fin() == 0);
        VERIFIER_TEXTE(faux.dit(), "ouvert, envoi lampes 992400, envoi lampes 900100");
    }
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

// La carte fermée, une touche la fait ouvrir. Jouée au milieu d'une ronde, entre le moment où elle regarde si on la
// demande et celui où elle dit que la carte est fermée, elle se perdait : ce qui attendait était oublié (S82, une fois sur
// six cents sous AddressSanitizer).
ESSAI(faux_ports_une_touche_au_milieu_d_une_ronde_ne_se_perd_pas) {
    sequence::Direct direct;
    auto ports = std::make_unique<MidiALaMain>();
    MidiALaMain& midi = *ports;
    lien::Claviers c(std::move(ports), direct);
    c.ouvrir();
    const auto dite = [&direct] {
        sequence::Sequenceur seq;
        FileEvenements file;
        direct.avancer(seq, 0, file);
        sequence::NoteDite n;
        return direct.relever(n) ? static_cast<int>(n.note) : -1;
    };
    VERIFIER(!c.veut_le_son());
    midi.jouer("clavier", tops_horloge(), {0x90, 60, 90});
    c.carte(false);
    // La ronde d'après l'ouvre.
    VERIFIER(c.veut_le_son());
    c.carte(true);
    VERIFIER(dite() == 60);
    // Une carte qui ne s'ouvre pas, elle, n'en garde rien.
    c.carte(false);
    midi.jouer("clavier", tops_horloge(), {0x90, 62, 90});
    VERIFIER(c.veut_le_son());
    c.carte(false);
    c.carte(true);
    VERIFIER(dite() == -1);
}

// Tenir un pas et jouer une touche : la note fait le détour du fil du son, le pad non. S'il se relâche juste après elle, il
// doit pourtant se dire après : sinon l'app retire le pas au lieu de lui donner la note (S73 ; l'app attendait 70 ms, trop
// peu sur une machine chargée).
ESSAI(faux_ports_un_pad_relache_se_dit_apres_la_touche_d_avant) {
    Regie r;
    r.midi->ports = {{"pads", "Des pads", false}, {"touches", "Des touches", false}};
    r.dire(msg::MidiSurface{"pads", 0xFFFF, {}});
    r.dire(msg::MidiLire{});
    std::string dits;
    r.serveur.temoin = [&dits](const std::vector<std::uint8_t>& trame) {
        msg::Message m;
        std::uint16_t code = 0;
        msg::decoder(std::span(trame).subspan(4), m, code);
        if (const auto* s = std::get_if<msg::SurfaceMidi>(&m)) dits += (s->message.octets[0] & 0xF0) == 0x90 ? "pad " : "leve ";
        if (const auto* n = std::get_if<msg::NoteJouee>(&m)) dits += n->velocite > 0 ? "note " : "fin ";
    };
    const auto jouer = [&r](const char* de, std::initializer_list<int> octets) { r.midi->jouer(de, tops_horloge(), octets); };
    r.rendre(4);
    // Carte ouverte, puis fermée : la première touche l'ouvre.
    for (int fois = 0; fois < 2; fois++) {
        dits.clear();
        jouer("pads", {0x90, 8, 127});
        jouer("touches", {0x90, 60, 90});
        jouer("pads", {0x80, 8, 0});
        jouer("pads", {0x90, 9, 127});
        jouer("touches", {0x80, 60, 0});
        r.moteur->ronde();
        // Rien du fil du son n'est encore venu : le relâché attend, et ce qui le suit avec lui.
        VERIFIER_TEXTE(dits, "pad ");
        r.rendre(2);
        VERIFIER_TEXTE(dits, "pad note leve pad fin ");
        // Aucune touche avant lui : il n'attend pas.
        dits.clear();
        jouer("pads", {0x80, 9, 0});
        r.moteur->ronde();
        VERIFIER_TEXTE(dits, "leve ");
        r.moteur->fermer();
        r.moteur->ronde();
    }
}

// De combien une note part avant l'heure qu'elle porte, dans le moteur lancé, sur cette machine telle qu'elle est chargée. La
// sortie muette n'a aucun retard à elle : une vraie carte en ajoute plusieurs millièmes, qui sont autant d'avance en plus.
BANC(dehors_l_avance_d_une_note) {
    const FauxPorts faux;
    faux.ports("s\tsynthe\tSynthé\n");
    essais::Moteur m;
    m.options = {"--faux-midi", faux.d.chemin};
    App app;
    if (!m.lancer() || !app.connecter(m.chemin) || !app.saluer()) return;
    Envoi e;
    e.et(msg::MidiLire{}).et(msg::PistePort{1, "synthe"}).et(msg::ProjetDebut{});
    e.et(msg::Reglages{1, {{0, reg::id::piste_machine, 1}, {0, reg::id::motif_sens, 5}, {0, reg::id::motif_suit, 0}}});
    for (std::uint16_t k = 0; k < 16; k++) e.et(msg::Reglages{1, {{k, reg::id::pas_actif, 1}, {k, reg::id::pas_note, 40.0 + k}}});
    app.brut(e.et(msg::ProjetFin{}).et(msg::Transport{1, 0}).octets);
    msg::Position p;
    app.guetter(p, [](const msg::Position& x) { return x.pas_morceau > 160; });
    std::ifstream lu(faux.d / "dit.txt");
    std::vector<double> avances;
    for (std::string ligne; std::getline(lu, ligne);)
        if (ligne.find("\tsynthe\t90") != std::string::npos) avances.push_back(std::atof(ligne.c_str() + ligne.rfind('\t') + 1) / 1000);
    if (avances.empty()) return;
    const double premiere = avances.front();
    std::sort(avances.begin(), avances.end());
    const auto tard = std::count_if(avances.begin(), avances.end(), [](double x) { return x < 0; });
    std::printf("  %zu notes : parties %.1f ms avant leur heure d'ordinaire, la première %.1f, la pire %.1f ; en retard : %d\n", avances.size(),
                avances[avances.size() / 2], premiere, avances.front(), static_cast<int>(tard));
}
