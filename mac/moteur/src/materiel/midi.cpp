// TakoTakt Atelier : les ports MIDI (voir midi.h).
#include "materiel/midi.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <string>
#include <vector>

#include "materiel/midi_coremidi.h"

namespace atelier::materiel {

namespace {

// Aucun port : rien ne s'ouvre, rien n'arrive.
class SansMidi final : public Midi {
public:
    bool ouvrir(Reception&) override { return false; }
    std::vector<PortMidi> entrees() override { return {}; }
    std::vector<PortMidi> sorties() override { return {}; }
    bool brancher(const std::string&, int) override { return false; }
    void debrancher(const std::string&) override {}
    void envoyer(const std::string&, const MessageMidi&) override {}
    void envoyer(const std::string&, std::span<const std::uint8_t>) override {}
};

}  // namespace

std::uint32_t mot_de(const MessageMidi& m) {
    const std::uint32_t sorte = m.octets[0] >= 0xF0 ? 1u : 2u;
    std::uint32_t mot = sorte << 28 | static_cast<std::uint32_t>(m.octets[0]) << 16;
    if (m.nombre > 1) mot |= static_cast<std::uint32_t>(m.octets[1] & 0x7F) << 8;
    if (m.nombre > 2) mot |= static_cast<std::uint32_t>(m.octets[2] & 0x7F);
    return mot;
}

void mots_de(std::span<const std::uint8_t> message, std::vector<std::uint32_t>& mots) {
    if (message.empty()) return;
    if (message[0] != 0xF0) {
        MessageMidi m;
        m.nombre = static_cast<std::uint8_t>(std::min<std::size_t>(message.size(), 3));
        std::copy_n(message.begin(), m.nombre, m.octets);
        mots.push_back(mot_de(m));
        return;
    }
    // F0 et F7 ne voyagent pas : chaque paquet dit s'il commence, continue ou finit.
    const auto donnees = message.subspan(1, message.size() - 2);
    std::size_t i = 0;
    do {
        const std::size_t n = std::min<std::size_t>(donnees.size() - i, 6);
        const bool debut = i == 0, fin = i + n == donnees.size();
        std::uint32_t un = 3u << 28 | (debut ? (fin ? 0u : 1u) : (fin ? 3u : 2u)) << 20 | static_cast<std::uint32_t>(n) << 16, deux = 0;
        for (std::size_t k = 0; k < n; k++) {
            const std::uint32_t o = donnees[i + k];
            if (k < 2) un |= o << (8 - 8 * k);
            else deux |= o << (40 - 8 * k);
        }
        mots.push_back(un);
        mots.push_back(deux);
        i += n;
    } while (i < donnees.size());
}

std::unique_ptr<Midi> creer_midi(bool avec_son) {
    if (avec_son) return std::make_unique<MidiCoreMidi>();
    return std::make_unique<SansMidi>();
}

}  // namespace atelier::materiel
