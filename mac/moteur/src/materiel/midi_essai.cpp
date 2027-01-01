// TakoTakt Atelier : de faux ports MIDI pour l'app entière à l'essai (voir midi_essai.h).
#include "materiel/midi_essai.h"

#include <algorithm>
#include <array>
#include <charconv>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <mutex>
#include <span>
#include <string>
#include <system_error>
#include <thread>
#include <utility>
#include <vector>

#include <fcntl.h>
#include <poll.h>
#include <sys/stat.h>
#include <unistd.h>

#include "materiel/ancre.h"
#include "noyau/outils.h"

namespace atelier::materiel {

namespace {

std::vector<std::string> couper(const std::string& ligne) {
    std::vector<std::string> l(1);
    for (const char c : ligne) {
        if (c == '\t') l.emplace_back();
        else l.back().push_back(c);
    }
    return l;
}

// Faux : ce n'est pas une suite d'octets.
bool lire_octets(const std::string& hexa, std::vector<std::uint8_t>& octets) {
    if (hexa.empty() || hexa.size() % 2 != 0) return false;
    for (std::size_t i = 0; i < hexa.size(); i += 2) {
        std::uint8_t o = 0;
        const char* fin = hexa.data() + i + 2;
        if (const auto r = std::from_chars(hexa.data() + i, fin, o, 16); r.ec != std::errc{} || r.ptr != fin) return false;
        octets.push_back(o);
    }
    return true;
}

bool a_ce_port(const std::vector<PortMidi>& l, const std::string& id) {
    return std::any_of(l.begin(), l.end(), [&](const PortMidi& p) { return p.id == id; });
}

}  // namespace

MidiDEssai::~MidiDEssai() {
    if (fil_.joinable()) {
        const char un = 1;
        [[maybe_unused]] const ssize_t n = write(fin_[1], &un, 1);
        fil_.join();
    }
    for (const int fd : {ordres_, fin_[0], fin_[1]})
        if (fd >= 0) close(fd);
    if (ordres_ >= 0) unlink((dossier_ + "/ordres").c_str());
    if (dit_ != nullptr) std::fclose(dit_);
}

std::uint64_t MidiDEssai::heure() { return static_cast<std::uint64_t>(static_cast<double>(tops_horloge()) * secondes_par_top() * 1e6); }

bool MidiDEssai::ouvrir(Reception& reception) {
    if (fil_.joinable()) return true;
    reception_ = &reception;
    lire_les_ports();
    // Le tube d'un moteur tué est resté : il n'a plus personne au bout.
    const std::string tube = dossier_ + "/ordres";
    unlink(tube.c_str());
    dit_ = std::fopen((dossier_ + "/dit.txt").c_str(), "a");
    // Ouvert dans les deux sens, il ne finit pas quand l'essai le referme.
    if (dit_ == nullptr || pipe(fin_) != 0 || mkfifo(tube.c_str(), 0600) != 0 || (ordres_ = open(tube.c_str(), O_RDWR | O_NONBLOCK | O_CLOEXEC)) < 0) {
        std::fprintf(stderr, "atelier-moteur : les faux ports ne s'ouvrent pas dans %s\n", dossier_.c_str());
        return false;
    }
    fil_ = std::thread([this] { ecouter(); });
    dire("ouvert", "", {});
    return true;
}

void MidiDEssai::lire_les_ports() {
    std::vector<PortMidi> e, s;
    std::ifstream f(dossier_ + "/ports.txt");
    for (std::string ligne; std::getline(f, ligne);) {
        const auto mots = couper(ligne);
        if (mots.size() != 3) continue;
        (mots[0] == "e" ? e : s).push_back({mots[1], mots[2], false});
    }
    const std::lock_guard garde(verrou_);
    entrees_ = std::move(e);
    sorties_ = std::move(s);
}

std::vector<PortMidi> MidiDEssai::entrees() {
    const std::lock_guard garde(verrou_);
    return entrees_;
}
std::vector<PortMidi> MidiDEssai::sorties() {
    const std::lock_guard garde(verrou_);
    return sorties_;
}
bool MidiDEssai::brancher(const std::string& id, int entree) {
    const std::lock_guard garde(verrou_);
    if (!a_ce_port(entrees_, id)) return false;
    branchees_[id] = entree;
    return true;
}
void MidiDEssai::debrancher(const std::string& id) {
    const std::lock_guard garde(verrou_);
    branchees_.erase(id);
}

void MidiDEssai::envoyer(const std::string& sortie, const MessageMidi& m) {
    const double ici = static_cast<double>(heure()), due = static_cast<double>(m.heure) * secondes_par_top() * 1e6;
    porter(sortie, std::span(m.octets, m.nombre), static_cast<long long>(due - ici));
}
void MidiDEssai::envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) { porter(sortie, octets, 0); }
void MidiDEssai::porter(const std::string& sortie, std::span<const std::uint8_t> octets, long long avance) {
    bool la = false;
    {
        const std::lock_guard garde(verrou_);
        la = a_ce_port(sorties_, sortie);
    }
    dire(la ? "envoi" : "perdu", sortie, octets, avance);
}

void MidiDEssai::dire(const char* quoi, const std::string& port, std::span<const std::uint8_t> octets, long long avance) {
    const std::lock_guard garde(verrou_);
    if (dit_ == nullptr) return;
    std::fprintf(dit_, "%s\t%llu\t%llu\t%s\t", quoi, static_cast<unsigned long long>(trame()), static_cast<unsigned long long>(heure()), port.c_str());
    for (const std::uint8_t o : octets) std::fprintf(dit_, "%02x", o);
    if (avance != 0) std::fprintf(dit_, "\t%lld", avance);
    std::fputc('\n', dit_);
    // Le moteur peut être tué : chaque ligne est écrite tout de suite.
    std::fflush(dit_);
}

void MidiDEssai::ecouter() {
    std::string reste;
    for (;;) {
        std::array<pollfd, 2> f{{{fin_[0], POLLIN, 0}, {ordres_, POLLIN, 0}}};
        if (poll(f.data(), f.size(), -1) < 0) continue;
        if (f[0].revents != 0) return;
        std::array<char, 4096> lu{};
        const ssize_t n = read(ordres_, lu.data(), lu.size());
        if (n <= 0) continue;
        reste.append(lu.data(), static_cast<std::size_t>(n));
        for (std::size_t fin = 0; (fin = reste.find('\n')) != std::string::npos; reste.erase(0, fin + 1)) obeir(reste.substr(0, fin));
    }
}

void MidiDEssai::obeir(const std::string& ligne) {
    const auto mots = couper(ligne);
    std::vector<std::uint8_t> octets;
    if (mots[0] == "ports") {
        lire_les_ports();
        reception_->ports_changes();
    } else if (mots[0] == "joue" && mots.size() == 3 && lire_octets(mots[2], octets)) {
        jouer(mots[1], octets);
    } else {
        std::fprintf(stderr, "atelier-moteur : un ordre des faux ports ne se lit pas : %s\n", ligne.c_str());
    }
}

void MidiDEssai::jouer(const std::string& id, const std::vector<std::uint8_t>& octets) {
    int entree = -1;
    {
        const std::lock_guard garde(verrou_);
        // Débranché, il ne joue plus, même si le moteur ne l'a pas encore appris.
        if (const auto i = branchees_.find(id); i != branchees_.end() && a_ce_port(entrees_, id)) entree = i->second;
    }
    if (entree < 0) return;
    dire("joue", id, octets);
    const std::uint64_t heure = tops_horloge();
    decouper(octets, [&](std::span<const std::uint8_t> un) {
        if (un[0] == 0xF0) {
            reception_->exclusif(entree, heure, un);
            return;
        }
        MessageMidi m;
        m.heure = heure;
        m.nombre = static_cast<std::uint8_t>(un.size());
        std::copy(un.begin(), un.end(), m.octets);
        reception_->recu(entree, m);
    });
}

}  // namespace atelier::materiel
