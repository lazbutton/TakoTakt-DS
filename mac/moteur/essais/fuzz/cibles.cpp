// TakoTakt Atelier : ce que le fuzz donne au moteur (voir cibles.h).
#include "fuzz/cibles.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <iterator>
#include <string>
#include <type_traits>
#include <variant>
#include <vector>

#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

#include "ds/console.h"
#include "fuzz/lecteur.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "lien/serveur.h"
#include "materiel/sortie_muette.h"
#include "outils/importer.h"
#include "outils/json.h"
#include "outils/rendre.h"
#include "outils/son.h"
#include "protocole_gen.h"

namespace atelier::fuzz {

void (*sur_faute)(const char* quoi) = nullptr;

void faute(const char* quoi) {
    if (sur_faute != nullptr) return sur_faute(quoi);
    std::fprintf(stderr, "FAUTE : %s\n", quoi);
    std::abort();
}

// Le plus petit fichier de cette version que la DS relit : essayés un à un, une fois.
std::size_t taille_de_la_version(int version) {
    std::vector<std::uint8_t> o = {'S', 'Y', 'D', 'S', static_cast<std::uint8_t>(version), 0, 0, 0};
    for (; o.size() < 1 << 16; o.push_back(0)) {
        o[6] = static_cast<std::uint8_t>(o.size());
        o[7] = static_cast<std::uint8_t>(o.size() >> 8);
        if (ds::ConsoleDS::lisible(o)) return o.size();
    }
    return 0;
}

namespace {

void exiger(bool vrai, const char* quoi) {
    if (!vrai) faute(quoi);
}

// Un dossier à ce processus, retiré à sa fin.
const std::string& dossier() {
    struct UnDossier {
        std::string chemin;
        UnDossier() {
            const char* tmp = std::getenv("TMPDIR");
            std::string m = std::string(tmp != nullptr && *tmp != 0 ? tmp : "/tmp") + "/atelier-fuzz-XXXXXX";
            std::vector<char> c(m.begin(), m.end());
            c.push_back(0);
            if (mkdtemp(c.data()) != nullptr) chemin = c.data();
        }
        ~UnDossier() { rmdir(chemin.c_str()); }
    };
    static const UnDossier d;
    return d.chemin;
}

// Un .sds accepté, quoi que portent les octets : ils recouvrent un projet neuf, sauf son en-tête. C'est la relecture qui
// les ramène dans leurs bornes ; ce qu'elle laisse passer se joue. Ceux d'après sont à l'appelant.
std::vector<std::uint8_t> projet_accepte(Octets o, Octets& reste) {
    constexpr std::size_t ENTETE = 8;       // la marque, la version, la taille
    std::vector<std::uint8_t> sds = ds::ConsoleDS::projet_neuf();
    const std::size_t n = std::min(o.size(), sds.size() - ENTETE);
    std::copy_n(o.begin(), n, sds.begin() + static_cast<std::ptrdiff_t>(ENTETE));
    reste = o.subspan(n);
    return sds;
}

// --- Un .sds, tel qu'il vient -----------------------------------------------------------------------------------

void importer(Octets o) {
    const std::string json = outils::importer_json(o, std::string(reinterpret_cast<const char*>(o.data()), std::min<std::size_t>(o.size(), 40)));
    exiger(json.empty() != ds::ConsoleDS::lisible(o), "l'import et la console ne jugent pas ce projet pareil");
    if (json.empty()) return;
    // L'app le relit comme du JSON : un nom, un nombre ne doivent pas l'en empêcher.
    outils::Json j;
    std::string pourquoi;
    exiger(outils::lire_json(json, j, pourquoi), "l'import ne rend pas du JSON");
    exiger(json.find("nan") == std::string::npos && json.find("inf") == std::string::npos, "l'import rend un nombre fou");
    exiger(!lien::ProjetDit::depuis_ds(o).en_trames().empty(), "le projet ne se redit pas");
}

// --- Un .sds accepté, joué par la console ------------------------------------------------------------------------

void console(Octets o) {
    Octets reste;
    const std::vector<std::uint8_t> sds = projet_accepte(o, reste);
    Lecteur l(reste);
    ds::ConsoleDS c;
    exiger(c.charger(sds), "un en-tête juste, et le projet est refusé");
    exiger(c.tour() >= 1, "un tour sans mesure");
    std::array<std::int16_t, 2 * ds::BLOC_DS> bloc{};
    auto rendre = [&](int blocs) {
        for (int i = 0; i < blocs; i++) c.rendre(bloc.data());
    };
    // Au plus vite : la même musique, en moins d'échantillons.
    c.tempo(240);
    c.lire(l.entre(0, ds::MESURE_MAX) * (l.u8() % 2));
    rendre(500);
    for (int gestes = 0; gestes < 24 && !l.fini(); gestes++) {
        switch (l.u8() % 12) {
            case 0: c.scene(l.rang8(8)); break;
            case 1: c.note(l.rang8(5), l.u8(), l.u8()); break;
            case 2: c.frapper(l.rang8(3), l.u8()); break;
            case 3: c.couper(l.rang8(5), l.u8() % 2 != 0); break;
            case 4: c.ecouter_seule(l.rang8(5), l.u8() % 2 != 0); break;
            case 5: c.tempo(l.valeur(40, 240)); break;
            case 6: c.swing(l.valeur(50, 75)); break;
            case 7: c.depart(l.rang8(3)); break;
            case 8: c.arreter(); break;
            case 9: c.lire(l.u16()); break;
            case 10: c.couper_fut(l.rang8(3), l.u8() % 2 != 0); break;
            default: c.tout_relacher(); break;
        }
        rendre(20);
        const ds::Place p = c.place();
        exiger(std::isfinite(p.pas) && p.pas >= 0 && p.scene >= 0 && p.scene < 8, "la console ne sait plus où elle est");
    }
    exiger(ds::ConsoleDS::lisible(c.projet()), "la console rend un projet qu'elle ne relirait pas");
}

// --- La prise ------------------------------------------------------------------------------------------------------

// Ce que reçoit un moteur : le vrai serveur, au bout d'une vraie prise, après le bonjour. Le premier octet dit s'il a eu
// lieu.
void prise(Octets o) {
    // Un dossier à elle : le serveur le retire en partant, comme celui que lui fait l'app.
    static const std::string SECRET = "0123456789abcdef", chemin = dossier() + "/p/prise";
    mkdir((dossier() + "/p").c_str(), 0700);
    const bool saluer = !o.empty() && o[0] % 4 != 0;
    if (!o.empty()) o = o.subspan(1);
    int vie[2];
    if (pipe(vie) != 0) return;
    int app = -1;
    {
        lien::Serveur s(chemin, SECRET, "fuzz");
        std::string pourquoi;
        exiger(s.ouvrir(pourquoi), "la prise ne s'ouvre pas");
        app = socket(AF_UNIX, SOCK_STREAM, 0);
        sockaddr_un a{};
        a.sun_family = AF_UNIX;
        std::memcpy(a.sun_path, chemin.c_str(), chemin.size());
        // Tout ce qu'on écrit doit y tenir : personne ne lit encore.
        int place = 1 << 20, un = 1;
        setsockopt(app, SOL_SOCKET, SO_SNDBUF, &place, sizeof place);
        setsockopt(app, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
        exiger(connect(app, reinterpret_cast<sockaddr*>(&a), sizeof a) == 0, "la prise refuse");
        auto dire = [app](Octets x) {
            exiger(write(app, x.data(), x.size()) == static_cast<ssize_t>(x.size()), "le flot n'est pas parti d'un coup");
        };
        std::vector<std::uint8_t> bonjour;
        msg::coder(msg::Bonjour{msg::VERSION, SECRET, "fuzz"}, bonjour);
        dire(saluer ? Octets(bonjour) : o);
        if (!saluer) shutdown(app, SHUT_WR);
        bool venue = false;
        s.servir(
            vie[0],
            [&](const msg::Message& m, std::uint16_t, lien::Serveur&) {
                exiger(saluer, "un message est passé sans bonjour");
                // Relu, il se réécrit, et se relit pareil (à l'octet : un « pas un nombre » n'est pas égal à lui-même).
                std::visit([](const auto& x) {
                    if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, std::monostate>) {
                        std::vector<std::uint8_t> une, deux, corps;
                        msg::coder(x, une);
                        msg::Decoupeur d;
                        d.ajouter(une);
                        msg::Message encore;
                        std::uint16_t code = 0;
                        exiger(d.suivante(corps) && msg::decoder(corps, encore, code) == msg::Lu::ok, "un message réécrit ne se relit pas");
                        std::visit([&deux](const auto& y) {
                            if constexpr (!std::is_same_v<std::decay_t<decltype(y)>, std::monostate>) msg::coder(y, deux);
                        }, encore);
                        exiger(une == deux, "un message réécrit a changé");
                    }
                }, m);
            },
            [&]() -> int {
                // L'app est venue, puis partie : plus rien à servir.
                if (s.app_la() && !venue) {
                    // Comme l'app : la suite attend que le bonjour soit rendu.
                    venue = true;
                    dire(o);
                    shutdown(app, SHUT_WR);
                }
                char dit[4096];
                ssize_t n = 0;
                while ((n = recv(app, dit, sizeof dit, MSG_DONTWAIT)) > 0) {}
                const bool partie = n == 0;
                if ((venue && !s.app_la()) || partie) {
                    if (vie[1] >= 0) close(vie[1]);
                    vie[1] = -1;
                }
                return 1;
            });
    }
    close(app);
    close(vie[0]);
    if (vie[1] >= 0) close(vie[1]);
}

// --- Des messages bien formés, au moteur entier ----------------------------------------------------------------------

Octets sds_de_la_demo() {
    static const std::vector<std::uint8_t> DEMO = [] {
        ds::ConsoleDS c;
        c.charger_demo();
        return c.projet();
    }();
    return DEMO;
}

bool finis(const std::vector<double>& v) {
    return std::all_of(v.begin(), v.end(), [](double x) { return std::isfinite(x); });
}

void moteur(Octets o) {
    const Octets demo = sds_de_la_demo();
    Lecteur l(o);
    // La sortie muette et celle du Mac retiennent une fréquence à elles, quoi qu'on leur demande.
    const materiel::Ouverte prevue = materiel::SortieMuette().prevue({"", l.valeur(0, 200000), static_cast<std::uint32_t>(l.u16())});
    exiger(prevue.frequence >= 44100 && prevue.frequence <= 96000 && prevue.bloc >= 16 && prevue.bloc <= 4096, "une sortie impossible");
    essais::Regie r(48000, 128);
    for (int n = 0; n < 200 && !l.fini(); n++) {
        std::visit([&r](const auto& m) {
            if constexpr (!std::is_same_v<std::decay_t<decltype(m)>, std::monostate>) r.dire(m);
        }, un_message(l, demo));
        if (n % 8 == 7) r.rendre(1);
    }
    r.dire(msg::ProjetFin{});
    r.dire(msg::Transport{1, 0});
    for (std::uint8_t t = 0; t < 4; t++) r.dire(msg::Note{t, static_cast<std::uint8_t>(48 + 7 * t), 100});
    r.rendre(12);
    exiger(!r.bloquee, "la console ne suit plus");
    exiger(finis(r.g) && finis(r.d), "le moteur rend une valeur folle");
    // Le son descendu avant de fermer : sinon le moteur attendrait une carte que personne ne fait tourner.
    r.moteur->console().rappel().couper(true);
    for (int k = 0; k < 40 && !r.moteur->console().rappel().eteint(); k++) r.rendre(1);
}

// Les mêmes, tels que « --rendre - x.wav --messages » les lit : ce que fait l'export.
void rendre(Octets o) {
    static const std::string vers = dossier() + "/x.wav";
    const Octets demo = sds_de_la_demo();
    Lecteur l(o);
    std::vector<std::uint8_t> trames;
    outils::Rendu quoi;
    quoi.pistes = l.u8() % 4 == 0;
    quoi.format = l.u8() % 2 == 0 ? outils::FormatWav::entier24 : outils::FormatWav::flottant32;
    quoi.mesures = l.rang8(3);
    for (int n = 0; n < 400 && !l.fini(); n++) {
        std::visit([&trames](const auto& m) {
            if constexpr (!std::is_same_v<std::decay_t<decltype(m)>, std::monostate>) msg::coder(m, trames);
        }, un_message(l, demo));
    }
    msg::coder(msg::ProjetFin{}, trames);
    outils::Rendus faits;
    std::string pourquoi;
    // Quelques tours seulement : l'avance l'abandonne, et rien ne reste sur le disque.
    int tours = 0;
    const bool fait = outils::rendre_projet(trames, quoi.pistes ? dossier() + "/pistes" : vers, quoi, faits, pourquoi, [&tours](double part) {
        exiger(std::isfinite(part), "une avance folle");
        return ++tours < 60;
    });
    exiger(std::isfinite(faits.crete) && std::isfinite(faits.vraie_crete), "l'export rend une valeur folle");
    if (fait) for (const std::string& f : faits.fichiers) std::remove(f.c_str());
    rmdir((dossier() + "/pistes").c_str());
}

// Des trames brutes à la même porte.
void trames(Octets o) {
    static const std::string vers = dossier() + "/t.wav";
    outils::Rendu quoi;
    quoi.mesures = 1;
    outils::Rendus faits;
    std::string pourquoi;
    int tours = 0;
    if (outils::rendre_projet(o, vers, quoi, faits, pourquoi, [&tours](double) { return ++tours < 40; })) std::remove(vers.c_str());
    exiger(std::isfinite(faits.crete), "l'export rend une valeur folle");
}

// --- Un son, tel que le moteur le lit (« --intensites », « --niveler-sons ») --------------------------------------------

void son(Octets o) {
    const std::string texte(reinterpret_cast<const char*>(o.data()), o.size());
    outils::Json j;
    std::string pourquoi;
    if (outils::lire_json(texte, j, pourquoi)) {
        const std::string une = outils::ecrire_json(j);
        outils::Json encore;
        exiger(outils::lire_json(une, encore, pourquoi), "un JSON réécrit ne se relit pas");
        exiger(outils::ecrire_json(encore) == une, "un JSON réécrit deux fois a changé");
    }
    outils::Son s;
    if (!outils::lire_son(texte, s, pourquoi)) return;
    outils::Son encore;
    exiger(outils::lire_son(outils::ecrire_son(s), encore, pourquoi), "un son réécrit ne se relit pas");
}

}  // namespace

const Cible CIBLES[] = {
    {"importer", importer, "un .sds, lu par l'import et redit au moteur", true},
    {"console", console, "un .sds accepté, joué par la console avec des gestes", false},
    {"prise", prise, "les octets de la prise, avec et sans bonjour", false},
    {"moteur", moteur, "des messages bien formés aux valeurs hostiles, au moteur entier, qui joue", false},
    {"rendre", rendre, "les mêmes, rendus par l'export", false},
    {"trames", trames, "des trames brutes, telles que --rendre --messages les lit", false},
    {"son", son, "un son en JSON, tel que le moteur le lit", false},
};
const int NB_CIBLES = static_cast<int>(std::size(CIBLES));

}  // namespace atelier::fuzz
