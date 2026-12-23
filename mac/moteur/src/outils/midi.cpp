// TakoTakt Atelier : regarder un appareil MIDI de près (voir midi.h).
#include "outils/midi.h"

#include <algorithm>
#include <cctype>
#include <cerrno>
#include <csignal>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <memory>
#include <optional>
#include <span>
#include <string>
#include <utility>
#include <vector>

#include <unistd.h>

#include "materiel/ancre.h"

namespace atelier::outils {

namespace {

constexpr const char* AIDE =
    "atelier-moteur --midi                              les appareils MIDI branchés\n"
    "atelier-moteur --midi ecouter [secondes] [nom]     écrit ce qui arrive (20 secondes, de tous, si l'on ne dit rien)\n"
    "atelier-moteur --midi allumer <nom> [canal]        allume les pads de cet appareil, puis les éteint\n"
    "atelier-moteur --midi envoyer <nom> <octets…>      lui envoie ces octets, en hexadécimal : 90 00 05\n"
    "Un bout du nom suffit, sans se soucier des majuscules.\n";

constexpr double ECOUTE_S = 20, ECOUTE_MAX_S = 3600, PALIER_S = 6, TRANCHE_S = 0.02;

std::string nombre(double v, int decimales) {
    char t[64];
    std::snprintf(t, sizeof t, "%.*f", decimales, v);
    std::string s = t;
    std::replace(s.begin(), s.end(), '.', ',');
    return s;
}

std::string hexa(std::span<const std::uint8_t> o) {
    std::string s;
    char t[8];
    for (const std::uint8_t x : o) {
        std::snprintf(t, sizeof t, s.empty() ? "%02X" : " %02X", x);
        s += t;
    }
    return s;
}

std::string note(int n) {
    static constexpr const char* NOMS[12] = {"C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"};
    return "note " + std::to_string(n) + " (" + NOMS[n % 12] + std::to_string(n / 12 - 2) + ")";
}

std::optional<int> entier(const std::string& mot, int base, int bas, int haut) {
    char* fin = nullptr;
    errno = 0;
    const long v = std::strtol(mot.c_str(), &fin, base);
    if (mot.empty() || errno != 0 || *fin != 0 || v < bas || v > haut) return {};
    return static_cast<int>(v);
}

std::string minuscules(std::string s) {
    for (char& c : s) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return s;
}

// Les octets que disent ces mots (« 90 00 05 » en un mot ou en trois) ; vide : ils ne se lisent pas.
std::vector<std::uint8_t> octets_de(std::span<const std::string> mots) {
    std::vector<std::uint8_t> o;
    std::string tout;
    for (const std::string& m : mots) tout += m + " ";
    for (std::size_t i = 0; i < tout.size();) {
        if (tout[i] == ' ') {
            i++;
            continue;
        }
        const std::size_t fin = tout.find(' ', i);
        const auto v = entier(tout.substr(i, fin - i), 16, 0, 255);
        if (!v) return {};
        o.push_back(static_cast<std::uint8_t>(*v));
        i = fin;
    }
    return materiel::decouper(o, [](std::span<const std::uint8_t>) {}) ? o : std::vector<std::uint8_t>{};
}

std::vector<materiel::PortMidi> nommes(const std::vector<materiel::PortMidi>& ports, const std::string& nom) {
    std::vector<materiel::PortMidi> v;
    const std::string voulu = minuscules(nom);
    for (const materiel::PortMidi& p : ports)
        if (minuscules(p.nom).find(voulu) != std::string::npos) v.push_back(p);
    return v;
}

void lister(EtabliMidi& e) {
    const auto ecrire = [&e](const char* titre, const std::vector<materiel::PortMidi>& ports) {
        e.dire(titre);
        for (const materiel::PortMidi& p : ports) e.dire("  « " + p.nom + " »  identifiant " + p.id + (p.reseau ? ", par le réseau" : ""));
        if (ports.empty()) e.dire("  aucun");
    };
    ecrire("Ce que le Mac entend (les entrées) :", e.midi.entrees());
    ecrire("Où le Mac peut envoyer (les sorties) :", e.midi.sorties());
}

int ecouter(EtabliMidi& e, double secondes, const std::string& nom) {
    std::vector<std::string> noms;              // par numéro d'entrée
    std::map<std::string, int> branches;        // identifiant, numéro
    const auto brancher = [&] {
        const auto ports = nommes(e.midi.entrees(), nom);
        std::erase_if(branches, [&](const auto& b) {
            const bool parti = std::none_of(ports.begin(), ports.end(), [&](const materiel::PortMidi& p) { return p.id == b.first; });
            if (parti) {
                e.midi.debrancher(b.first);
                e.dire("Débranché : « " + noms[static_cast<std::size_t>(b.second)] + " »");
            }
            return parti;
        });
        for (const materiel::PortMidi& p : ports) {
            if (branches.contains(p.id)) continue;
            const int numero = static_cast<int>(noms.size());
            noms.push_back(p.nom);
            const bool bon = e.midi.brancher(p.id, numero);
            if (bon) branches[p.id] = numero;
            e.dire((bon ? "J'écoute « " : "Ne s'ouvre pas : « ") + p.nom + " »");
        }
    };
    brancher();
    if (branches.empty()) e.dire(nom.empty() ? "Aucun appareil : j'attends qu'on en branche un." : "Pas d'appareil de ce nom : j'attends qu'on le branche.");
    e.dire("Pendant " + nombre(secondes, 0) + " secondes. Ctrl-C pour finir avant.");

    std::uint64_t debut = 0;
    std::size_t messages = 0, battements = 0;
    const auto ecrire = [&] {
        for (const Oreille::Entendu& x : e.oreille.prendre()) {
            // L'horloge et « je suis là » battent sans cesse : on les compte.
            if (x.octets[0] == 0xF8 || x.octets[0] == 0xFE) {
                battements++;
                continue;
            }
            if (debut == 0) debut = x.heure;
            messages++;
            const double t = x.heure > debut ? static_cast<double>(x.heure - debut) * materiel::secondes_par_top() : 0;
            e.dire(nombre(t, 3) + " s  " + noms[static_cast<std::size_t>(x.entree)] + "  " + en_clair(x.octets));
        }
    };
    for (double t = 0; t < secondes; t += TRANCHE_S) {
        const bool encore = e.attendre(TRANCHE_S);
        ecrire();
        if (!encore) break;
        if (e.oreille.ont_change()) brancher();
    }
    for (const auto& b : branches) e.midi.debrancher(b.first);
    ecrire();
    e.dire("Messages reçus : " + std::to_string(messages) + (battements > 0 ? " (sans l'horloge ni les signes de présence : " + std::to_string(battements) + ")." : "."));
    return 0;
}

int parler(EtabliMidi& e, const std::string& nom, const std::function<void(const std::function<void(const std::vector<std::uint8_t>&)>&)>& quoi) {
    const auto sorties = nommes(e.midi.sorties(), nom);
    if (sorties.empty()) {
        e.dire("Aucune sortie dont le nom contient « " + nom + " ».");
        lister(e);
        return 1;
    }
    for (const materiel::PortMidi& p : sorties) e.dire("Vers « " + p.nom + " »");
    quoi([&](const std::vector<std::uint8_t>& o) {
        for (const materiel::PortMidi& p : sorties) e.midi.envoyer(p.id, o);
    });
    return 0;
}

// Les notes de « de » à « a » ; « force » dit la vélocité de chacune, qui choisit souvent la couleur.
void notes(std::vector<std::uint8_t>& o, const std::vector<int>& canaux, int de, int a, const std::function<int(int)>& force) {
    for (const int canal : canaux)
        for (int n = de; n <= a; n++) o.insert(o.end(), {static_cast<std::uint8_t>(0x90 | canal), static_cast<std::uint8_t>(n), static_cast<std::uint8_t>(force(n))});
}

int allumer(EtabliMidi& e, const std::string& nom, std::optional<int> canal) {
    // Sans canal dit : le premier, le plus courant, puis le septième, où l'APC mini mk2 allume en plein. Un
    // appareil garde le dernier qu'il comprend.
    const std::vector<int> canaux = canal ? std::vector{*canal - 1} : std::vector{0, 6};
    struct Palier {
        const char* quoi;
        int de, a;
        std::function<int(int)> force;
    };
    const Palier paliers[] = {
        {"1. Les notes 0 à 63, chacune à la vélocité de son numéro : les couleurs 0 (éteint) à 63.", 0, 63, [](int n) { return n; }},
        {"2. Les mêmes notes : les couleurs 64 à 127.", 0, 63, [](int n) { return n + 64; }},
        {"3. Les notes 64 à 127, à la vélocité 1 : les boutons autour des pads.", 64, 127, [](int) { return 1; }},
    };
    return parler(e, nom, [&](const auto& envoyer) {
        bool encore = true;
        for (const Palier& p : paliers) {
            if (!encore) break;
            std::vector<std::uint8_t> o;
            notes(o, canaux, p.de, p.a, p.force);
            envoyer(o);
            e.dire(p.quoi);
            encore = e.attendre(PALIER_S);
        }
        std::vector<std::uint8_t> o;
        notes(o, canaux, 0, 127, [](int) { return 0; });
        envoyer(o);
        e.dire("Tout est éteint.");
    });
}

std::optional<double> secondes_de(const std::string& mot) {
    const auto v = entier(mot, 10, 1, static_cast<int>(ECOUTE_MAX_S));
    return v ? std::optional<double>(*v) : std::nullopt;
}

volatile std::sig_atomic_t arrete = 0;
void arreter(int) { arrete = 1; }

}  // namespace

std::string en_clair(std::span<const std::uint8_t> m) {
    if (m.empty()) return {};
    const int etat = m[0], un = m.size() > 1 ? m[1] : 0, deux = m.size() > 2 ? m[2] : 0;
    std::string s = etat < 0xF0 ? "canal " + std::to_string((etat & 15) + 1) + "  " : "";
    switch (etat < 0xF0 ? etat & 0xF0 : etat) {
        case 0x80: s += note(un) + " relâchée"; break;
        case 0x90: s += note(un) + (deux > 0 ? " pressée, force " + std::to_string(deux) : " relâchée"); break;
        case 0xA0: s += note(un) + " pression " + std::to_string(deux); break;
        case 0xB0: s += "contrôle " + std::to_string(un) + " : " + std::to_string(deux); break;
        case 0xC0: s += "programme " + std::to_string(un); break;
        case 0xD0: s += "pression du canal " + std::to_string(un); break;
        case 0xE0: s += "molette de hauteur " + std::to_string((un | deux << 7) - 8192); break;
        case 0xF0: s += "exclusif, " + std::to_string(m.size()) + " octets"; break;
        case 0xFA: s += "départ"; break;
        case 0xFB: s += "reprise"; break;
        case 0xFC: s += "arrêt"; break;
        default: s += "système"; break;
    }
    return s + "  [" + hexa(m) + "]";
}

bool midi_compris(const std::vector<std::string>& mots) {
    if (mots.empty()) return true;
    const std::size_t n = mots.size();
    if (mots[0] == "ecouter") return n == 1 || n == 2 || (n == 3 && secondes_de(mots[1]));
    if (n < 2 || mots[1].empty()) return false;
    if (mots[0] == "allumer") return n == 2 || (n == 3 && entier(mots[2], 10, 1, 16));
    if (mots[0] == "envoyer") return n > 2 && !octets_de(std::span(mots).subspan(2)).empty();
    return false;
}

int faire_midi(const std::vector<std::string>& mots, EtabliMidi& e) {
    if (!e.midi.ouvrir(e.oreille)) {
        e.dire("Le MIDI du Mac ne s'ouvre pas.");
        return 1;
    }
    if (mots.empty()) {
        lister(e);
        return 0;
    }
    if (mots[0] == "ecouter") {
        // Un seul mot : des secondes, ou un nom.
        const auto s = mots.size() > 1 ? secondes_de(mots[1]) : std::nullopt;
        const std::string nom = mots.size() > 2 ? mots[2] : (mots.size() == 2 && !s ? mots[1] : "");
        return ecouter(e, s.value_or(ECOUTE_S), nom);
    }
    if (mots[0] == "allumer") return allumer(e, mots[1], mots.size() > 2 ? entier(mots[2], 10, 1, 16) : std::nullopt);
    return parler(e, mots[1], [&](const auto& envoyer) {
        const auto o = octets_de(std::span(mots).subspan(2));
        envoyer(o);
        materiel::decouper(o, [&e](std::span<const std::uint8_t> m) { e.dire("Envoyé : " + en_clair(m)); });
    });
}

bool commande_midi(int argc, char** argv, int& code) {
    if (argc < 2 || std::strcmp(argv[1], "--midi") != 0) return false;
    const std::vector<std::string> mots(argv + 2, argv + argc);
    if (!midi_compris(mots)) {
        std::fputs(AIDE, stderr);
        code = 2;
        return true;
    }
    std::signal(SIGINT, arreter);
    std::signal(SIGTERM, arreter);
    // L'oreille d'abord : les ports, qui l'appellent d'un autre fil, partent avant elle.
    Oreille oreille;
    const std::unique_ptr<materiel::Midi> midi = materiel::creer_midi(true);
    EtabliMidi e{*midi, oreille,
                 [](const std::string& ligne) {
                     std::puts(ligne.c_str());
                     std::fflush(stdout);
                 },
                 [](double s) {
                     // Le signal coupe l'attente ; et par petits bouts, s'il est tombé juste avant.
                     for (double t = 0; t < s && arrete == 0; t += TRANCHE_S) usleep(static_cast<useconds_t>(1e6 * TRANCHE_S));
                     return arrete == 0;
                 }};
    code = faire_midi(mots, e);
    // Que les derniers octets soient partis, même après Ctrl-C : des pads resteraient allumés.
    usleep(200000);
    return true;
}

}  // namespace atelier::outils
